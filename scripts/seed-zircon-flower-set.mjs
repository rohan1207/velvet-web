/**
 * Seed Zircon Flower Jewellery Set + member products (draft, stock 1).
 * Usage: node scripts/seed-zircon-flower-set.mjs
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

const SET = {
  name: 'Zircon Flower Jewellery Set',
  description:
    'A charming 925 sterling silver jewellery set featuring floral designs accented with sparkling zircon detailing. The coordinated pieces add a feminine touch to festive and occasion looks while offering the versatility of a complete jewellery set.',
  material: '925 Sterling Silver',
  design: 'Zircon Flower',
  colour: 'Silver',
};

const PRODUCTS = [
  {
    name: 'Zircon Flower Earrings',
    category: 'earrings',
    typeLabel: 'Floral Earrings',
    price: 999,
    description:
      'Delicate 925 sterling silver earrings with a zircon-accented flower motif — a soft sparkle for festive and everyday looks.',
  },
  {
    name: 'Zircon Flower Ring',
    category: 'rings',
    typeLabel: 'Floral Ring',
    price: 1099,
    description:
      'A minimal 925 sterling silver ring centred on a flower design with sparkling zircon detailing.',
  },
  {
    name: 'Zircon Flower Necklace',
    category: 'necklaces',
    typeLabel: 'Floral Necklace',
    price: 1999,
    description:
      'A charming 925 sterling silver necklace with a floral pendant accented by sparkling zircon stones.',
  },
  {
    name: 'Zircon Flower Bracelet',
    category: 'bracelets',
    typeLabel: 'Floral Bracelet',
    price: 1099,
    description:
      'A delicate 925 sterling silver bracelet with a zircon-accented flower motif — soft sparkle for festive and everyday looks.',
  },
];

loadEnvLocal();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const now = new Date().toISOString();
const STOCK = 1;
const createdProducts = [];

async function ensureProduct(product) {
  const familySlug = slugify(product.name);
  const { data: existing } = await db
    .from('product_families')
    .select('id,slug,name,category,status')
    .eq('slug', familySlug)
    .maybeSingle();

  if (existing?.id) {
    const { data: variants } = await db
      .from('product_color_variants')
      .select('id,slug,stock')
      .eq('family_id', existing.id)
      .order('sort_order', { ascending: true });
    const primary = variants?.[0] || null;
    if (primary?.id) {
      await db
        .from('product_color_variants')
        .update({ stock: STOCK, out_of_stock: false, updated_at: now })
        .eq('id', primary.id);
    }
    createdProducts.push({
      familyId: existing.id,
      variantId: primary?.id || null,
      name: existing.name,
      slug: existing.slug,
      category: existing.category,
      action: 'exists',
    });
    return;
  }

  const { data: family, error: fErr } = await db
    .from('product_families')
    .insert({
      slug: familySlug,
      name: product.name,
      category: product.category,
      collection_slug: 'the-shell-edit',
      has_color_variants: true,
      shipping: {},
      recommended_family_ids: [],
      badge: '',
      status: 'draft',
      active: false,
      customization_enabled: false,
      customization_fields: [],
      updated_at: now,
    })
    .select('id,slug,name,category,status')
    .single();
  if (fErr) throw fErr;

  const variantSlug = `${familySlug}-silver`;
  const { data: variant, error: vErr } = await db
    .from('product_color_variants')
    .insert({
      family_id: family.id,
      slug: variantSlug,
      color_label: 'Silver',
      color_swatch: '#C5C5C5',
      is_primary: true,
      price: product.price,
      description: product.description,
      story: '',
      care: '',
      features: [
        'Material: 925 Sterling Silver',
        'Design: Zircon Flower',
        `Type: ${product.typeLabel}`,
        'Colour: Silver',
        'Stone: Zircon',
      ],
      material: '925 Sterling Silver',
      finish_label: '925 Silver',
      length_label: product.category === 'rings' ? 'Adjustable' : '',
      size_tags: product.category === 'rings' ? ['Adjustable'] : [],
      reviews: { rating: 0, count: 0, highlights: [] },
      hero_url: '',
      gallery: [],
      stock: STOCK,
      out_of_stock: false,
      active: true,
      sort_order: 0,
      updated_at: now,
    })
    .select('id,slug')
    .single();
  if (vErr) throw vErr;

  createdProducts.push({
    familyId: family.id,
    variantId: variant.id,
    name: family.name,
    slug: family.slug,
    category: family.category,
    price: product.price,
    action: 'created',
  });
}

for (const product of PRODUCTS) {
  await ensureProduct(product);
}

const setSlug = slugify(SET.name);
const { data: existingSet } = await db
  .from('product_sets')
  .select('id,slug,name,status')
  .eq('slug', setSlug)
  .maybeSingle();

let setId = existingSet?.id || null;
let setAction = 'exists';

const colourVariants = [
  {
    id: `c-${Math.random().toString(36).slice(2, 10)}`,
    label: 'Silver',
    swatch: '#C5C5C5',
    heroUrl: '',
    gallery: [],
    isPrimary: true,
  },
];

if (!setId) {
  const { data: createdSet, error: sErr } = await db
    .from('product_sets')
    .insert({
      set_code: null,
      slug: setSlug,
      name: SET.name,
      description: SET.description,
      material: SET.material,
      design: SET.design,
      type_label: 'Jewellery Set',
      colour: SET.colour,
      colour_variants: colourVariants,
      set_sku: '',
      price_override: null,
      hero_url: '',
      gallery: [],
      shipping: {},
      badge: 'Set',
      status: 'draft',
      active: false,
      sort_order: 0,
      updated_at: now,
    })
    .select('id,slug,name,status')
    .single();
  if (sErr) throw sErr;
  setId = createdSet.id;
  setAction = 'created';
} else {
  await db
    .from('product_sets')
    .update({
      description: SET.description,
      material: SET.material,
      design: SET.design,
      colour: SET.colour,
      colour_variants: colourVariants,
      status: 'draft',
      active: false,
      badge: 'Set',
      updated_at: now,
    })
    .eq('id', setId);
  setAction = 'updated';
}

await db.from('product_set_items').delete().eq('set_id', setId);

const itemRows = createdProducts.map((p, i) => ({
  set_id: setId,
  family_id: p.familyId,
  variant_id: p.variantId,
  sort_order: i,
}));

if (itemRows.length) {
  const { error: iErr } = await db.from('product_set_items').insert(itemRows);
  if (iErr) throw iErr;
}

console.log(
  JSON.stringify(
    {
      set: { action: setAction, slug: setSlug, status: 'draft', members: createdProducts.length },
      products: createdProducts,
      stock: STOCK,
    },
    null,
    2,
  ),
);
