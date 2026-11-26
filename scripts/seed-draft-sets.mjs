/**
 * Seed draft jewellery sets from curated copy.
 * One set per design — colour variants go in `colour` (not separate set rows).
 * Members linked when catalog products match; stock set to 2 on those variants.
 *
 * Usage: node scripts/seed-draft-sets.mjs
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

/** @type {Array<{
 *   name: string,
 *   description: string,
 *   material: string,
 *   design: string,
 *   colour: string,
 *   typeLabel?: string,
 *   badge?: string,
 *   memberSlugs: string[],
 * }>} */
const SETS = [
  {
    name: 'Natural Pearl Leaf Jewellery Set',
    description:
      'A graceful set featuring matching natural pearl leaf earrings and a coordinating leaf ring. Crafted in 925 sterling silver with natural pearl accents and refined detailing, the organic leaf forms create an elegant, nature-inspired look for everyday styling, special occasions or gifting.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nStone: Natural Pearl\nDesign: Leaf & Pearl\nSet Includes: Earrings & Ring',
    material: '925 Sterling Silver',
    design: 'Leaf & Pearl',
    colour: 'Gold / Silver',
    memberSlugs: ['natural-pearl-leaf-earrings-3', 'natural-pearl-leaf-ring-21'],
  },
  {
    name: 'Nandina Flower Set',
    description:
      'A graceful two-piece set featuring matching Nandina flower-inspired earrings and a pendant. Crafted in 925 sterling silver with 18K gold-plated detailing, the delicate floral forms combine silver and gold-toned accents for an elegant, nature-inspired look. A versatile set for everyday styling, special occasions or thoughtful gifting.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nDesign: Nandina Flower\nSet Includes: Stud Earrings & Pendant\nChain: Not Included',
    material: '925 Sterling Silver',
    design: 'Nandina Flower',
    colour: 'Gold / Silver',
    // Catalog currently only has the brooch — add earrings/pendant later in admin.
    memberSlugs: [],
  },
  {
    name: 'Monstera Leaf Jewellery Set',
    description:
      'A coordinated set featuring matching Monstera leaf dangle earrings and a sculptural Monstera leaf pendant. Crafted in 925 sterling silver with 18K gold-plated detailing, the flowing leaf forms create a refined, organic look inspired by nature.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nDesign: Monstera Leaf\nSet Includes: Dangle Earrings & Pendant Necklace',
    material: '925 Sterling Silver',
    design: 'Monstera Leaf',
    colour: 'Gold / Silver',
    memberSlugs: ['monstera-leaf-pendant-p18'],
  },
  {
    name: 'Pencil Shavings Jewellery Set',
    description:
      'A distinctive three-piece set featuring matching pencil shavings-inspired earrings, pendant necklace and ring. The sculptural, curled forms and layered textures create an artistic, contemporary look, making the set a statement choice for everyday or occasion styling.\n\nDesign: Pencil Shavings\nSet Includes: Earrings, Pendant Necklace & Ring\nRing Size: 7.5\nMaterial: 925 Sterling Silver',
    material: '925 Sterling Silver',
    design: 'Pencil Shavings',
    colour: 'Silver / 18K Gold Plated',
    memberSlugs: [
      'pencil-shavings-jewellery-set-63',
      'pencil-shavings-pendant-necklace-p16',
      'pencil-shavings-ring-19',
    ],
  },
  {
    name: 'Olive Branch Jewellery Set',
    description:
      'A coordinated set featuring matching olive branch earrings and a pendant necklace. Crafted in 925 sterling silver with 18K gold-plated detailing, the slender silver leaves and textured golden olive accents create a refined, organic look inspired by nature.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated Detailing\nDesign: Olive Branch\nAccent: Golden Olive Details\nSet Includes: Earrings & Pendant Necklace',
    material: '925 Sterling Silver',
    design: 'Olive Branch',
    colour: 'Silver',
    memberSlugs: ['olive-leaves-earrings-60', 'olive-branch-pendant-necklace-p15'],
  },
  {
    name: 'Bamboo Charm Jewellery Set',
    description:
      'A coordinated set featuring matching bamboo-inspired stud earrings and necklace. Crafted in 925 sterling silver, the clean botanical detailing brings together a natural, contemporary aesthetic that works beautifully for everyday wear or thoughtful gifting.\n\nMaterial: 925 Sterling Silver\nDesign: Bamboo\nSet Includes: Stud Earrings & Necklace',
    material: '925 Sterling Silver',
    design: 'Bamboo',
    colour: 'Silver',
    memberSlugs: ['bamboo-stud-earrings-61', 'bamboo-charm-necklace-14'],
  },
  {
    name: 'Pomegranate Leaf Jewellery Set',
    description:
      'A coordinated set featuring matching pomegranate leaf earrings, pendant and adjustable ring. Crafted in 925 sterling silver with sculpted leaf and branch detailing and contrasting gold-toned accents, the set brings together an artistic, nature-inspired aesthetic.\n\nMaterial: 925 Sterling Silver\nDesign: Pomegranate, Leaf & Branch\nSet Includes: Earrings, Pendant & Adjustable Ring\nFinish: Silver with Gold-Toned Accent\nChain: Not Included',
    material: '925 Sterling Silver',
    design: 'Pomegranate, Leaf & Branch',
    colour: 'Silver with Gold-Toned Accent',
    memberSlugs: ['pomegranate-leaf-ring-18'],
  },
  {
    name: 'Lily of the Valley Crystal Jewellery Set',
    description:
      'A delicate set featuring matching Lily of the Valley crystal earrings and ring. Crafted in 925 sterling silver with natural crystal detailing and golden accents, the floral designs bring together graceful botanical forms and subtle sparkle for an elegant, refined look.\n\nMaterial: 925 Sterling Silver\nStone: Natural Crystal\nDesign: Lily of the Valley Flower\nSet Includes: Earrings & Ring',
    material: '925 Sterling Silver',
    design: 'Lily of the Valley Flower',
    colour: 'Gold',
    memberSlugs: [
      'lily-of-the-valley-crystal-flower-earrings-53',
      'lily-of-the-valley-crystal-ring-23',
    ],
  },
  {
    name: 'Little Bees Honeycomb Jewellery Set',
    description:
      'A playful set featuring matching honeycomb-inspired drop earrings and a heart-shaped honeycomb bee pendant. Crafted in 925 sterling silver, the geometric honeycomb forms and delicate bee motifs bring together a distinctive nature-inspired design with a charming, elegant touch.\n\nMaterial: 925 Sterling Silver\nDesign: Bees & Honeycomb\nSet Includes: Drop Earrings & Pendant Necklace',
    material: '925 Sterling Silver',
    design: 'Bees & Honeycomb',
    colour: 'Silver & Gold',
    memberSlugs: [
      'little-bees-honeycomb-drop-earrings-43',
      'heart-honeycomb-bee-pendant-p19',
    ],
  },
  {
    name: 'Peony Flower Jewellery Set',
    description:
      'A graceful set featuring matching peony flower earrings and a statement gemstone pendant. Crafted in 925 sterling silver with 18K gold-plated detailing, the layered floral designs are accented with soft gemstone details for an elegant and distinctive look.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nDesign: Peony Flower\nStone: Natural Gemstone\nSet Includes: Earrings & Pendant',
    material: '925 Sterling Silver',
    design: 'Peony Flower',
    colour: 'Silver with Green Pearl / Silver with Pink Pearl',
    memberSlugs: ['peony-flower-earrings-41', 'peony-flower-gemstone-pendant-p13'],
  },
  {
    name: 'Flower In The Rain Jewellery Set',
    description:
      'A coordinated set featuring the Flower in the Rain necklace and bracelet, paired with matching crystal flower stud earrings. The floral details and silver-toned finishes create a delicate, nature-inspired look that works beautifully for everyday wear, celebrations and gifting.\n\nDesign: Flower in the Rain\nSet Includes: Necklace, Bracelet & Stud Earrings\nStone: Crystal',
    material: '925 Sterling Silver',
    design: 'Flower in the Rain',
    colour: 'White / Pink',
    memberSlugs: [
      'flower-in-the-rain-crystal-necklace-13',
      'flower-in-the-rain-crystal-drop-earrings-40',
      'crystal-flower-stud-earrings-39',
    ],
  },
  {
    name: 'Blooming Anemone Flower Jewellery Set',
    description:
      'A graceful set featuring matching blooming anemone flower drop earrings and a pendant necklace. Crafted in 925 sterling silver with an 18K gold-plated finish option, the layered floral designs are accented with colourful gemstones for an elegant botanical look.\n\nMaterial: 925 Sterling Silver\nDesign: Blooming Anemone Flower\nStones: Garnet, Topaz, Amethyst & Peridot\nSet Includes: Drop Earrings & Pendant Necklace',
    material: '925 Sterling Silver',
    design: 'Blooming Anemone Flower',
    colour: 'Gold / Silver',
    memberSlugs: [
      'blooming-anemone-flower-gemstone-earrings-38',
      'blooming-anemone-flower-pendant-p12',
    ],
  },
  {
    name: 'Freshwater Pearl Butterfly Jewellery Set',
    description:
      'A graceful set featuring matching freshwater pearl butterfly stud earrings and a coordinating butterfly ring. Crafted in 925 sterling silver with nano ceramic detailing, the set combines lustrous pearls with delicate butterfly forms for an elegant, nature-inspired look.\n\nMaterial: 925 Sterling Silver\nFinish: Nano Ceramic\nStone: Freshwater Pearl\nDesign: Butterfly & Pearl\nSet Includes: Stud Earrings & Ring',
    material: '925 Sterling Silver',
    design: 'Butterfly & Pearl',
    colour: 'White with Gold',
    memberSlugs: ['freshwater-pearl-butterfly-stud-earrings-35'],
  },
  {
    name: 'Aquamarine Jewellery Set',
    description:
      'A charming set featuring aquamarine butterfly and dragonfly stud earrings paired with a coordinating aquamarine ring. Crafted in 925 sterling silver with 18K gold detailing and natural aquamarine stones, the soft blue accents bring a delicate, nature-inspired touch to the set.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold\nStone: Natural Aquamarine\nDesign: Butterfly & Dragonfly\nSet Includes: Stud Earrings & Ring',
    material: '925 Sterling Silver',
    design: 'Butterfly & Dragonfly',
    colour: 'Blue',
    memberSlugs: [
      'aquamarine-butterfly-dragonfly-stud-earrings-34',
      'aquamarine-butterfly-ring-14',
    ],
  },
  {
    name: 'Plum & Snowflake Jewellery Set',
    description:
      'A delicate set featuring matching plum and snowflake-inspired pearl earrings and a floral pendant necklace. Crafted in 925 sterling silver with gold-plated detailing and natural pearl accents, the layered designs bring together botanical and winter-inspired elements for an elegant, distinctive look.\n\nMaterial: 925 Sterling Silver\nFinish: Gold Plated\nDetail: Natural Pearl\nDesign: Plum Flower & Snowflake\nSet Includes: Earrings & Pendant Necklace',
    material: '925 Sterling Silver',
    design: 'Plum Flower & Snowflake',
    colour: 'Gold',
    memberSlugs: [
      'plum-snowflake-pearl-earrings-33',
      'plum-snowflake-floral-pendant-necklace-p11',
    ],
  },
  {
    name: 'Feather Jewellery Set',
    description:
      'A coordinated set featuring matching feather-inspired long drop earrings and a pendant necklace. Crafted in 925 sterling silver with an 18K gold-plated finish, the elongated feather designs bring together delicate detailing and graceful movement for an elegant, lightweight look.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nDesign: Feather\nSet Includes: Long Drop Earrings & Pendant Necklace',
    material: '925 Sterling Silver',
    design: 'Feather',
    colour: 'Gold / Silver',
    memberSlugs: ['long-feather-earrings-32', 'long-feather-pendant-necklace-p10'],
  },
  {
    name: 'Baroque Pearl Flower Jewellery Set',
    description:
      'A graceful set featuring matching baroque pearl flower stud earrings and a coordinating floral pendant. Crafted in 925 sterling silver with an 18K gold-plated finish option, the naturally shaped pearls and delicate floral forms create a refined, organic look.\n\nMaterial: 925 Sterling Silver\nStone: Baroque Pearl\nDesign: Flower & Pearl\nSet Includes: Stud Earrings & Pendant\nChain: Not Included',
    material: '925 Sterling Silver',
    design: 'Flower & Pearl',
    colour: 'Gold / Silver',
    memberSlugs: ['baroque-pearl-flower-stud-earrings-29'],
  },
  {
    name: 'Lotus Flower Gemstone Jewellery Set',
    description:
      'A coordinated four-piece set featuring matching lotus-inspired earrings, pendant, bracelet and ring, each accented with smooth natural stones and delicate floral detailing. Crafted in 925 sterling silver, the set brings together soft gemstone tones and botanical forms for an elegant, harmonious look.\n\nMaterial: 925 Sterling Silver\nStone: Agate / Quartz\nDesign: Lotus Flower\nSet Includes: Earrings, Pendant, Bracelet & Ring\nChain: Not Included\nRing: Adjustable',
    material: '925 Sterling Silver',
    design: 'Lotus Flower',
    colour: 'Green (Agate) / Pink (Quartz)',
    memberSlugs: [
      'lotus-whispers-drop-earrings-23',
      'lotus-flower-gemstone-pendant-p08',
      'lotus-whisper-bracelet-25',
      'lotus-natural-stone-ring-11',
    ],
  },
  {
    name: 'Calla Lily Jewellery Set',
    description:
      'A coordinated three-piece set featuring Calla Lily-inspired earrings, pendant and adjustable ring. Crafted in 925 sterling silver with 18K gold-plated detailing, the sculptural floral designs bring together elegant silver and gold-toned accents for a refined, nature-inspired look.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nDesign: Calla Lily\nSet Includes: Earrings, Pendant & Ring\nChain: Not Included\nRing: Adjustable',
    material: '925 Sterling Silver',
    design: 'Calla Lily',
    colour: 'Silver',
    memberSlugs: ['calla-lily-pendant-p07', 'calla-lily-flower-ring-10'],
  },
  {
    name: 'Phalaenopsis Flower Jewellery Set',
    description:
      'A delicate set featuring matching Phalaenopsis flower hoop earrings and a floral pendant. Crafted in 925 sterling silver with subtle gold-toned detailing, the layered orchid-inspired designs bring an elegant botanical touch to any look.\n\nMaterial: 925 Sterling Silver\nDesign: Phalaenopsis Flower\nSet Includes: Hoop Earrings & Pendant\nChain: Not Included',
    material: '925 Sterling Silver',
    design: 'Phalaenopsis Flower',
    colour: 'Silver',
    memberSlugs: [
      'phalaenopsis-flower-hoop-earrings-15',
      'phalaenopsis-orchid-pendant-p05',
    ],
  },
  {
    name: 'Forget-Me-Not Pearl Jewellery Set',
    description:
      'A graceful set featuring matching forget-me-not flower dangle earrings and a delicate floral pendant. Crafted in 925 sterling silver with gold-plated detailing and pearl accents, the layered blooms create an elegant botanical look with a soft, timeless character.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nDesign: Forget-Me-Not Flower & Pearl\nSet Includes: Dangle Earrings & Pendant\nChain: Not Included',
    material: '925 Sterling Silver',
    design: 'Forget-Me-Not Flower & Pearl',
    colour: 'Silver',
    memberSlugs: [
      'forget-me-not-pearl-dangle-earrings-10',
      'forget-me-not-flower-pendant-necklace-p06',
    ],
  },
  {
    name: 'Forget-Me-Not Flower Jewellery Set',
    description:
      'A delicate two-piece set featuring matching forget-me-not flower stud earrings and a pendant. Crafted in 925 sterling silver with an 18K gold-plated finish, the softly textured floral designs are accented with subtle golden detailing for an elegant, nature-inspired look. Perfect for everyday styling, special occasions or thoughtful gifting.\n\nMaterial: 925 Sterling Silver\nFinish: 18K Gold Plated\nDesign: Forget-Me-Not Flower\nSet Includes: Stud Earrings & Pendant\nChain: Not Included',
    material: '925 Sterling Silver',
    design: 'Forget-Me-Not Flower',
    colour: 'Gold / Silver',
    memberSlugs: [
      'forget-me-not-flower-stud-earrings-8',
      'forget-me-not-flower-pendant-p02',
    ],
  },
  {
    name: 'Hollow Butterfly Jewellery Set',
    description:
      'A coordinated set featuring matching butterfly stud earrings and a delicate butterfly necklace. Crafted in 925 sterling silver with a gold finish option, the intricate butterfly designs create a graceful, nature-inspired look that works beautifully for everyday wear, occasions or gifting.\n\nMaterial: 925 Sterling Silver\nDesign: Butterfly\nSet Includes: Stud Earrings & Necklace',
    material: '925 Sterling Silver',
    design: 'Butterfly',
    colour: 'Gold / Silver',
    memberSlugs: ['butterfly-stud-earrings-4', 'butterfly-openwork-necklace-15'],
  },
  {
    name: 'Lotus Flower Jewellery Set',
    description:
      'A graceful set featuring matching lotus flower stud earrings and a delicate lotus flower necklace. Crafted in 925 sterling silver, the floral designs bring together layered detailing and an elegant botanical character, making the set versatile for everyday styling and festive occasions.\n\nMaterial: 925 Sterling Silver\nDesign: Lotus Flower\nSet Includes: Stud Earrings & Chain Necklace\nNecklace Length: 18 inches',
    material: '925 Sterling Silver',
    design: 'Lotus Flower',
    colour: 'Gold',
    memberSlugs: [
      'chic-lotus-flower-stud-earrings-ear-010',
      '925-sterling-silver-lotus-flower-necklace-3',
    ],
  },
  {
    name: 'Flower Jewellery Set',
    description:
      'A graceful 925 sterling silver jewellery set featuring matching floral-inspired drop earrings and a delicate pendant necklace. The elongated floral designs create an elegant, coordinated look, making this set a thoughtful choice for festive occasions, celebrations and special gifting.\n\nColour: Silver\nMaterial: 925 Sterling Silver\nSet Includes: Drop Earrings & Pendant Necklace\nDesign: Floral',
    material: '925 Sterling Silver',
    design: 'Floral',
    colour: 'Silver',
    memberSlugs: [
      '925-silver-flower-drop-earrings-ear-003',
      '925-sterling-silver-flower-pendant-necklace-7',
    ],
  },
  {
    name: 'Green Leaves Jewellery Set',
    description:
      'A nature-inspired 925 sterling silver jewellery set featuring elegant green leaf motifs across coordinated pieces. The combination of polished silver and green accents creates a fresh, graceful look, making the set a lovely choice for everyday styling, festive occasions and gifting.\n\nColour: Silver with Green Leaf Details\nMaterial: 925 Sterling Silver\nType: Jewellery Set\nDesign: Green Leaves',
    material: '925 Sterling Silver',
    design: 'Green Leaves',
    colour: 'Silver with Green Leaf Details',
    memberSlugs: ['curved-branches-leaves-stud-earrings-30', 'leaf-open-bracelet-14'],
  },
];

