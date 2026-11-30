/**
 * KreyaJewel360 — opt-in only.
 * When disabled / misconfigured, every helper no-ops. Velvet never depends on Kreya.
 */

export function kreyaEnabled() {
  const flag = String(process.env.KREYA_ENABLED || '')
    .trim()
    .toLowerCase();
  if (!(flag === '1' || flag === 'true' || flag === 'yes' || flag === 'on')) {
    return false;
  }
  return Boolean(kreyaBaseUrl() && (kreyaApiKey() || (kreyaClientId() && kreyaClientSecret())));
}

export function kreyaBaseUrl() {
  return String(process.env.KREYA_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
}

export function kreyaClientId() {
  return String(process.env.KREYA_CLIENT_ID || '').trim();
}

export function kreyaClientSecret() {
  return String(process.env.KREYA_CLIENT_SECRET || '').trim();
}

/** Long-lived key — preferred for server jobs (avoids 15-min OAuth refresh). */
export function kreyaApiKey() {
  return String(process.env.KREYA_API_KEY || '').trim();
}

export function kreyaStatus() {
  return {
    enabled: kreyaEnabled(),
    flagOn: ['1', 'true', 'yes', 'on'].includes(
      String(process.env.KREYA_ENABLED || '')
        .trim()
        .toLowerCase(),
    ),
    baseUrlConfigured: Boolean(kreyaBaseUrl()),
    hasApiKey: Boolean(kreyaApiKey()),
    hasOAuthClient: Boolean(kreyaClientId() && kreyaClientSecret()),
    stockSyncWrites: 'stock_and_oos_only',
    catalogSafe: true,
  };
}
