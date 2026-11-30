/**
 * Pull stock from Kreya → Velvet.
 * SAFETY: only updates stock + out_of_stock on variants that already have
 * kreya_sku or kreya_inventory_id set. Never creates/edits products, prices, or media.
 */

import { createAdminSupabase } from '@/lib/supabase/admin';
import { kreyaEnabled } from '@/lib/kreya/config';
import { kreyaFetch } from '@/lib/kreya/client';

function stockFromItem(item) {
  const free = Number(item?.free_quantity);
  if (Number.isFinite(free)) return Math.max(0, Math.floor(free));
  const qty = Number(item?.quantity);
  if (Number.isFinite(qty)) return Math.max(0, Math.floor(qty));
  return null;
}

async function loadMappedVariants(admin) {
  const { data, error } = await admin
    .from('product_color_variants')
    .select('id, slug, kreya_sku, kreya_inventory_id, stock, out_of_stock')
    .or('kreya_sku.neq.,kreya_inventory_id.not.is.null');
  if (error) throw error;
  const bySku = new Map();
  const byInventoryId = new Map();
  for (const v of data || []) {
    const sku = String(v.kreya_sku || '').trim();
    if (sku) bySku.set(sku.toLowerCase(), v);
    if (v.kreya_inventory_id != null) byInventoryId.set(String(v.kreya_inventory_id), v);
  }
  return { bySku, byInventoryId, totalMapped: (data || []).length };
}

async function applyItems(admin, items, maps, counters) {
  const { bySku, byInventoryId } = maps;
  for (const item of items || []) {
    counters.scanned += 1;
    const code = String(item?.item_code || item?.sku || '').trim();
    const invId = item?.id != null ? String(item.id) : '';
    const variant =
      (invId && byInventoryId.get(invId)) ||
      (code && bySku.get(code.toLowerCase())) ||
      null;
    if (!variant) {
      counters.unmatched += 1;
      continue;
    }
    const stock = stockFromItem(item);
    if (stock == null) continue;
    if (Number(variant.stock) === stock && !!variant.out_of_stock === stock <= 0) {
      continue;
    }
    const { error } = await admin
      .from('product_color_variants')
      .update({
        stock,
        out_of_stock: stock <= 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', variant.id);
    if (error) throw error;
    counters.updated += 1;
    variant.stock = stock;
    variant.out_of_stock = stock <= 0;
  }
}

/**
 * @param {{ full?: boolean }} [opts]
 */
export async function syncKreyaInventoryStock(opts = {}) {
  if (!kreyaEnabled()) {
    return { ok: true, skipped: true, reason: 'disabled', updated: 0 };
  }

  const admin = createAdminSupabase();
  const maps = await loadMappedVariants(admin);
  if (!maps.totalMapped) {
    return {
      ok: true,
      updated: 0,
      scanned: 0,
      message: 'No variants have Kreya SKU / inventory ID mapped — nothing to update.',
    };
  }

  const { data: state } = await admin
    .from('kreya_sync_state')
    .select('*')
    .eq('id', 'default')
    .maybeSingle();

  const updatedSince = opts.full ? null : state?.inventory_updated_since || null;
  const counters = { scanned: 0, updated: 0, unmatched: 0 };
  let nextUpdatedSince = updatedSince;
  let useSyncFeed = true;

  // --- Prefer /inventory/sync (cursor). Fall back to paged /inventory/items. ---
  try {
    let cursor = null;
    for (let page = 0; page < 200; page += 1) {
      const json = await kreyaFetch('/inventory/sync', {
        query: {
          pageSize: 1000,
          ...(updatedSince ? { updatedSince: new Date(updatedSince).toISOString() } : {}),
          ...(cursor ? { cursor } : {}),
        },
      });
      const items = Array.isArray(json?.data) ? json.data : [];
      const meta = json?.meta || {};
      if (meta.nextUpdatedSince) nextUpdatedSince = meta.nextUpdatedSince;
      await applyItems(admin, items, maps, counters);
      if (!meta.hasMore) break;
      cursor = meta.nextCursor || null;
      if (!cursor) break;
    }
  } catch (err) {
    if (!(err.status === 404 || /not found/i.test(err.message || ''))) throw err;
    useSyncFeed = false;
  }

  if (!useSyncFeed) {
    for (let page = 1; page <= 200; page += 1) {
      const json = await kreyaFetch('/inventory/items', {
        query: {
          page,
          pageSize: 1000,
          ...(updatedSince ? { updatedSince: new Date(updatedSince).toISOString() } : {}),
        },
      });
      const items = Array.isArray(json?.data) ? json.data : [];
      const meta = json?.meta || {};
      await applyItems(admin, items, maps, counters);
      const pageSize = Number(meta.pageSize) || 1000;
      const total = Number(meta.total) || 0;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      if (page >= totalPages || items.length === 0) break;
    }
    nextUpdatedSince = new Date().toISOString();
  }

  const result = {
    ok: true,
    updated: counters.updated,
    scanned: counters.scanned,
    unmatched: counters.unmatched,
    mappedVariants: maps.totalMapped,
    full: Boolean(opts.full),
    feed: useSyncFeed ? 'sync' : 'items',
    nextUpdatedSince: nextUpdatedSince || null,
  };

  await admin.from('kreya_sync_state').upsert(
    {
      id: 'default',
      inventory_updated_since: nextUpdatedSince || state?.inventory_updated_since || null,
      last_inventory_sync_at: new Date().toISOString(),
      last_inventory_result: result,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );

  return result;
}
