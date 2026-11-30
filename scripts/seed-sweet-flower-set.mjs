/**
 * Seed Sweet Flower Jewellery Set + all member products (draft, stock 1).
 * Usage: node scripts/seed-sweet-flower-set.mjs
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
  name: 'Sweet Flower Jewellery Set',
  setSku: 'YWJE0113',
  setCode: 'S15',
  description:
    'A coordinated 925 sterling silver jewellery set featuring a sweet flower-inspired design across the necklace, earrings, bracelet and ring. The floral detailing brings a feminine and elegant character to the set, making it a versatile choice for festive occasions, celebrations and gifting.',
  material: '925 Sterling Silver',
  design: 'Sweet Flower',
  colour: 'Silver',
  // Catalog bundle price; sheet 6,196 is sum of individuals
  priceOverride: 2999,
};

const PRODUCTS = [
  {
    name: 'Sweet Flower Pendant Necklace',
    category: 'necklaces',
    typeLabel: 'Pendant Necklace',
    sku: 'YWJE0114',
    price: 1999,
    description:
      'A graceful 925 sterling silver pendant necklace featuring a cluster of sweet flower-inspired detailing along a fine chain. Its feminine design adds a subtle floral accent to both everyday and occasion looks.',
  },
  {
    name: 'Sweet Flower Hoop Earrings',
    category: 'earrings',
    typeLabel: 'Hoop Earrings',
    sku: 'YWJE0115',
    price: 1099,
    description:
      'A charming pair of 925 sterling silver hoop earrings adorned with sweet flower-inspired detailing. The floral accents add a touch of femininity while the hoop silhouette keeps the design versatile and easy to style.',
  },
  {
    name: 'Sweet Flower Open Bracelet',
    category: 'bracelets',
    typeLabel: 'Open Bracelet & Bangle',
    sku: 'YWJE0116',
    price: 1999,
    description:
      'A stylish 925 sterling silver open bracelet featuring sweet flower detailing along its design. Its adjustable silhouette makes it easy to wear, while the floral accents bring a fresh and elegant touch to the wrist.',
  },
  {
    name: 'Sweet Flower Ring',
    category: 'rings',
    typeLabel: 'Ring',
    sku: 'YWJE0117',
    price: 1099,
    description:
      'A statement 925 sterling silver ring featuring an intricate sweet flower-inspired design. The floral detailing gives the piece a distinctive character while keeping it elegant enough for everyday or occasion styling.',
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
    await db
      .from('product_families')
      .update({
        status: 'draft',
        active: false,
        updated_at: now,
      })
      .eq('id', existing.id);

    const { data: variants } = await db
      .from('product_color_variants')
      .select('id,slug,stock')
      .eq('family_id', existing.id)
      .order('sort_order', { ascending: true });
    const primary = variants?.[0] || null;
    if (primary?.id) {
      await db
        .from('product_color_variants')
        .update({
          price: product.price,
          stock: STOCK,
          out_of_stock: false,
          description: product.description,
          updated_at: now,
        })
        .eq('id', primary.id);
    }
    createdProducts.push({
      familyId: existing.id,
      variantId: primary?.id || null,
      name: existing.name,
      slug: existing.slug,
      category: existing.category,
      price: product.price,
      action: 'exists-draft',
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
        `SKU ${product.sku}`,
        'Material: 925 Sterling Silver',
        'Design: Sweet Flower',
        `Type: ${product.typeLabel}`,
        'Colour: Silver',
      ],
      material: '925 Sterling Silver',
      finish_label: '925 Silver',
      length_label: product.category === 'rings' ? 'Adjustable' : 'One size',
      size_tags: product.category === 'rings' ? ['Adjustable'] : ['One size'],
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

const setRow = {
  set_code: SET.setCode,
  slug: setSlug,
  name: SET.name,
  description: SET.description,
  material: SET.material,
  design: SET.design,
  type_label: 'Jewellery Set',
  colour: SET.colour,
  colour_variants: colourVariants,
  set_sku: SET.setSku,
  price_override: SET.priceOverride,
  hero_url: '',
  gallery: [],
  shipping: {},
  badge: 'Set',
  status: 'draft',
  active: false,
  sort_order: 15,
  updated_at: now,
};

if (!setId) {
  const { data: createdSet, error: sErr } = await db
    .from('product_sets')
    .insert(setRow)
    .select('id,slug,name,status')
    .single();
  if (sErr) throw sErr;
  setId = createdSet.id;
  setAction = 'created';
} else {
  const { error: uErr } = await db.from('product_sets').update(setRow).eq('id', setId);
  if (uErr) throw uErr;
  setAction = 'updated-draft';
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
      set: {
        action: setAction,
        slug: setSlug,
        status: 'draft',
        members: createdProducts.length,
        priceOverride: SET.priceOverride,
      },
      products: createdProducts,
      stock: STOCK,
    },
    null,
    2,
  ),
);
