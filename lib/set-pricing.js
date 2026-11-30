/**
 * Resolve set member pieces + price for a selected set colour.
 * Set price = sum of the matching colour variant prices for each piece.
 */

export function normalizeColourKey(label = '') {
  return String(label || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Pick the product colour option that best matches a set colour label. */
export function matchColourOption(options = [], colourLabel = '') {
  const list = Array.isArray(options) ? options.filter(Boolean) : [];
  if (!list.length) return null;

  const key = normalizeColourKey(colourLabel);
  if (!key) {
    return list.find((o) => o.isPrimary) || list[0];
  }

  const exact = list.find((o) => normalizeColourKey(o.colorLabel || o.label) === key);
  if (exact) return exact;

  // "Gold" ↔ "18K Gold Plated", "Silver with Pearl" ↔ "Silver"
  const partial = list.find((o) => {
    const ok = normalizeColourKey(o.colorLabel || o.label);
    if (!ok) return false;
    return ok.includes(key) || key.includes(ok);
  });
  if (partial) return partial;

  // Metal heuristic: gold/silver tokens
  const wantGold = /\bgold\b/.test(key);
  const wantSilver = /\bsilver\b|sterling|925/.test(key);
  if (wantGold || wantSilver) {
    const metal = list.find((o) => {
      const ok = normalizeColourKey(o.colorLabel || o.label);
      if (wantGold && /\bgold\b/.test(ok)) return true;
      if (wantSilver && /\bsilver\b|sterling|925/.test(ok)) return true;
      return false;
    });
    if (metal) return metal;
  }

  return null;
}

/**
 * For each set member, swap to the colour-matched sellable variant when possible.
 * Falls back to the linked member if no sibling colour matches.
 */
export function resolveSetMembersForColour(members = [], colourLabel = '') {
  return (members || []).map((m) => {
    const options = Array.isArray(m.colourOptions) ? m.colourOptions : [];
    const matched = matchColourOption(options, colourLabel);
    if (!matched) {
      return {
        ...m,
        matchedColour: false,
      };
    }
    return {
      ...m,
      slug: matched.slug || m.slug,
      variantId: matched.id || matched.variantId || m.variantId,
      colorLabel: matched.colorLabel || matched.label || m.colorLabel,
      price: Number(matched.price) || 0,
      stock: Number.isFinite(Number(matched.stock)) ? Number(matched.stock) : m.stock,
      outOfStock: !!matched.outOfStock,
      image: matched.image || matched.heroUrl || m.image,
      gallery:
        Array.isArray(matched.gallery) && matched.gallery.length
          ? matched.gallery
          : m.gallery,
      matchedColour: true,
    };
  });
}

/** Sum of resolved member prices (colour-aware set total). */
export function sumMembersPrice(members = []) {
  return (members || []).reduce((sum, m) => sum + (Number(m.price) || 0), 0);
}

/**
 * Display price for a set given the active colour.
 * When the set has colour options, always use the member colour total.
 * Otherwise keep optional price_override, then member sum.
 */
export function setPriceForColour(set, colourLabel = '') {
  const members = resolveSetMembersForColour(set?.members || [], colourLabel);
  const sum = sumMembersPrice(members);
  const hasColours = (set?.colourVariants || []).length > 0;
  if (hasColours) {
    return { price: sum, membersSum: sum, members };
  }
  const override =
    set?.priceOverride == null ? null : Math.max(0, Number(set.priceOverride) || 0);
  return {
    price: override != null ? override : sum,
    membersSum: sum,
    members,
  };
}
