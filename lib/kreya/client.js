/**
 * Minimal KreyaJewel360 HTTP client.
 * Failures throw — callers MUST catch so Velvet flows never break.
 */

import {
  kreyaApiKey,
  kreyaBaseUrl,
  kreyaClientId,
  kreyaClientSecret,
  kreyaEnabled,
} from '@/lib/kreya/config';

let cachedToken = null;
let cachedTokenExpiresAt = 0;

function assertEnabled() {
  if (!kreyaEnabled()) {
    const err = new Error('KreyaJewel360 is disabled or not configured');
    err.code = 'KREYA_DISABLED';
    throw err;
  }
}

async function getAccessToken() {
  const apiKey = kreyaApiKey();
  if (apiKey) return apiKey;

  const now = Date.now();
  if (cachedToken && now < cachedTokenExpiresAt - 30_000) {
    return cachedToken;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: kreyaClientId(),
    client_secret: kreyaClientSecret(),
  });

  const res = await fetch(`${kreyaBaseUrl()}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    const err = new Error(json?.message || json?.error?.message || `OAuth failed (${res.status})`);
    err.status = res.status;
    err.requestId = json?.requestId;
    throw err;
  }
  cachedToken = json.access_token;
  const ttlSec = Number(json.expires_in) || 900;
  cachedTokenExpiresAt = now + ttlSec * 1000;
  return cachedToken;
}

/**
 * @param {string} path - begins with /
 * @param {{ method?: string, body?: any, idempotencyKey?: string, query?: Record<string,string|number|undefined> }} [opts]
 */
export async function kreyaFetch(path, opts = {}) {
  assertEnabled();
  const method = opts.method || 'GET';
  const url = new URL(`${kreyaBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v === undefined || v === null || v === '') continue;
      url.searchParams.set(k, String(v));
    }
  }

  const headers = {
    Authorization: `Bearer ${await getAccessToken()}`,
    Accept: 'application/json',
  };
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (opts.idempotencyKey) {
    headers['Idempotency-Key'] = String(opts.idempotencyKey).slice(0, 100);
  }

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false || json?.success === false) {
    const err = new Error(
      json?.message || json?.error?.message || `Kreya ${method} ${path} failed (${res.status})`,
    );
    err.status = res.status;
    err.code = json?.error?.code || '';
    err.requestId = json?.requestId || '';
    err.payload = json;
    // Expired JWT — clear cache so next call refreshes
    if (res.status === 401) {
      cachedToken = null;
      cachedTokenExpiresAt = 0;
    }
    throw err;
  }
  return json;
}

export async function kreyaPing() {
  assertEnabled();
  // Lightweight read — first page of inventory
  const json = await kreyaFetch('/inventory/items', {
    query: { page: 1, pageSize: 50 },
  });
  return {
    ok: true,
    total: json?.meta?.total ?? (Array.isArray(json?.data) ? json.data.length : 0),
    requestId: json?.requestId || '',
  };
}
