/**
 * Ensure Monstera Leaf Ring is live (Gold + Silver) and linked into
 * Monstera Leaf Jewellery Set.
 *
 * Usage: node scripts/link-monstera-leaf-ring.mjs
 */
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

loadEnvLocal();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const now = new Date().toISOString();
const FAMILY_SLUG = 'monstera-leaf-ring';
const SET_SLUG = 'monstera-leaf-jewellery-set';

const DESCRIPTION =
  'A sculpted Monstera leaf crowns this contemporary ring, with distinctive cut-out details and fine vein texture that give the design a graceful, organic silhouette. Crafted in 925 sterling silver — choose 18K gold-plated or polished silver — it makes a refined nature-inspired accent for everyday styling and special occasions.';

const { data: family, error: fErr } = await db
  .from('product_families')
  .select('id,slug,name,category,status,active')
  .eq('slug', FAMILY_SLUG)
  .maybeSingle();
if (fErr) throw fErr;
if (!family?.id) throw new Error(`Family not found: ${FAMILY_SLUG}`);

await db
  .from('product_families')
  .update({
    name: 'Monstera Leaf Ring',
    category: 'rings',
    status: 'active',
    active: true,
    has_color_variants: true,
    collection_slug: 'the-shell-edit',
    updated_at: now,
  })
  .eq('id', family.id);

const { data: variants, error: vErr } = await db
  .from('product_color_variants')
  .select('id,slug,color_label,price,stock,is_primary')
  .eq('family_id', family.id);
if (vErr) throw vErr;

const gold = (variants || []).find((v) => /gold/i.test(v.color_label));
const silver = (variants || []).find((v) => /silver/i.test(v.color_label));
if (!gold || !silver) throw new Error('Expected Gold and Silver variants');

await db
  .from('product_color_variants')
  .update({
    description: DESCRIPTION,
    material: '925 Sterling Silver',
    finish_label: '18K Gold Plated',
    features: [
      'Material: 925 Sterling Silver',
      'Finish: 18K Gold Plated',
      'Design: Monstera Leaf',
      'Type: Ring',
      'Colour: Gold',
    ],
    price: 3799,
    stock: Math.max(1, Number(gold.stock) || 1),
    out_of_stock: false,
    is_primary: true,
    active: true,
    length_label: 'Adjustable',
    size_tags: ['Adjustable'],
    updated_at: now,
  })
  .eq('id', gold.id);

await db
  .from('product_color_variants')
  .update({
    description: DESCRIPTION,
    material: '925 Sterling Silver',
    finish_label: '925 Silver',
    features: [
      'Material: 925 Sterling Silver',
      'Finish: Sterling Silver',
      'Design: Monstera Leaf',
      'Type: Ring',
      'Colour: Silver',
    ],
    price: 3599,
    stock: Math.max(1, Number(silver.stock) || 1),
    out_of_stock: false,
    is_primary: false,
    active: true,
    length_label: 'Adjustable',
    size_tags: ['Adjustable'],
    updated_at: now,
  })
  .eq('id', silver.id);

// Clear other primaries in case
await db
  .from('product_color_variants')
  .update({ is_primary: false, updated_at: now })
  .eq('family_id', family.id)
  .neq('id', gold.id);

const { data: setRow, error: sErr } = await db
  .from('product_sets')
  .select('id,slug,name,status')
  .eq('slug', SET_SLUG)
  .maybeSingle();
if (sErr) throw sErr;
if (!setRow?.id) throw new Error(`Set not found: ${SET_SLUG}`);

const { data: existingItems } = await db
  .from('product_set_items')
  .select('id,family_id,sort_order')
  .eq('set_id', setRow.id)
  .order('sort_order', { ascending: true });

const already = (existingItems || []).some((i) => i.family_id === family.id);
if (!already) {
  const nextOrder =
    (existingItems || []).reduce((max, i) => Math.max(max, Number(i.sort_order) || 0), -1) + 1;
  const { error: iErr } = await db.from('product_set_items').insert({
    set_id: setRow.id,
    family_id: family.id,
    variant_id: gold.id,
    sort_order: nextOrder,
  });
  if (iErr) throw iErr;
}

const { data: members } = await db
  .from('product_set_items')
  .select('sort_order, product_families(name,slug,category), product_color_variants(color_label,price)')
  .eq('set_id', setRow.id)
  .order('sort_order');

console.log(
  JSON.stringify(
    {
      ring: {
        familyId: family.id,
        slug: FAMILY_SLUG,
        status: 'active',
        colours: ['Gold ₹3799', 'Silver ₹3599'],
        stock: 1,
      },
      set: {
        slug: SET_SLUG,
        status: setRow.status,
        linkedRing: !already ? 'added' : 'already-present',
        members: (members || []).map((m) => ({
          name: m.product_families?.name,
          category: m.product_families?.category,
          colour: m.product_color_variants?.color_label,
          price: m.product_color_variants?.price,
        })),
      },
    },
    null,
    2,
  ),
);
