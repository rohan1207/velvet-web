import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnvLocal() {
  const raw = readFileSync(resolve(process.cwd(), '.env.local'), 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([^=]+)=(.*)$/);
    if (!m) continue;
    const key = m[1].trim();
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const PRESETS = [
  ['gold', '#D4AF64'],
  ['silver', '#C5C5C5'],
  ['green', '#2F6B4F'],
  ['blue', '#4A7BA7'],
  ['pink', '#E8B4C4'],
  ['white', '#F5F5F5'],
  ['purple', '#6B3FA0'],
  ['clear', '#E8EEF2'],
  ['red', '#A83B3B'],
  ['black', '#2D2B2B'],
];

function swatchFromLabel(label = '') {
  const lower = String(label || '').toLowerCase();
  if (!lower) return '#C5C5C5';
  for (const [k, v] of PRESETS) {
    if (lower === k) return v;
  }
  const hasGold = /\bgold\b/.test(lower);
  const hasSilver = /\bsilver\b|sterling|925/.test(lower);
  const gem = PRESETS.find(([k]) => k !== 'gold' && k !== 'silver' && lower.includes(k));
  if (gem && hasGold) return `${gem[1]}/#D4AF64`;
  if (gem && hasSilver) return `${gem[1]}/#C5C5C5`;
  if (gem) return gem[1];
  if (hasGold && hasSilver) return '#C5C5C5/#D4AF64';
  if (hasGold) return '#D4AF64';
  if (hasSilver) return '#C5C5C5';
  return '#C5C5C5';
}

function parseLabels(colour = '') {
  return String(colour || '')
    .split(/\s*\/\s*|\s+&\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function id() {
  return `c-${Math.random().toString(36).slice(2, 10)}`;
}

loadEnvLocal();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const { data: sets, error } = await db
  .from('product_sets')
  .select('id,name,colour,hero_url,gallery,colour_variants');
if (error) throw error;

let updated = 0;
for (const row of sets || []) {
  const existing = Array.isArray(row.colour_variants) ? row.colour_variants : [];
  if (existing.length) continue;
  const labels = parseLabels(row.colour || '');
  if (!labels.length) continue;
  const hero = String(row.hero_url || '').trim();
  const gallery = Array.isArray(row.gallery) ? row.gallery : [];
  const next = labels.map((label, i) => ({
    id: id(),
    label,
    swatch: swatchFromLabel(label),
    heroUrl: i === 0 ? hero : '',
    gallery: i === 0 ? gallery : [],
    isPrimary: i === 0,
  }));
  const { error: uErr } = await db
    .from('product_sets')
    .update({ colour_variants: next, updated_at: new Date().toISOString() })
    .eq('id', row.id);
  if (uErr) throw uErr;
  updated += 1;
  console.log('updated', row.name, '->', next.map((c) => c.label).join(' / '));
}

console.log('DONE', { total: sets.length, updated });
