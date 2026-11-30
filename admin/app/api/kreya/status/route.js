import { NextResponse } from 'next/server';
import { readSessionFromRequest } from '@/lib/session';
import { allowInsecureTlsIfConfigured } from '@/lib/tls';
import { createAdminSupabase } from '@/lib/supabase';
import { kreyaStatus } from '@/lib/kreya/config';
import { kreyaPing } from '@/lib/kreya/client';

export async function GET(request) {
  if (!readSessionFromRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  allowInsecureTlsIfConfigured();

  const status = kreyaStatus();
  let ping = null;
  let syncState = null;

  try {
    const db = createAdminSupabase();
    const { data } = await db
      .from('kreya_sync_state')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();
    syncState = data || null;
  } catch (err) {
    syncState = { error: err.message || 'Could not read sync state (run db:migrate?)' };
  }

  if (status.enabled) {
    try {
      ping = await kreyaPing();
    } catch (err) {
      ping = {
        ok: false,
        error: err.message || 'Ping failed',
        requestId: err.requestId || '',
      };
    }
  }

  return NextResponse.json({ status, ping, syncState });
}
