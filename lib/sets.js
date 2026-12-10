/**
 * Storefront jewellery sets (bundles of existing products).
 */
import { createAdminSupabase } from '@/lib/supabase/admin';
import { allowInsecureTlsIfConfigured } from '@/lib/supabase/tls';
import { normalizeShipping } from '@/lib/catalog/shipping';
import { resolveSetColourVariants } from '@/lib/set-colours';
import { setPriceForColour } from '@/lib/set-pricing';

function galleryUrls(gallery) {
  if (!Array.isArray(gallery)) return [];
  return gallery
    .map((g) => {
      if (typeof g === 'string') return g.trim();
      if (g && typeof g.url === 'string') return g.url.trim();
      return '';
    })
    .filter((url) => url && !/\.(mp4|webm|mov)(\?|$)/i.test(url));
}

function mapVariantOption(v) {
  const stock = Number(v.stock);
  const out =
    v.out_of_stock === true || (Number.isFinite(stock) && stock <= 0);
  const g = galleryUrls(v.gallery);
  const hero = String(v.hero_url || '').trim() || g[0] || '';
  return {
    id: v.id,
    slug: v.slug || '',
    colorLabel: v.color_label || '',
    swatch: v.color_swatch || '',
    price: Number(v.price) || 0,
    stock: Number.isFinite(stock) ? stock : 0,
    outOfStock: out,
    isPrimary: !!v.is_primary,
    image: hero,
    heroUrl: hero,
    gallery: g.length ? g : hero ? [hero] : [],
  };
}

function mapMember(row, colourOptionsByFamily = new Map()) {
  const family = row.product_families || {};
  const variant = row.product_color_variants || {};
  const stock = Number(variant.stock);
  const out =
    variant.out_of_stock === true || (Number.isFinite(stock) && stock <= 0);
  const g = galleryUrls(variant.gallery);
  const hero = String(variant.hero_url || '').trim() || g[0] || '';
  const familyId = row.family_id || family.id || null;
  const colourOptions = colourOptionsByFamily.get(familyId) || [];
  return {
    familyId,
    variantId: row.variant_id,
    slug: variant.slug || family.slug || '',
    name: family.name || '',
    category: family.category || '',
    colorLabel: variant.color_label || '',
    price: Number(variant.price) || 0,
    stock: Number.isFinite(stock) ? stock : 0,
    outOfStock: out,
    image: hero,
    gallery: g.length ? g : hero ? [hero] : [],
    colourOptions,
  };
}

function shapeSet(row, itemRows = [], colourOptionsByFamily = new Map()) {
  const members = (itemRows || [])
    .map((r) => mapMember(r, colourOptionsByFamily))
    .filter((m) => m.slug);
  const colourVariants = resolveSetColourVariants(row);
  const primaryColour =
    colourVariants.find((c) => c.isPrimary && c.heroUrl) ||
    colourVariants.find((c) => c.heroUrl) ||
    colourVariants[0] ||
    null;
  // Default display price: sum of primary/set colour matches
  const priced = setPriceForColour(
    { members, colourVariants, priceOverride: row.price_override },
    primaryColour?.label || '',
  );
  const sum = priced.membersSum;
  const override =
    row.price_override == null ? null : Math.max(0, Number(row.price_override) || 0);
  const price = priced.price;
  const outOfStock = members.length ? members.some((m) => m.outOfStock) : true;
  const g = galleryUrls(row.gallery);
  const primaryGallery = galleryUrls(primaryColour?.gallery);
  const hero =
    String(primaryColour?.heroUrl || '').trim() ||
    String(row.hero_url || '').trim() ||
    primaryGallery[0] ||
    g[0] ||
    '/images/product-placeholder.svg';
  const gallery =
    primaryGallery.length > 0
      ? primaryGallery
      : g.length
        ? g
        : [];
  const memberHover =
    members
      .map((m) => m.image)
      .find((url) => url && url !== hero) || null;
  return {
    id: row.id,
    setCode: row.set_code || '',
    slug: row.slug,
    name: row.name,
    description: row.description || '',
    material: row.material || '',
    design: row.design || '',
    typeLabel: row.type_label || '',
    colour: row.colour || '',
    colourVariants,
    setSku: row.set_sku || '',
    badge: row.badge || '',
    price,
    membersSum: sum,
    priceOverride: override,
    image: hero,
    hoverImage: gallery.find((u) => u && u !== hero) || memberHover,
    gallery,
    shipping: normalizeShipping(row.shipping),
    outOfStock,
    members,
    category: 'sets',
    kind: 'set',
    source: 'supabase',
  };
}

