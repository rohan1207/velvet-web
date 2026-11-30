/**
 * Seed Green Leaves necklace / bracelet / ring as draft catalog products.
 * Usage: node scripts/seed-green-leaves-products.mjs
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

const PRODUCTS = [
  {
    name: 'Green Leaves Pendant Necklace',
    category: 'necklaces',
    typeLabel: 'Pendant Necklace',
    price: 1299,
    description:
      'A graceful 925 sterling silver pendant necklace featuring a green leaf-inspired motif. The nature-led design adds a subtle pop of colour while keeping the overall look refined and easy to style.',
  },
  {
    name: 'Green Leaves Bracelet',
    category: 'bracelets',
    typeLabel: 'Chain & Link Bracelet',
    price: 1099,
    description:
      'A fine 925 sterling silver chain bracelet accented with green leaf detailing. Its nature-inspired design brings a fresh, feminine touch to the wrist and works beautifully as an everyday accessory.',
  },
  {
    name: 'Green Leaves Ring',
    category: 'rings',
    typeLabel: 'Ring',
    price: 1099,
    description:
      'A distinctive 925 sterling silver ring featuring curved green leaf accents. The open design gives the piece a contemporary feel while the nature-inspired detailing adds character.',
  },
];

loadEnvLocal();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const now = new Date().toISOString();
const summary = [];

for (const product of PRODUCTS) {
  const familySlug = slugify(product.name);
  const { data: existing } = await db
    .from('product_families')
    .select('id,slug,status')
    .eq('slug', familySlug)
    .maybeSingle();

  if (existing?.id) {
    summary.push({ name: product.name, action: 'skip-exists', slug: existing.slug });
    continue;
  }

  const familyRow = {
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
  };

  const { data: family, error: fErr } = await db
    .from('product_families')
    .insert(familyRow)
    .select('id,slug,name,category,status')
    .single();
  if (fErr) throw fErr;

  const variantSlug = `${familySlug}-silver`;
  const variantRow = {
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
      'Design: Green Leaves',
      `Type: ${product.typeLabel}`,
      'Colour: Silver',
    ],
    material: '925 Sterling Silver',
    finish_label: '925 Silver',
    length_label: product.category === 'rings' ? 'Adjustable' : '',
    size_tags: product.category === 'rings' ? ['Adjustable'] : [],
    reviews: { rating: 0, count: 0, highlights: [] },
    hero_url: '',
    gallery: [],
    stock: 2,
    out_of_stock: false,
    active: true,
    sort_order: 0,
    updated_at: now,
  };

  const { error: vErr } = await db.from('product_color_variants').insert(variantRow);
  if (vErr) throw vErr;

  summary.push({
    name: family.name,
    action: 'created',
    slug: family.slug,
    category: family.category,
    status: family.status,
    price: product.price,
  });
}

console.log(JSON.stringify({ summary }, null, 2));
