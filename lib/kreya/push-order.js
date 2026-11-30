/**
 * Push a paid Velvet order into Kreya as an online sales invoice.
 * NEVER throws into checkout — returns { ok, skipped?, error? }.
 * Does not modify Velvet catalog. Only updates kreya_* columns on the order row.
 */

import { createAdminSupabase } from '@/lib/supabase/admin';
import { kreyaEnabled } from '@/lib/kreya/config';
import { kreyaFetch } from '@/lib/kreya/client';

function digitsPhone(raw = '') {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length >= 10) return d.slice(-10);
  return d;
}

async function resolveKreyaLines(admin, items = []) {
  const slugs = [
    ...new Set(
      (items || [])
        .map((it) => String(it.product_slug || it.slug || '').trim())
        .filter(Boolean),
    ),
  ];
  if (!slugs.length) return { lines: [], missing: ['(no line items)'] };

  const { data: variants, error } = await admin
    .from('product_color_variants')
    .select('id, slug, kreya_sku, kreya_inventory_id, price')
    .in('slug', slugs);
  if (error) throw error;

  const bySlug = new Map((variants || []).map((v) => [v.slug, v]));
  const lines = [];
  const missing = [];

  for (const it of items || []) {
    const slug = String(it.product_slug || it.slug || '').trim();
    const qty = Math.max(1, Number(it.qty || it.quantity) || 1);
    const unitPrice = Number(it.unit_price ?? it.price ?? 0);
    const variant = bySlug.get(slug);
    const kreyaSku = String(variant?.kreya_sku || '').trim();
    const kreyaInventoryId = variant?.kreya_inventory_id;

    if (!kreyaSku && (kreyaInventoryId == null || kreyaInventoryId === '')) {
      missing.push(slug || '(unknown slug)');
      continue;
    }

    const line = {
      quantity: qty,
      priceMode: 'manual',
      unitPrice: (Math.max(0, unitPrice) || 0).toFixed(2),
      hmCharge: '0.00',
      externalLineRef: `${slug}-x${qty}`.slice(0, 80),
    };
    if (kreyaInventoryId != null && kreyaInventoryId !== '') {
      line.inventoryId = Number(kreyaInventoryId);
    } else {
      line.sku = kreyaSku;
    }
    lines.push(line);
  }

  return { lines, missing };
}

async function upsertKreyaCustomer(orderRow) {
  const shipping = orderRow.shipping || {};
  const phone = digitsPhone(shipping.phone || shipping.mobile || '');
  const name =
    String(shipping.fullName || shipping.name || orderRow.email || 'Online customer').trim() ||
    'Online customer';
  const externalRef = String(orderRow.user_id || orderRow.email || orderRow.id).slice(0, 80);

  if (phone) {
    const found = await kreyaFetch('/customers', { query: { phone, pageSize: 50 } });
    const hit = Array.isArray(found?.data) ? found.data[0] : null;
    if (hit?.id) return hit.id;
  }

  const created = await kreyaFetch('/customers', {
    method: 'POST',
    idempotencyKey: `cust-${externalRef}`.replace(/[^a-zA-Z0-9._:-]/g, '-').slice(0, 100),
    body: {
      name,
      phone: phone || '0000000000',
      email: orderRow.email || '',
      address: [shipping.addressLine1, shipping.addressLine2].filter(Boolean).join(', '),
      city: shipping.city || '',
      state: shipping.state || '',
      pincode: shipping.pincode || shipping.pin || '',
      customerType: 'retail',
      externalRef,
    },
  });
  return created?.data?.id;
}

/**
 * @param {object} orderRow - DB order row
 * @param {object[]} items - order_items rows
 */
