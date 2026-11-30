import { NextResponse } from 'next/server';
import { syncKreyaInventoryStock } from '@/lib/kreya/inventory-sync';
import { kreyaEnabled } from '@/lib/kreya/config';

/**
 * Optional Vercel cron: pull Kreya stock into mapped variants only.
 * Protect with CRON_SECRET (Authorization: Bearer …) or KREYA_CRON_SECRET.
 */
export async function GET(request) {
  const secret =
    process.env.KREYA_CRON_SECRET || process.env.CRON_SECRET || '';
  if (secret) {
    const auth = request.headers.get('authorization') || '';
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  if (!kreyaEnabled()) {
    return NextResponse.json({ ok: true, skipped: true, reason: 'disabled' });
  }

  try {
    const result = await syncKreyaInventoryStock({ full: false });
    return NextResponse.json(result);
  } catch (err) {
    console.error('[cron/kreya-stock]', err);
    return NextResponse.json(
      { ok: false, error: err.message || 'Sync failed' },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  return GET(request);
}
