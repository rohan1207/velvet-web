/**
 * Add missing bracelet + earrings to Zircon Jewellery Set (S05 / YWJE0084).
 * Usage: node scripts/seed-zircon-jewellery-set-missing.mjs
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

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

const SET_SLUG = 'zircon-jewellery-set-s05';

/** Existing set members (already in DB) */
const EXISTING = [
  {
    name: 'Zircon Princess-Cut Pendant Necklace',
    slug: 'zircon-princess-cut-pendant-necklace-ywje0086',
  },
  {
    name: 'Zircon Princess-Cut Ring',
    slug: 'zircon-princess-cut-ring-ywje0087',
  },
];

/** Missing pieces from the sheet */
const MISSING = [
  {
    name: 'Zircon Princess-Cut Bracelet',
    category: 'bracelets',
    typeLabel: 'Chain & Link Bracelet',
    sku: 'YWJE0085',
    slug: 'zircon-princess-cut-bracelet-ywje0085',
    price: 1699,
    stock: 3,
    description:
      'A refined 925 sterling silver chain bracelet featuring a zircon princess-cut accent. Its clean design adds a subtle sparkle to the wrist and pairs effortlessly with both everyday and occasion looks.',
  },
  {
    name: 'Zircon Princess-Cut Earrings',
    category: 'earrings',
    typeLabel: 'Drop Earrings',
    sku: 'YWJE0084-ER',
    slug: 'zircon-princess-cut-earrings-ywje0084-er',
    price: 1299,
    stock: 3,
    description:
      'Elegant 925 sterling silver drop earrings accented with zircon princess-cut detailing and soft pearl touches — a refined finish for festive and occasion looks.',
  },
];

loadEnvLocal();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const now = new Date().toISOString();

async function ensureProduct(product) {
  const familySlug = product.slug || slugify(`${product.name}-${product.sku}`);
  const { data: existing } = await db
    .from('product_families')
    .select('id,slug,name,category,status')
    .eq('slug', familySlug)
    .maybeSingle();

  if (existing?.id) {
    const { data: variants } = await db
      .from('product_color_variants')
      .select('id,slug,stock,price')
      .eq('family_id', existing.id)
      .order('sort_order', { ascending: true });
    const primary = variants?.[0] || null;
    if (primary?.id) {
      await db
        .from('product_color_variants')
        .update({
          price: product.price,
          stock: product.stock,
          out_of_stock: product.stock <= 0,
          updated_at: now,
        })
        .eq('id', primary.id);
    }
    return {
      familyId: existing.id,
      variantId: primary?.id || null,
      name: existing.name,
      slug: existing.slug,
      category: existing.category,
      action: 'exists',
    };
  }

  const { data: family, error: fErr } = await db
    .from('product_families')
    .insert({
      slug: familySlug,
      name: product.name,
      category: product.category,
      collection_slug: 'the-shell-edit',
      has_color_variants: false,
      shipping: {},
      recommended_family_ids: [],
      badge: product.typeLabel,
      status: 'draft',
      active: false,
      customization_enabled: false,
      customization_fields: [],
      updated_at: now,
    })
    .select('id,slug,name,category,status')
    .single();
  if (fErr) throw fErr;

  const { data: variant, error: vErr } = await db
    .from('product_color_variants')
    .insert({
      family_id: family.id,
      slug: familySlug,
      color_label: 'Silver',
      color_swatch: '#C5C5C5',
      is_primary: true,
      price: product.price,
      description: product.description,
      story: '',
      care: '',
      features: [
        `SKU ${product.sku}`,
        product.typeLabel,
        'Design: Zircon Princess Cut',
        '925 Sterling Silver',
        'Finish: Sterling Silver',
        'Colour: Silver',
        'Stone: Zircon & Pearl',
      ],
      material: '925 Sterling Silver',
      finish_label: '925 Silver',
      length_label: product.category === 'rings' ? 'Adjustable' : 'One size',
      size_tags: product.category === 'rings' ? ['Adjustable'] : ['One size'],
      reviews: { rating: 0, count: 0, highlights: [] },
      hero_url: '',
      gallery: [],
      stock: product.stock,
      out_of_stock: false,
      active: true,
      sort_order: 0,
      updated_at: now,
    })
    .select('id,slug')
    .single();
  if (vErr) throw vErr;

  return {
    familyId: family.id,
    variantId: variant.id,
    name: family.name,
    slug: family.slug,
    category: family.category,
    price: product.price,
    action: 'created',
  };
}

async function loadExisting(ref) {
  const { data: family, error } = await db
    .from('product_families')
    .select('id,slug,name,category')
    .eq('slug', ref.slug)
    .maybeSingle();
  if (error) throw error;
  if (!family) throw new Error(`Missing existing product: ${ref.slug}`);
  const { data: variants } = await db
    .from('product_color_variants')
    .select('id,slug')
    .eq('family_id', family.id)
    .order('sort_order', { ascending: true });
  return {
    familyId: family.id,
    variantId: variants?.[0]?.id || null,
    name: family.name,
    slug: family.slug,
    category: family.category,
    action: 'linked',
  };
}

const createdMissing = [];
for (const product of MISSING) {
  createdMissing.push(await ensureProduct(product));
}

const existingMembers = [];
for (const ref of EXISTING) {
  existingMembers.push(await loadExisting(ref));
}

const { data: setRow, error: setErr } = await db
  .from('product_sets')
  .select('id,slug,name,status')
  .eq('slug', SET_SLUG)
  .maybeSingle();
if (setErr) throw setErr;
if (!setRow?.id) throw new Error(`Set not found: ${SET_SLUG}`);

// Sheet order: bracelet, necklace, ring, earrings — keep necklace/ring positions
// and append missing pieces so the set has all four.
const members = [
  createdMissing.find((p) => p.category === 'bracelets'),
  existingMembers.find((p) => p.category === 'necklaces'),
  existingMembers.find((p) => p.category === 'rings'),
  createdMissing.find((p) => p.category === 'earrings'),
].filter(Boolean);

if (members.length !== 4) {
  throw new Error(`Expected 4 members, got ${members.length}`);
}

await db.from('product_set_items').delete().eq('set_id', setRow.id);
const { error: iErr } = await db.from('product_set_items').insert(
  members.map((m, i) => ({
    set_id: setRow.id,
    family_id: m.familyId,
    variant_id: m.variantId,
    sort_order: i,
  })),
);
if (iErr) throw iErr;

console.log(
  JSON.stringify(
    {
      set: { slug: SET_SLUG, status: setRow.status, members: members.length },
      missing: createdMissing,
      linked: existingMembers,
    },
    null,
    2,
  ),
);
