'use client';

import { useCallback, useEffect, useState } from 'react';
import { LoadingBlock } from '@/components/LoadingSpinner';

export default function KreyaIntegrationPage() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(null);
  const [ping, setPing] = useState(null);
  const [syncState, setSyncState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [retryOrderId, setRetryOrderId] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const res = await fetch('/api/kreya/status', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setStatus(data.status || null);
      setPing(data.ping || null);
      setSyncState(data.syncState || null);
    } catch (err) {
      setError(err.message || 'Failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function syncStock(full) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await fetch('/api/kreya/sync-stock', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full: Boolean(full) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || 'Sync failed');
      }
      setMessage(
        data.skipped
          ? `Skipped: ${data.reason || 'disabled'}`
          : `Stock sync done — updated ${data.updated || 0} mapped variants (scanned ${data.scanned || 0}).`,
      );
      await refresh();
    } catch (err) {
      setError(err.message || 'Sync failed');
    } finally {
      setBusy(false);
    }
  }

  async function retryPush() {
    const orderId = retryOrderId.trim();
    if (!orderId) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await fetch('/api/kreya/push-order', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || 'Push failed');
      }
      setMessage(
        data.skipped
          ? `Skipped: ${data.reason}`
          : `Pushed to Kreya — ${data.kreyaOrderNo || data.kreyaOrderId || 'ok'}`,
      );
    } catch (err) {
      setError(err.message || 'Push failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingBlock label="Loading Kreya status…" />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl md:text-4xl">KreyaJewel360</h1>
        <p className="mt-2 text-sm text-[#7a736c]">
          Optional shop ERP bridge. Velvet catalog, prices, and checkout stay authoritative —
          Kreya only receives invoices and can update stock on variants you explicitly map.
        </p>
      </div>

      {error ? <p className="text-sm text-[#5e062a]">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}

      <section className="card space-y-3 p-5">
        <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">
          Connection
        </p>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[#7a736c]">Enabled</dt>
            <dd className="font-medium text-[#2d2b2b]">
              {status?.enabled ? 'Yes' : 'No — set KREYA_ENABLED=true in env'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7a736c]">Base URL</dt>
            <dd className="font-medium text-[#2d2b2b]">
              {status?.baseUrlConfigured ? 'Configured' : 'Missing KREYA_BASE_URL'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7a736c]">Auth</dt>
            <dd className="font-medium text-[#2d2b2b]">
              {status?.hasApiKey
                ? 'API key'
                : status?.hasOAuthClient
                  ? 'OAuth client'
                  : 'Not configured'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7a736c]">Ping</dt>
            <dd className="font-medium text-[#2d2b2b]">
              {!status?.enabled
                ? '—'
                : ping?.ok
                  ? `OK · ~${ping.total ?? '?'} inventory items`
                  : ping?.error || 'Failed'}
            </dd>
          </div>
        </dl>
        <p className="text-[12px] leading-relaxed text-[#7a736c]">
          Safety: stock sync writes <strong>only</strong> stock / sold-out on mapped variants. It
          never creates products, changes names, prices, or images.
        </p>
      </section>

      <section className="card space-y-4 p-5">
        <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">
          Stock sync
        </p>
        <p className="text-sm text-[#7a736c]">
          Last sync:{' '}
          {syncState?.last_inventory_sync_at
            ? new Date(syncState.last_inventory_sync_at).toLocaleString()
            : 'never'}
          {syncState?.last_inventory_result?.updated != null
            ? ` · last updated ${syncState.last_inventory_result.updated}`
            : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !status?.enabled}
            onClick={() => syncStock(false)}
          >
            {busy ? 'Working…' : 'Sync stock (incremental)'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy || !status?.enabled}
            onClick={() => syncStock(true)}
          >
            Full resync
          </button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={refresh}>
            Refresh status
          </button>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <p className="font-label text-[10px] tracking-[0.16em] text-[#7a736c] uppercase">
          Retry order push
        </p>
        <p className="text-sm text-[#7a736c]">
          Paid orders push automatically when Kreya is enabled and line items have a Kreya SKU.
          Use this to retry a failed sync (paste Velvet order UUID).
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            className="input min-w-[16rem] flex-1"
            placeholder="Order UUID"
            value={retryOrderId}
            onChange={(e) => setRetryOrderId(e.target.value)}
          />
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !status?.enabled || !retryOrderId.trim()}
            onClick={retryPush}
          >
            Push to Kreya
          </button>
        </div>
      </section>

      <section className="card space-y-2 p-5 text-sm text-[#7a736c]">
        <p className="font-label text-[10px] tracking-[0.16em] uppercase">Env vars (Vercel)</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <code>KREYA_ENABLED=true</code>
          </li>
          <li>
            <code>KREYA_BASE_URL</code> — https://…/api/v1
          </li>
          <li>
            <code>KREYA_API_KEY</code> or <code>KREYA_CLIENT_ID</code> +{' '}
            <code>KREYA_CLIENT_SECRET</code>
          </li>
          <li>
            Optional cron: <code>GET /api/cron/kreya-stock</code> with{' '}
            <code>Authorization: Bearer CRON_SECRET</code>
          </li>
        </ul>
        <p className="pt-2">
          On each product colour, set <strong>Kreya SKU</strong> (item code) before stock sync or
          order push will apply.
        </p>
      </section>
    </div>
  );
}
