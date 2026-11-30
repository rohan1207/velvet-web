/**
 * Seed multiple draft jewellery sets + member products from catalog sheets.
 * Usage: node scripts/seed-batch-sets-nov29.mjs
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

const STOCK = 1;

/** @type {Array<{
 *  set: { name: string, description: string, material: string, design: string, colour: string },
 *  products: Array<{ name: string, category: string, typeLabel: string, price: number, description: string, colourLabel?: string, colourSwatch?: string }>
 * }>} */
const GROUPS = [
  {
    set: {
      name: 'Butterfly Jewellery Set',
      description:
        'A charming 925 sterling silver jewellery set featuring coordinated butterfly-inspired pieces, including layered necklace and bracelet designs with matching butterfly accents. The graceful motif and polished detailing create a cohesive look that works beautifully for gifting and special occasions.',
      material: '925 Sterling Silver',
      design: 'Butterfly',
      colour: 'Silver',
    },
    products: [
      {
        name: 'Double-Layered Butterfly Necklace',
        category: 'necklaces',
        typeLabel: 'Double-Layered Necklace',
        price: 1499,
        description:
          'A stylish 925 sterling silver necklace featuring two layers of fine chains accented with a graceful butterfly motif. The layered design adds dimension while keeping the overall look elegant and easy to style.',
      },
      {
        name: 'Butterfly Chain Bracelet',
        category: 'bracelets',
        typeLabel: 'Chain & Link Bracelet',
        price: 1299,
        description:
          'A graceful 925 sterling silver chain bracelet featuring butterfly-inspired detailing along its fine link design. The nature-inspired motif adds a playful yet refined touch, making it suitable for everyday wear or gifting.',
      },
      {
        name: 'Butterfly Stud Earrings',
        category: 'earrings',
        typeLabel: 'Stud Earrings',
        price: 999,
        description:
          'Simple 925 sterling silver butterfly stud earrings — a soft nature-inspired accent that pairs with the matching necklace and bracelet.',
      },
    ],
  },
  {
    set: {
      name: 'Pink Crystal Jewellery Set',
      description:
        'A coordinated 925 sterling silver jewellery set with soft pink crystal accents across necklace, bracelet and stud earrings. Simple, feminine pieces for everyday styling or gifting.',
      material: '925 Sterling Silver',
      design: 'Crystal',
      colour: 'Silver with Pink Crystal',
    },
    products: [
      {
        name: 'Strawberry Crystal Pendant Necklace',
        category: 'necklaces',
        typeLabel: 'Pendant Necklace & Rope Chain',
        price: 1299,
        colourLabel: 'Silver with Pink Crystal',
        colourSwatch: '#C5C5C5/#E8B4C4',
        description:
          'A pretty 925 sterling silver pendant necklace featuring a soft pink crystal accent suspended from a fine chain. Its simple design and gentle pop of colour make it an easy choice for everyday styling or gifting.',
      },
      {
        name: 'Pink Crystal Beaded Bracelet',
        category: 'bracelets',
        typeLabel: 'Beaded Crystal Bracelet',
        price: 1099,
        colourLabel: 'Silver with Pink Crystal',
        colourSwatch: '#C5C5C5/#E8B4C4',
        description:
          'A fine 925 sterling silver bracelet featuring a series of pink crystal beads arranged along the chain. The soft colour and understated design create a feminine look that works well for everyday wear.',
      },
      {
        name: 'Pink Crystal Stud Earrings',
        category: 'earrings',
        typeLabel: 'Stud Earrings',
        price: 899,
        colourLabel: 'Silver with Pink Crystal',
        colourSwatch: '#C5C5C5/#E8B4C4',
        description:
          'A pair of simple 925 sterling silver stud earrings featuring pink crystal accents. Their compact design and subtle colour make them versatile for everyday wear while adding a hint of sparkle to the look.',
      },
    ],
  },
  {
    set: {
      name: 'Feather Dreamcatcher Jewellery Set',
      description:
        'A coordinated set featuring a feather dreamcatcher bracelet, pendant necklace and drop earrings, all crafted in 925 sterling silver. The intricate dreamcatcher motif and delicate feather detailing create a graceful, bohemian-inspired look, with each piece designed to complement the others beautifully. A distinctive set for festive occasions, everyday styling or thoughtful gifting.',
      material: '925 Sterling Silver',
      design: 'Feather Dreamcatcher',
      colour: 'Silver',
    },
    products: [
      {
        name: 'Feather Dreamcatcher Bracelet',
        category: 'bracelets',
        typeLabel: 'Charm Bracelet',
        price: 1299,
        description:
          'A 925 sterling silver bracelet with a dreamcatcher charm and feather detailing — a light bohemian accent for everyday wear.',
      },
      {
        name: 'Feather Dreamcatcher Pendant Necklace',
        category: 'necklaces',
        typeLabel: 'Pendant Necklace',
        price: 1299,
        description:
          'A 925 sterling silver pendant necklace with an intricate dreamcatcher motif and delicate feather detailing.',
      },
      {
        name: 'Feather Dreamcatcher Drop Earrings',
        category: 'earrings',
        typeLabel: 'Drop Earrings',
        price: 1099,
        description:
          '925 sterling silver drop earrings featuring a dreamcatcher design with feather accents — soft movement for festive or everyday looks.',
      },
    ],
  },
  {
    set: {
      name: 'Honeybee Jewellery Set',
      description:
        'A charming 925 sterling silver jewellery set inspired by the honeybee, featuring coordinated pieces with a playful yet sophisticated design. The distinctive bee motif makes this set a memorable choice for gifting and adds personality to both everyday and occasion looks.',
      material: '925 Sterling Silver',
      design: 'Honeybee',
      colour: 'Silver',
    },
    products: [
      {
        name: 'Honeybee Stud Earrings',
        category: 'earrings',
        typeLabel: 'Stud Earrings',
        price: 1099,
        description:
          'Playful 925 sterling silver honeybee stud earrings with a distinctive bee motif — a light touch of character for everyday wear.',
      },
      {
        name: 'Honeybee Pendant Necklace',
        category: 'necklaces',
        typeLabel: 'Pendant Necklace',
        price: 1299,
        description:
          'A charming 925 sterling silver pendant necklace with a honeybee motif — coordinated to pair with the matching stud earrings.',
      },
    ],
  },
  {
    set: {
      name: 'Fresh Leaf Jewellery Set',
      description:
        'A nature-inspired 925 sterling silver jewellery set featuring fresh leaf motifs across coordinated pieces. The clean, graceful design brings a subtle touch of nature to your look, making it suitable for everyday styling, special occasions and thoughtful gifting.',
      material: '925 Sterling Silver',
      design: 'Fresh Leaf',
      colour: 'Silver',
    },
    products: [
      {
        name: 'Fresh Leaf Earrings',
        category: 'earrings',
        typeLabel: 'Leaf Earrings',
        price: 999,
        description:
          'Graceful 925 sterling silver earrings with a fresh leaf motif — a clean nature-inspired accent for everyday styling.',
      },
      {
        name: 'Fresh Leaf Ring',
        category: 'rings',
        typeLabel: 'Leaf Ring',
        price: 1099,
        description:
          'A 925 sterling silver ring with a fresh leaf motif — light botanical detailing for everyday or occasion wear.',
      },
      {
        name: 'Fresh Leaf Necklace',
        category: 'necklaces',
        typeLabel: 'Leaf Necklace',
        price: 1999,
        description:
          'A nature-inspired 925 sterling silver necklace with a fresh leaf pendant — coordinated with the matching earrings and ring.',
      },
    ],
  },
  {
    set: {
      name: 'Snowflake Jewellery Set',
      description:
        'A sophisticated 925 sterling silver jewellery set featuring intricate snowflake-inspired designs. The coordinated pieces bring a touch of winter-inspired elegance to festive and occasion looks, while the sparkling detailing adds a refined finish.',
      material: '925 Sterling Silver',
      design: 'Snowflakes',
      colour: 'Silver',
    },
    products: [
      {
        name: 'Snowflake Drop Earrings',
        category: 'earrings',
        typeLabel: 'Drop Earrings',
        price: 1099,
        description:
          'A striking pair of 925 sterling silver drop earrings featuring intricate snowflake-inspired detailing. The layered design adds dimension and sparkle, making them a beautiful choice for festive celebrations, evening looks and special occasions.',
      },
      {
        name: 'Snowflake Pendant Necklace',
        category: 'necklaces',
        typeLabel: 'Pendant Necklace',
        price: 1999,
        description:
          'A graceful 925 sterling silver pendant necklace featuring a detailed snowflake motif suspended from a fine chain. The statement pendant adds a festive touch while remaining elegant enough for versatile styling.',
      },
    ],
  },
];