export async function pushOrderToKreya(orderRow, items = []) {
  if (!kreyaEnabled()) {
    return { ok: true, skipped: true, reason: 'disabled' };
  }
  if (!orderRow?.id) {
    return { ok: false, error: 'Missing order' };
  }

  const admin = createAdminSupabase();

  // Already synced
  if (orderRow.kreya_order_id || orderRow.kreya_sync_status === 'synced') {
    return {
      ok: true,
      skipped: true,
      reason: 'already_synced',
      kreyaOrderId: orderRow.kreya_order_id,
    };
  }

  try {
    const { lines, missing } = await resolveKreyaLines(admin, items);
    if (missing.length) {
      const message = `Unmapped SKUs (set Kreya SKU on variants): ${missing.join(', ')}`;
      await admin
        .from('orders')
        .update({
          kreya_sync_status: 'error',
          kreya_sync_error: message.slice(0, 500),
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderRow.id);
      return { ok: false, error: message };
    }

    const customerId = await upsertKreyaCustomer(orderRow);
    if (!customerId) {
      throw new Error('Could not resolve Kreya customer');
    }

    const paid = Number(orderRow.total || 0);
    const externalRef = String(orderRow.order_number || orderRow.id).slice(0, 80);
    const paymentId = String(orderRow.razorpay_payment_id || '').trim();

    const body = {
      customerId,
      items: lines,
      priceIncludesGst: true,
      channel: 'online',
      discountAmount: Number(orderRow.discount_amount || 0).toFixed(2),
      paidAmount: paid.toFixed(2),
      paymentMode: paymentId ? 'upi' : 'other',
      reference: paymentId || externalRef,
      notes: `Velvet Shell order ${externalRef}`,
      externalRef,
    };

    const created = await kreyaFetch('/sales/orders', {
      method: 'POST',
      idempotencyKey: `order-${externalRef}`.replace(/[^a-zA-Z0-9._:-]/g, '-').slice(0, 100),
      body,
    });

    const data = created?.data || {};
    await admin
      .from('orders')
      .update({
        kreya_order_id: data.id != null ? String(data.id) : '',
        kreya_order_no: data.order_no || '',
        kreya_sync_status: 'synced',
        kreya_sync_error: '',
        kreya_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderRow.id);

    return {
      ok: true,
      kreyaOrderId: data.id,
      kreyaOrderNo: data.order_no,
      requestId: created?.requestId,
    };
  } catch (err) {
    console.error('[kreya] pushOrderToKreya', err?.message || err, err?.requestId || '');
    try {
      await admin
        .from('orders')
        .update({
          kreya_sync_status: 'error',
          kreya_sync_error: String(err?.message || 'Kreya push failed').slice(0, 500),
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderRow.id);
    } catch {
      /* ignore */
    }
    return { ok: false, error: err?.message || 'Kreya push failed', requestId: err?.requestId };
  }
}

/**
 * Cancel a previously synced Kreya invoice. Fail-soft.
 */
export async function cancelOrderInKreya(orderRow, reason = 'Cancelled on Velvet Shell') {
  if (!kreyaEnabled()) {
    return { ok: true, skipped: true, reason: 'disabled' };
  }
  const kreyaId = orderRow?.kreya_order_id;
  if (!kreyaId) {
    return { ok: true, skipped: true, reason: 'not_synced' };
  }

  try {
    const json = await kreyaFetch(`/sales/orders/${kreyaId}/cancel`, {
      method: 'POST',
      body: {
        reason: String(reason || 'Cancelled on website').slice(0, 200),
        notes: `Velvet order ${orderRow.order_number || orderRow.id}`,
      },
    });
    return { ok: true, data: json };
  } catch (err) {
    console.error('[kreya] cancelOrderInKreya', err?.message || err);
    return { ok: false, error: err?.message || 'Kreya cancel failed', requestId: err?.requestId };
  }
}

/** Safe wrapper used from checkout — never throws. */
export async function safePushOrderToKreya(orderRow, items) {
  try {
    return await pushOrderToKreya(orderRow, items);
  } catch (err) {
    console.error('[kreya] safePush unexpected', err);
    return { ok: false, error: err?.message || 'unexpected' };
  }
}