loadEnvLocal();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const db = createClient(url, key);
const STOCK = 2;

async function main() {
  const { data: families, error: fErr } = await db
    .from('product_families')
    .select('id,slug,name,category')
    .neq('category', 'sets');
  if (fErr) throw fErr;

  const familyBySlug = new Map((families || []).map((f) => [f.slug, f]));

  const { data: variants, error: vErr } = await db
    .from('product_color_variants')
    .select('id,family_id,slug,color_label,price,stock,out_of_stock,is_primary,active')
    .eq('active', true)
    .order('sort_order', { ascending: true });
  if (vErr) throw vErr;

  const variantsByFamily = new Map();
  for (const v of variants || []) {
    const list = variantsByFamily.get(v.family_id) || [];
    list.push(v);
    variantsByFamily.set(v.family_id, list);
  }

  const { data: existingSets, error: sErr } = await db
    .from('product_sets')
    .select('id,slug,name');
  if (sErr) throw sErr;
  const existingBySlug = new Map((existingSets || []).map((s) => [s.slug, s]));
  const existingByName = new Map(
    (existingSets || []).map((s) => [s.name.trim().toLowerCase(), s]),
  );

  const summary = [];
  const variantIdsToStock = new Set();

  for (const spec of SETS) {
    const baseSlug = slugify(spec.name);
    let slug = baseSlug;
    let n = 2;
    while (existingBySlug.has(slug) && !existingByName.has(spec.name.toLowerCase())) {
      slug = `${baseSlug}-${n}`;
      n += 1;
    }

    const prior = existingByName.get(spec.name.toLowerCase());
    if (prior) {
      summary.push({
        name: spec.name,
        action: 'skip-exists',
        slug: prior.slug,
        members: null,
        missing: null,
      });
      continue;
    }

    const items = [];
    const missing = [];
    const seenFamilies = new Set();
    for (const memberSlug of spec.memberSlugs) {
      const fam = familyBySlug.get(memberSlug);
      if (!fam) {
        missing.push(memberSlug);
        continue;
      }
      if (seenFamilies.has(fam.id)) continue;
      seenFamilies.add(fam.id);
      const vs = variantsByFamily.get(fam.id) || [];
      const primary = vs.find((v) => v.is_primary) || vs[0] || null;
      items.push({
        family_id: fam.id,
        variant_id: primary?.id || null,
        sort_order: items.length,
        _name: fam.name,
      });
      if (primary?.id) variantIdsToStock.add(primary.id);
    }

    const row = {
      set_code: null,
      slug,
      name: spec.name,
      description: spec.description,
      material: spec.material,
      design: spec.design,
      type_label: spec.typeLabel || 'Jewellery Set',
      colour: spec.colour,
      set_sku: '',
      price_override: null,
      hero_url: '',
      gallery: [],
      shipping: {},
      badge: spec.badge || 'Set',
      status: 'draft',
      active: false,
      sort_order: 0,
      updated_at: new Date().toISOString(),
    };

    const { data: created, error: cErr } = await db
      .from('product_sets')
      .insert(row)
      .select('id,slug,name')
      .single();
    if (cErr) throw cErr;

    existingBySlug.set(created.slug, created);
    existingByName.set(created.name.toLowerCase(), created);

    if (items.length) {
      const { error: iErr } = await db.from('product_set_items').insert(
        items.map(({ family_id, variant_id, sort_order }) => ({
          set_id: created.id,
          family_id,
          variant_id,
          sort_order,
        })),
      );
      if (iErr) throw iErr;
    }

    summary.push({
      name: created.name,
      action: 'created',
      slug: created.slug,
      members: items.map((i) => i._name),
      missing: missing.length ? missing : [],
      colours: spec.colour,
    });
  }

  if (variantIdsToStock.size) {
    const now = new Date().toISOString();
    const ids = [...variantIdsToStock];
    const { error: stockErr } = await db
      .from('product_color_variants')
      .update({ stock: STOCK, out_of_stock: false, updated_at: now })
      .in('id', ids);
    if (stockErr) throw stockErr;
  }

  console.log(JSON.stringify({ created: summary.filter((s) => s.action === 'created').length, skipped: summary.filter((s) => s.action !== 'created').length, stockVariants: variantIdsToStock.size, stock: STOCK, summary }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