loadEnvLocal();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const now = new Date().toISOString();
const report = [];

async function ensureProduct(product) {
  const familySlug = slugify(product.name);
  const colourLabel = product.colourLabel || 'Silver';
  const colourSwatch = product.colourSwatch || '#C5C5C5';

  const { data: existing } = await db
    .from('product_families')
    .select('id,slug,name,category,status')
    .eq('slug', familySlug)
    .maybeSingle();

  if (existing?.id) {
    const { data: variants } = await db
      .from('product_color_variants')
      .select('id,slug')
      .eq('family_id', existing.id)
      .order('sort_order', { ascending: true });
    const primary = variants?.[0] || null;
    if (primary?.id) {
      await db
        .from('product_color_variants')
        .update({
          stock: STOCK,
          out_of_stock: false,
          price: product.price,
          description: product.description,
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
      price: product.price,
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
    .select('id,slug,name,category')
    .single();
  if (fErr) throw fErr;

  const colourPart = slugify(colourLabel) || 'silver';
  const variantSlug = `${familySlug}-${colourPart}`;
  const { data: variant, error: vErr } = await db
    .from('product_color_variants')
    .insert({
      family_id: family.id,
      slug: variantSlug,
      color_label: colourLabel,
      color_swatch: colourSwatch,
      is_primary: true,
      price: product.price,
      description: product.description,
      story: '',
      care: '',
      features: [
        'Material: 925 Sterling Silver',
        `Design: ${product.typeLabel}`,
        `Type: ${product.typeLabel}`,
        `Colour: ${colourLabel}`,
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

async function ensureSet(group, members) {
  const setSlug = slugify(group.set.name);
  const colourVariants = [
    {
      id: `c-${Math.random().toString(36).slice(2, 10)}`,
      label: group.set.colour.includes('Pink') ? group.set.colour : 'Silver',
      swatch: group.set.colour.includes('Pink') ? '#C5C5C5/#E8B4C4' : '#C5C5C5',
      heroUrl: '',
      gallery: [],
      isPrimary: true,
    },
  ];

  const { data: existingSet } = await db
    .from('product_sets')
    .select('id,slug')
    .eq('slug', setSlug)
    .maybeSingle();

  let setId = existingSet?.id || null;
  let action = 'exists';

  const row = {
    slug: setSlug,
    name: group.set.name,
    description: group.set.description,
    material: group.set.material,
    design: group.set.design,
    type_label: 'Jewellery Set',
    colour: group.set.colour,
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
  };

  if (!setId) {
    const { data: created, error } = await db
      .from('product_sets')
      .insert({ ...row, set_code: null })
      .select('id,slug')
      .single();
    if (error) throw error;
    setId = created.id;
    action = 'created';
  } else {
    const { error } = await db.from('product_sets').update(row).eq('id', setId);
    if (error) throw error;
    action = 'updated';
  }

  await db.from('product_set_items').delete().eq('set_id', setId);
  const items = members
    .filter((m) => m.familyId)
    .map((m, i) => ({
      set_id: setId,
      family_id: m.familyId,
      variant_id: m.variantId,
      sort_order: i,
    }));
  if (items.length) {
    const { error } = await db.from('product_set_items').insert(items);
    if (error) throw error;
  }

  return { action, slug: setSlug, members: members.length };
}

for (const group of GROUPS) {
  const products = [];
  for (const product of group.products) {
    products.push(await ensureProduct(product));
  }
  const set = await ensureSet(group, products);
  report.push({ set, products });
}

console.log(JSON.stringify({ stock: STOCK, status: 'draft', groups: report }, null, 2));
