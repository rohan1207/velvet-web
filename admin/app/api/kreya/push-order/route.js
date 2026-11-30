import { NextResponse } from 'next/server';
import { readSessionFromRequest } from '@/lib/session';
import { allowInsecureTlsIfConfigured } from '@/lib/tls';
import { createAdminSupabase } from '@/lib/supabase';
import { pushOrderToKreya } from '@/lib/kreya/push-order';

/** Retry / manual push of one Velvet order into Kreya. */
export async function POST(request) {
  if (!readSessionFromRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  allowInsecureTlsIfConfigured();

  try {
    const body = await request.json().catch(() => ({}));
    const orderId = String(body.orderId || '').trim();
    if (!orderId) {
      return NextResponse.json({ error: 'orderId required' }, { status: 400 });
    }

    const db = createAdminSupabase();
    const { data: order, error } = await db
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', orderId)
      .maybeSingle();
    if (error) throw error;
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Allow retry after error by clearing synced flag only when force=true
    if (body.force && order.kreya_sync_status === 'synced') {
      await db
        .from('orders')
        .update({
          kreya_order_id: null,
          kreya_order_no: '',
          kreya_sync_status: '',
          kreya_sync_error: '',
          kreya_synced_at: null,
        })
        .eq('id', orderId);
      order.kreya_order_id = null;
      order.kreya_sync_status = '';
    }

    const result = await pushOrderToKreya(order, order.order_items || []);
    return NextResponse.json(result);
  } catch (err) {
    console.error('[kreya/push-order]', err);
    return NextResponse.json(
      { ok: false, error: err.message || 'Push failed', requestId: err.requestId || '' },
      { status: 500 },
    );
  }
}
