/**
 * Set colour variants — card swatches + per-colour heroes (mirrors product colours).
 */

import { sortByColourPriority } from '@/lib/catalog/color-order';

const SWATCH_PRESETS = [
  { label: 'Gold', swatch: '#D4AF64' },
  { label: 'Silver', swatch: '#C5C5C5' },
  { label: 'Green', swatch: '#2F6B4F' },
  { label: 'Blue', swatch: '#4A7BA7' },
  { label: 'Pink', swatch: '#E8B4C4' },
  { label: 'White', swatch: '#F5F5F5' },
  { label: 'Purple', swatch: '#6B3FA0' },
  { label: 'Clear', swatch: '#E8EEF2' },
  { label: 'Red', swatch: '#A83B3B' },
  { label: 'Black', swatch: '#2D2B2B' },
];

const TWO_TONE_PRESETS = [
  { label: 'White / Gold', swatch: '#F5F5F5/#D4AF64' },
  { label: 'Pink / Gold', swatch: '#E8B4C4/#D4AF64' },
  { label: 'Green / Gold', swatch: '#2F6B4F/#D4AF64' },
  { label: 'Blue / Gold', swatch: '#4A7BA7/#D4AF64' },
  { label: 'Silver / Gold', swatch: '#C5C5C5/#D4AF64' },
  { label: 'White / Silver', swatch: '#F5F5F5/#C5C5C5' },
  { label: 'Pink / Silver', swatch: '#E8B4C4/#C5C5C5' },
  { label: 'Green / Silver', swatch: '#2F6B4F/#C5C5C5' },
];

function newId() {
  return `c-${Math.random().toString(36).slice(2, 10)}`;
}

export function swatchFromLabel(label = '') {
  const raw = String(label || '').trim();
  if (!raw) return '#C5C5C5';
  const lower = raw.toLowerCase();

  const two = TWO_TONE_PRESETS.find((p) => p.label.toLowerCase() === lower);
  if (two) return two.swatch;

  const exact = SWATCH_PRESETS.find((p) => p.label.toLowerCase() === lower);
  if (exact) return exact.swatch;

  // Heuristics for compound labels ("Silver with Pink Pearl", "White with Gold")
  const hasGold = /\bgold\b/.test(lower);
  const hasSilver = /\bsilver\b|sterling|925/.test(lower);
  const gem =
    SWATCH_PRESETS.find((p) => {
      const l = p.label.toLowerCase();
      return l !== 'gold' && l !== 'silver' && lower.includes(l);
    })?.swatch || null;

  if (gem && hasGold) return `${gem}/#D4AF64`;
  if (gem && hasSilver) return `${gem}/#C5C5C5`;
  if (gem) return gem;
  if (hasGold && hasSilver) return '#C5C5C5/#D4AF64';
  if (hasGold) return '#D4AF64';
  if (hasSilver) return '#C5C5C5';
  return '#C5C5C5';
}

/** Split legacy free-text colour into labels ("Gold / Silver", "Silver & Gold"). */
export function parseColourLabels(colour = '') {
  return String(colour || '')
    .split(/\s*\/\s*|\s+&\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeGallery(gallery) {
  if (!Array.isArray(gallery)) return [];
  return gallery
    .map((g) => {
      if (typeof g === 'string') {
        const url = g.trim();
        return url ? { url, kind: 'image' } : null;
      }
      const url = String(g?.url || '').trim();
      return url ? { url, kind: g.kind || 'image' } : null;
    })
    .filter(Boolean);
}

export function normalizeColourVariant(raw, index = 0) {
  const label = String(raw?.label || raw?.colorLabel || '').trim() || `Colour ${index + 1}`;
  const gallery = normalizeGallery(raw?.gallery);
  const heroUrl =
    String(raw?.heroUrl || raw?.hero_url || '').trim() || gallery[0]?.url || '';
  const swatch =
    String(raw?.swatch || raw?.colorSwatch || raw?.color_swatch || '').trim() ||
    swatchFromLabel(label);
  return {
    id: String(raw?.id || newId()),
    label,
    swatch,
    heroUrl,
    gallery,
    isPrimary: raw?.isPrimary === true || raw?.is_primary === true,
  };
}

export function normalizeColourVariants(list) {
  const raw = Array.isArray(list) ? list : [];
  let variants = raw.map(normalizeColourVariant).filter((v) => v.label);
  if (!variants.length) return [];
  if (!variants.some((v) => v.isPrimary)) {
    variants = variants.map((v, i) => ({ ...v, isPrimary: i === 0 }));
  }
  return sortByColourPriority(variants, (v) => v.label);
}

/** Build variants from legacy `colour` text when colour_variants is empty. */
export function colourVariantsFromLegacy(colour = '', heroUrl = '', gallery = []) {
  const labels = parseColourLabels(colour);
  if (!labels.length) return [];
  const g = normalizeGallery(gallery);
  const hero = String(heroUrl || '').trim() || g[0]?.url || '';
  return normalizeColourVariants(
    labels.map((label, i) => ({
      label,
      swatch: swatchFromLabel(label),
      // Only the first legacy colour inherits the shared hero until per-colour uploads exist.
      heroUrl: i === 0 ? hero : '',
      gallery: i === 0 ? g : [],
      isPrimary: i === 0,
    })),
  );
}

export function resolveSetColourVariants(row) {
  const fromJson = normalizeColourVariants(row?.colour_variants || row?.colourVariants);
  if (fromJson.length) return fromJson;
  return colourVariantsFromLegacy(
    row?.colour || '',
    row?.hero_url || row?.heroUrl || '',
    row?.gallery,
  );
}

export function colourLabelSummary(variants = []) {
  return (variants || [])
    .map((v) => v.label)
    .filter(Boolean)
    .join(' / ');
}

export { SWATCH_PRESETS, TWO_TONE_PRESETS };
