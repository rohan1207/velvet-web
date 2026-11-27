/**
 * Resolve media URLs for admin previews.
 * Absolute (https://, //, data:) stay as-is.
 * Root-relative paths (/images/…) point at the storefront origin so local
 * public assets still preview when admin runs on another host/port.
 */

function storefrontOrigin() {
  const raw =
    process.env.NEXT_PUBLIC_STOREFRONT_ORIGIN ||
    process.env.STOREFRONT_ORIGIN ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    '';
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (trimmed) return trimmed;
  if (typeof window !== 'undefined' && window.location?.origin) {
    // Same-origin rewrite (admin next.config proxies /images etc. in dev).
    return '';
  }
  return 'https://velvetshell.in';
}

export function storefrontMediaUrl(src = '') {
  const value = String(src || '').trim();
  if (!value) return '';
  if (/^(https?:)?\/\//i.test(value) || value.startsWith('data:') || value.startsWith('blob:')) {
    return value;
  }
  if (!value.startsWith('/')) return value;

  const origin = storefrontOrigin();
  if (!origin) return value;
  return `${origin}${value}`;
}
