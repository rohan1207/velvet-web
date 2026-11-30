import { NextResponse } from 'next/server';
import { readSessionFromRequest } from '@/lib/session';
import { allowInsecureTlsIfConfigured } from '@/lib/tls';
import { syncKreyaInventoryStock } from '@/lib/kreya/inventory-sync';

/**
 * Manual stock pull from Kreya.
 * Only updates stock/out_of_stock on variants with kreya_sku / kreya_inventory_id.
 */
export async function POST(request) {
  if (!readSessionFromRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  allowInsecureTlsIfConfigured();

  try {
    const body = await request.json().catch(() => ({}));
    const result = await syncKreyaInventoryStock({ full: Boolean(body.full) });
    return NextResponse.json(result);
  } catch (err) {
    console.error('[kreya/sync-stock]', err);
    return NextResponse.json(
      {
        ok: false,
        error: err.message || 'Stock sync failed',
        requestId: err.requestId || '',
      },
      { status: 500 },
    );
  }
}