async function loadItems(db, setIds) {
  if (!setIds.length) return { itemsBySet: new Map(), colourOptionsByFamily: new Map() };
  const { data, error } = await db
    .from('product_set_items')
    .select(
      `*,
      product_families(id,slug,name,category),
      product_color_variants(id,slug,color_label,color_swatch,price,stock,out_of_stock,hero_url,gallery,is_primary)`,
    )
    .in('set_id', setIds)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  const itemsBySet = new Map();
  const familyIds = new Set();
  for (const row of data || []) {
    const list = itemsBySet.get(row.set_id) || [];
    list.push(row);
    itemsBySet.set(row.set_id, list);
    const fid = row.family_id || row.product_families?.id;
    if (fid) familyIds.add(fid);
  }

  const colourOptionsByFamily = new Map();
  if (familyIds.size) {
    const { data: variants, error: vErr } = await db
      .from('product_color_variants')
      .select(
        'id,family_id,slug,color_label,color_swatch,price,stock,out_of_stock,hero_url,gallery,is_primary,active',
      )
      .in('family_id', [...familyIds])
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (vErr) throw vErr;
    for (const v of variants || []) {
      const list = colourOptionsByFamily.get(v.family_id) || [];
      list.push(mapVariantOption(v));
      colourOptionsByFamily.set(v.family_id, list);
    }
  }

  return { itemsBySet, colourOptionsByFamily };
}

export async function listActiveSets() {
  allowInsecureTlsIfConfigured();
  try {
    const db = createAdminSupabase();
    const { data, error } = await db
      .from('product_sets')
      .select('*')
      .eq('status', 'active')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw error;
    const ids = (data || []).map((r) => r.id);
    const { itemsBySet, colourOptionsByFamily } = await loadItems(db, ids);
    return (data || []).map((row) =>
      shapeSet(row, itemsBySet.get(row.id) || [], colourOptionsByFamily),
    );
  } catch (err) {
    console.error('[sets] listActiveSets', err.message || err);
    return [];
  }
}

export async function getSetBySlug(slug) {
  allowInsecureTlsIfConfigured();
  const db = createAdminSupabase();
  const { data: row, error } = await db
    .from('product_sets')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;
  const { itemsBySet, colourOptionsByFamily } = await loadItems(db, [row.id]);
  return shapeSet(row, itemsBySet.get(row.id) || [], colourOptionsByFamily);
}

function slugifyLabel(input = '') {
  return String(input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Card shape compatible with ProductCard-ish listing + shop filters */
export function setToListingCard(set) {
  const colours = Array.isArray(set.colourVariants) ? set.colourVariants : [];
  const primary =
    colours.find((c) => c.isPrimary) || colours[0] || null;
  const colorLabel =
    primary?.label ||
    String(set.colour || '')
      .split(/\s*\/\s*|\s+&\s+/)
      .map((s) => s.trim())
      .filter(Boolean)[0] ||
    'Silver';
  const material = String(set.material || '').trim();
  const design = String(set.design || '').trim();
  const collection = String(set.collection || set.collection_slug || '').trim();
  const collectionName = String(set.collectionName || set.collection_name || '').trim();

  return {
    slug: set.slug,
    name: set.name,
    category: 'sets',
    collection,
    collectionName,
    price: set.price,
    image: set.image,
    hoverImage: set.hoverImage,
    gallery: set.gallery,
    colour: set.colour || colorLabel,
    colourVariants: colours,
    colorLabel,
    colorSwatch: primary?.swatch || '#C5C5C5',
    // Do not surface admin "Set" badges on shop cards
    badge: '',
    outOfStock: set.outOfStock,
    kind: 'set',
    href: `/sets/${set.slug}`,
    members: set.members || [],
    material,
    metal: material ? [material] : [],
    design,
    sizes: ['One size'],
    description: set.description,
    source: 'set',
  };
}
