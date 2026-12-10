'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { shopHero as defaultShopHero } from '@/lib/shop-meta';
import {
  ACCESSORY_META,
  productMatchesShopCategory,
  withAccessoriesShopCategories,
} from '@/lib/accessories';
import ProductCard from '@/components/ProductCard';
import SetCard from '@/components/SetCard';
import { ProductGridSkeleton } from '@/components/ProductCardSkeleton';
import CategoryHeroSlider from '@/components/CategoryHeroSlider';
import ResponsiveBannerImage from '@/components/ResponsiveBannerImage';
import ShopFilters, {
  colorKey,
  colorKeysForItem,
  emptyFilterState,
  filtersEqual,
  normalizeMaterialTags,
} from '@/components/ShopFilters';

function buildShopHref({ category = 'all', collection = 'all', q = '' } = {}) {
  const next = new URLSearchParams();
  if (collection !== 'all') next.set('collection', collection);
  if (category !== 'all') next.set('category', category);
  if (q.trim()) next.set('q', q.trim());
  const query = next.toString();
  return query ? `/shop?${query}` : '/shop';
}

function IconSearch({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M16.2 16.2L20 20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function IconFilters({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M4 7h16M7 12h10M10 17h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default function ShopExperience({
  initialProducts = [],
  initialAllProducts = [],
  initialCollections = [],
  initialCategories = [],
  initialColorFamilies = [],
  initialSets = [],
  shopHeroData = defaultShopHero,
  catalogSource = 'dummy',
} = {}) {
  const params = useSearchParams();
  const router = useRouter();
  const [category, setCategory] = useState(params.get('category') || 'all');
  const [sort, setSort] = useState('featured');
  const [query, setQuery] = useState(params.get('q') || '');
  const [products, setProducts] = useState(initialProducts);
  const [allProducts, setAllProducts] = useState(
    initialAllProducts.length ? initialAllProducts : initialProducts,
  );
  const [collections, setCollections] = useState(initialCollections);
  const [categories, setCategories] = useState(initialCategories);
  const [colorFamilies, setColorFamilies] = useState(initialColorFamilies);
  const [sets, setSets] = useState(initialSets);
  const [source, setSource] = useState(catalogSource);
  const [catalogLoading, setCatalogLoading] = useState(!initialProducts?.length);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [draft, setDraft] = useState(() => emptyFilterState());
  const [applied, setApplied] = useState(() => emptyFilterState());

  useEffect(() => {
    setCategory(params.get('category') || 'all');
    setQuery(params.get('q') || '');
  }, [params]);

  useEffect(() => {
    setProducts(initialProducts);
    setAllProducts(initialAllProducts.length ? initialAllProducts : initialProducts);
    setSets(initialSets || []);
    setCollections(initialCollections);
    setCategories(initialCategories);
    setColorFamilies(initialColorFamilies);
    setSource(catalogSource);
    if (initialProducts?.length) setCatalogLoading(false);
  }, [
    initialProducts,
    initialAllProducts,
    initialCollections,
    initialCategories,
    initialColorFamilies,
    initialSets,
    catalogSource,
  ]);

  useEffect(() => {
    let cancelled = false;
    if (!initialProducts?.length) setCatalogLoading(true);
    fetch('/api/catalog')
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.products?.length) {
          setProducts(d.products);
          setAllProducts(d.allProducts?.length ? d.allProducts : d.products);
          if (d.collections?.length) setCollections(d.collections);
          if (d.categories?.length) setCategories(d.categories);
          if (d.colorFamilies) setColorFamilies(d.colorFamilies);
          setSource(d.source || 'supabase');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialProducts?.length]);

  const shopHero = shopHeroData || defaultShopHero;
  const shopCategories = useMemo(
    () => withAccessoriesShopCategories(categories),
    [categories],
  );
  const activeCategory =
    category === 'accessories'
      ? shopCategories.find((item) => item.slug === 'accessories') || ACCESSORY_META
      : shopCategories.find((item) => item.slug === category) ??
        categories.find((item) => item.slug === category) ??
        null;
  const heroSlides = useMemo(() => {
    if (activeCategory?.banners?.length) return activeCategory.banners;
    if (activeCategory?.banner) {
      return [{ src: activeCategory.banner, alt: activeCategory.name }];
    }
    if (shopHero.banners?.length) return shopHero.banners;
    return [{ src: shopHero.banner, alt: shopHero.name }];
  }, [activeCategory, shopHero]);

  const hero = activeCategory
    ? {
        name: activeCategory.name,
        line: activeCategory.line,
        banner: activeCategory.banner,
      }
    : shopHero;

  /** Products in the active category (basis for filter options). Sets use dedicated cards. */
  const categoryProducts = useMemo(() => {
    if (category === 'sets') return sets;
    if (category === 'all') return products;
    return products.filter((p) => productMatchesShopCategory(p.category, category));
  }, [products, category, sets]);

  const priceBounds = useMemo(() => {
    const prices = categoryProducts.map((p) => Number(p.price) || 0).filter((n) => n > 0);
    if (!prices.length) return { min: 0, max: 10000 };
    const min = Math.floor(Math.min(...prices) / 50) * 50;
    const max = Math.ceil(Math.max(...prices) / 50) * 50;
    return { min, max: Math.max(max, min + 50) };
  }, [categoryProducts]);

  const filterOptions = useMemo(() => {
    const collectionCounts = new Map();
    const collectionNames = new Map();
    const materialCounts = new Map();
    const colorCounts = new Map();
    const colorSwatches = new Map();

    for (const p of categoryProducts) {
      if (p.collection) {
        collectionCounts.set(p.collection, (collectionCounts.get(p.collection) || 0) + 1);
        if (p.collectionName && !collectionNames.has(p.collection)) {
          collectionNames.set(p.collection, p.collectionName);
        }
      }
      const mats = [
        ...normalizeMaterialTags(p.metal?.[0] || p.material || ''),
        ...(Array.isArray(p.metal)
          ? p.metal.flatMap((m) => normalizeMaterialTags(m))
          : []),
      ];
      for (const tag of [...new Set(mats)]) {
        materialCounts.set(tag, (materialCounts.get(tag) || 0) + 1);
      }

      // Sets: count every colour variant; products: primary colour key
      const colourEntries = [];
      if (Array.isArray(p.colourVariants) && p.colourVariants.length) {
        for (const c of p.colourVariants) {
          const label = String(c?.label || c?.colorLabel || '').trim();
          if (!label) continue;
          colourEntries.push({
            key: label,
            swatch: c.swatch || c.colorSwatch || p.colorSwatch || '#C5C5C5',
          });
        }
      } else {
        colourEntries.push({
          key: colorKey(p),
          swatch: p.colorSwatch || '#C5C5C5',
        });
      }
      for (const { key, swatch } of colourEntries) {
        colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
        if (swatch && !colorSwatches.has(key)) colorSwatches.set(key, swatch);
      }
    }

    const collectionMeta = new Map(collections.map((c) => [c.slug, c]));
    const collectionOptions = [...collectionCounts.entries()]
      .map(([slug, count]) => ({
        slug,
        name:
          collectionMeta.get(slug)?.name ||
          collectionNames.get(slug) ||
          slug.replace(/-/g, ' '),
        count,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const materials = [...materialCounts.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => a.key.localeCompare(b.key));

    const colors = [...colorCounts.entries()]
      .map(([key, count]) => ({
        key,
        count,
        swatch: colorSwatches.get(key) || '#C5C5C5',
      }))
      .sort((a, b) => a.key.localeCompare(b.key));

    const { min, max } = priceBounds;
    const mid = Math.round((min + max) / 2 / 50) * 50;
    const pricePresets = [
      { label: 'All', min, max },
      { label: `Under ${Math.round((min + mid) / 2 / 100) * 100 || min + 500}`, min, max: Math.max(min + 500, mid) },
      { label: 'Mid range', min: Math.max(min, mid - 500), max: Math.min(max, mid + 1000) },
      { label: 'Premium', min: mid, max },
    ];

    return { collections: collectionOptions, materials, colors, pricePresets };
  }, [categoryProducts, collections, priceBounds]);

  // Reset filters only when the shop category changes — not on catalog refresh
  // or Apply URL sync (those were wiping edits and collapsing the grid).
  const prevCategoryRef = useRef(category);
  useEffect(() => {
    const categoryChanged = prevCategoryRef.current !== category;
    prevCategoryRef.current = category;

    if (!categoryChanged) {
      // Soft-sync a single collection from the URL without clearing other facets.
      const urlCollection = params.get('collection');
      if (
        urlCollection &&
        urlCollection !== 'all' &&
        filterOptions.collections.some((c) => c.slug === urlCollection)
      ) {
        setDraft((prev) =>
          prev.collections.length === 1 && prev.collections[0] === urlCollection
            ? prev
            : { ...prev, collections: [urlCollection] },
        );
        setApplied((prev) =>
          prev.collections.length === 1 && prev.collections[0] === urlCollection
            ? prev
            : { ...prev, collections: [urlCollection] },
        );
      }
      return;
    }

    const next = emptyFilterState(priceBounds);
    const urlCollection = params.get('collection');
    if (
      urlCollection &&
      urlCollection !== 'all' &&
      filterOptions.collections.some((c) => c.slug === urlCollection)
    ) {
      next.collections = [urlCollection];
    }
    setDraft(next);
    setApplied(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, priceBounds.min, priceBounds.max, filterOptions.collections.map((c) => c.slug).join(',')]);

  const dirty = !filtersEqual(draft, applied);
  const hasActive = useMemo(() => {
    const base = emptyFilterState(priceBounds);
    return !filtersEqual(applied, base);
  }, [applied, priceBounds]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let next = categoryProducts.filter((item) => {
      if (applied.collections.length && !applied.collections.includes(item.collection)) {
        return false;
      }
      if (applied.colors.length) {
        const keys = colorKeysForItem(item);
        if (!applied.colors.some((c) => keys.includes(c))) return false;
      }
      if (applied.materials.length) {
        const tags = [
          ...normalizeMaterialTags(item.metal?.[0] || item.material || ''),
          ...(Array.isArray(item.metal)
            ? item.metal.flatMap((m) => normalizeMaterialTags(m))
            : []),
        ];
        if (!applied.materials.some((m) => tags.includes(m))) return false;
      }
      const price = Number(item.price) || 0;
      const priceMax = applied.priceMax > 0 ? applied.priceMax : Number.POSITIVE_INFINITY;
      if (price < applied.priceMin || price > priceMax) return false;
      if (q) {
        const hay = [
          item.name,
          item.description,
          item.collection,
          item.collectionName,
          item.design,
          item.category,
          item.colour,
          item.metal?.join(' '),
          item.material,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === 'price-asc') next = [...next].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') next = [...next].sort((a, b) => b.price - a.price);
    if (sort === 'name') next = [...next].sort((a, b) => a.name.localeCompare(b.name));
    return next;
  }, [categoryProducts, applied, query, sort]);

  const replaceShopUrl = (href) => {
    if (typeof window !== 'undefined') {
      try {
        const next = new URL(href, window.location.origin);
        const currentPath = `${window.location.pathname}${window.location.search}`;
        const nextPath = `${next.pathname}${next.search}`;
        if (nextPath === currentPath) return;
      } catch {
        /* fall through and replace */
      }
    }
    router.replace(href, { scroll: false });
  };

  /** Pick one collection (or all) from the category sub-strip; keeps other facets. */
  const selectCollection = (slug) => {
    const collections = slug ? [slug] : [];
    setDraft((prev) => ({ ...prev, collections }));
    setApplied((prev) => ({ ...prev, collections }));
    replaceShopUrl(buildShopHref({ category, collection: slug || 'all', q: query }));
  };

  const updateCategory = (nextCategory) => {
    setCategory(nextCategory);
    // Clear filters immediately so the new category isn’t stuck on stale price/colour cuts
    const next = emptyFilterState({ min: 0, max: 100000 });
    setDraft(next);
    setApplied(next);
    setFiltersOpen(false);
    replaceShopUrl(buildShopHref({ category: nextCategory, q: query }));
  };

  /**
   * Sub-strip under the title (replaces the top category strip on category pages,
   * which duplicates the navbar). Accessories → Chains / Brooches;
   * other categories → the collections their products belong to.
   */
  const subPills = (() => {
    if (category === 'all') return [];
    if (['accessories', 'chains', 'brooches'].includes(category)) {
      const pills = [{ key: 'accessories', label: 'All accessories', active: category === 'accessories', onClick: () => updateCategory('accessories') }];
      for (const sub of [
        { slug: 'chains', label: 'Chains' },
        { slug: 'brooches', label: 'Brooches' },
      ]) {
        if (!products.some((p) => productMatchesShopCategory(p.category, sub.slug))) continue;
        pills.push({ key: sub.slug, label: sub.label, active: category === sub.slug, onClick: () => updateCategory(sub.slug) });
      }
      return pills;
    }
    if (!filterOptions.collections.length) return [];
    const activeSlug = applied.collections.length === 1 ? applied.collections[0] : null;
    return [
      { key: '__all', label: 'All', active: !activeSlug, onClick: () => selectCollection(null) },
      ...filterOptions.collections.map((c) => ({
        key: c.slug,
        label: c.name,
        active: activeSlug === c.slug,
        onClick: () => selectCollection(c.slug),
      })),
    ];
  })();

  const revealProducts = () => {
    // Keep the listing in view after Apply — never dump users on banners or footer.
    const run = () => {
      const el = document.getElementById('shop-products');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const chrome =
        (Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue('--site-header-h'),
        ) || 0) + 72;
      const vh = window.innerHeight || 0;
      const tooHigh = rect.top < chrome - 8;
      const tooLow = rect.top > vh * 0.42;
      if (tooHigh || tooLow) {
        el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    };
    requestAnimationFrame(() => {
      requestAnimationFrame(run);
      window.setTimeout(run, 120);
      window.setTimeout(run, 320);
    });
  };

  const applyFilters = () => {
    setApplied({
      ...draft,
      collections: [...draft.collections],
      materials: [...draft.materials],
      colors: [...draft.colors],
    });
    const primaryCollection =
      draft.collections.length === 1 ? draft.collections[0] : 'all';
    // Client list updates immediately; only sync URL when it actually changes
    // so Apply never remounts the page or jumps the viewport.
    replaceShopUrl(
      buildShopHref({ category, collection: primaryCollection, q: query }),
    );
    setFiltersOpen(false);
    revealProducts();
  };

  const clearFilters = () => {
    const next = emptyFilterState(priceBounds);
    setDraft(next);
    setApplied(next);
    replaceShopUrl(buildShopHref({ category, q: query }));
    setFiltersOpen(false);
    revealProducts();
  };

  const onSearchChange = (value) => {
    setQuery(value);
  };

  const commitSearch = () => {
    const primaryCollection =
      applied.collections.length === 1 ? applied.collections[0] : 'all';
    replaceShopUrl(
      buildShopHref({ category, collection: primaryCollection, q: query }),
    );
  };

  return (
    <div className="bg-white">
      <CategoryHeroSlider
        key={activeCategory?.slug || 'shop'}
        slides={heroSlides}
        label={`${hero.name} banners`}
      />

      <section id="shop-edit" className="scroll-mt-4 bg-white pb-16 pt-6 md:pb-20 md:pt-9">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-5 md:px-10">
          {/* Title + single-line pills: side-by-side only when few pills fit cleanly; otherwise full-width horizontal scroll */}
          <div
            className={`flex flex-col gap-3 md:gap-4 ${
              category !== 'all' && subPills.length > 0 && subPills.length <= 4
                ? 'lg:flex-row lg:items-end lg:justify-between lg:gap-6'
                : ''
            }`}
          >
            <div className="min-w-0">
              <p className="font-label text-[10px] tracking-[0.18em] text-gold uppercase md:text-[11px]">
                Shop now
              </p>
              <h2 className="font-display mt-1.5 text-[1.85rem] leading-[1.1] text-ink sm:text-4xl md:mt-2 md:text-5xl">
                {activeCategory ? activeCategory.name : 'The collection, edited.'}
              </h2>
              <p className="mt-1.5 max-w-md text-[13px] font-light leading-relaxed text-ink/80 sm:mt-2 sm:text-sm md:text-ink/85">
                {activeCategory
                  ? activeCategory.line
                  : 'Nature-inspired jewellery in silver and gold — selected for softness, detail, and presence.'}
              </p>
            </div>

            {category === 'all' ? (
              <ScrollablePills>
                <CategoryPill active onClick={() => updateCategory('all')}>
                  All
                </CategoryPill>
                {shopCategories
                  .filter((item) => item.slug !== 'chains' && item.slug !== 'brooches')
                  .map((item) => (
                    <CategoryPill
                      key={item.slug}
                      active={false}
                      onClick={() => updateCategory(item.slug)}
                    >
                      {item.name}
                    </CategoryPill>
                  ))}
              </ScrollablePills>
            ) : subPills.length > 0 ? (
              <ScrollablePills
                alignRight={subPills.length <= 4}
                className={subPills.length <= 4 ? 'lg:shrink-0' : 'w-full min-w-0'}
              >
                {subPills.map((pill) => (
                  <CategoryPill key={pill.key} active={pill.active} onClick={pill.onClick}>
                    {pill.label}
                  </CategoryPill>
                ))}
              </ScrollablePills>
            ) : null}
          </div>

          {/* Spacer only — keep margin off the sticky bar so it can sit flush under the nav. */}
          <div className="h-4 sm:h-5" aria-hidden />

          {/* Sticky strip: measured header height, 1px overlap + white seal kills any slit. */}
          <div
            data-shop-toolbar
            className="sticky z-30 -mx-4 border-b border-ink/8 bg-white px-4 py-2.5 sm:-mx-5 sm:px-5 sm:py-3 md:mx-0 md:px-0"
            style={{
              top: 'calc(var(--site-header-h, calc(var(--site-promo-h) + var(--site-nav-h) + env(safe-area-inset-top, 0px))) - 1px)',
              boxShadow: '0 -4px 0 0 #fff',
            }}
          >
            <div className="flex flex-col gap-2 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] md:items-center md:gap-4">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 md:justify-start">
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  aria-expanded={filtersOpen}
                  className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 py-2 font-label text-[10px] tracking-[0.14em] uppercase transition-colors ${
                    hasActive || filtersOpen
                      ? 'border-burgundy/35 bg-burgundy/[0.04] text-burgundy'
                      : 'border-ink/12 text-ink/75 hover:border-burgundy/30 hover:text-burgundy'
                  }`}
                >
                  <IconFilters />
                  Filters
                  {hasActive ? (
                    <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-burgundy px-1 text-[9px] text-ivory">
                      •
                    </span>
                  ) : null}
                </button>
                {hasActive ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="min-h-11 rounded-full border border-ink/10 px-3.5 py-2 font-label text-[10px] tracking-[0.14em] text-ink/65 uppercase transition-colors hover:border-burgundy/25 hover:text-burgundy"
                  >
                    Clear
                  </button>
                ) : null}
                <div className="ml-auto flex items-center gap-2 md:hidden">
                  <p className="font-label text-[10px] tracking-[0.12em] text-ink/70 uppercase">
                    {catalogLoading
                      ? '…'
                      : `${list.length}`}
                  </p>
                  <label className="flex items-center">
                    <span className="sr-only">Sort</span>
                    <select
                      value={sort}
                      onChange={(event) => setSort(event.target.value)}
                      className="max-w-[8.5rem] rounded-full border border-ink/10 bg-ivory px-2.5 py-2 text-[10px] tracking-[0.12em] text-ink/85 uppercase outline-none"
                    >
                      <option value="featured">Featured</option>
                      <option value="price-asc">Price ↑</option>
                      <option value="price-desc">Price ↓</option>
                      <option value="name">Name</option>
                    </select>
                  </label>
                </div>
              </div>

              <label className="relative mx-auto block w-full max-w-md md:mx-0 md:max-w-none">
                <span className="sr-only">Search products</span>
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink/35">
                  <IconSearch />
                </span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitSearch();
                  }}
                  placeholder="Search — lotus, bee, silver…"
                  className="w-full rounded-full border border-ink/10 bg-ivory/80 py-2.5 pr-4 pl-10 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink/35 focus:border-burgundy/30 focus:bg-white focus:shadow-[0_8px_24px_rgba(94,6,42,0.06)]"
                />
              </label>

              <div className="hidden items-center justify-between gap-3 md:flex md:justify-end">
                <p className="font-label text-[10px] tracking-[0.12em] text-ink/70 uppercase">
                  {catalogLoading
                    ? 'Loading…'
                    : `${list.length} ${list.length === 1 ? 'piece' : 'pieces'}`}
                </p>
                <label className="flex items-center gap-2 font-label text-[10px] tracking-[0.12em] text-ink/70 uppercase">
                  <span className="sr-only">Sort</span>
                  <select
                    value={sort}
                    onChange={(event) => setSort(event.target.value)}
                    className="rounded-full border border-ink/10 bg-ivory px-3 py-2 text-[10px] tracking-[0.14em] text-ink/85 uppercase outline-none"
                  >
                    <option value="featured">Featured</option>
                    <option value="price-asc">Price, rising</option>
                    <option value="price-desc">Price, descending</option>
                    <option value="name">Name</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          <ShopFilters
            draft={draft}
            onDraftChange={setDraft}
            options={filterOptions}
            priceBounds={priceBounds}
            onApply={applyFilters}
            onClear={clearFilters}
            dirty={dirty}
            hasActive={hasActive}
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
          />

          <div
            id="shop-products"
            className="mt-4 min-h-[32rem] scroll-mt-[calc(var(--site-header-h,5rem)+4.75rem)] md:mt-5 md:min-h-[40rem]"
          >
              {catalogLoading ? (
                <ProductGridSkeleton count={8} className="lg:grid-cols-4" />
              ) : list.length === 0 ? (
                <div className="flex min-h-[32rem] items-center justify-center rounded-[1.25rem] border border-ink/8 bg-ivory/40 px-6 py-20 text-center md:min-h-[40rem]">
                  <div>
                    <p className="font-display text-3xl text-ink">Nothing matches this edit.</p>
                    <p className="mx-auto mt-3 max-w-sm text-sm font-light text-ink/70">
                      Try clearing filters or searching a different note from the garden.
                    </p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="bg-velvet-texture mt-6 inline-flex rounded-full px-5 py-2.5 font-label text-[11px] text-ivory"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-2.5 gap-y-6 sm:gap-x-3 sm:gap-y-7 md:gap-x-6 md:gap-y-12 lg:grid-cols-4">
                  {list.map((product, index) =>
                    category === 'sets' || product.kind === 'set' ? (
                      <SetCard key={product.slug} set={product} />
                    ) : (
                      <ProductCard
                        key={product.slug}
                        product={product}
                        index={index}
                        colorFamilies={colorFamilies}
                        catalogProducts={allProducts}
                      />
                    ),
                  )}
                </div>
              )}
          </div>

          <p className="sr-only" data-catalog-source={source}>
            Catalog source {source}
          </p>

          <PairUpWith
            categories={shopCategories}
            currentCategory={category}
            onSelect={(slug) => updateCategory(slug)}
          />
        </div>
      </section>
    </div>
  );
}

function PairUpWith({ categories = [], currentCategory, onSelect }) {
  // Accessories stays in shop pills/nav — not in this recommendation strip (use Earrings instead).
  const others = categories.filter(
    (item) =>
      item.slug !== currentCategory &&
      item.slug !== 'accessories' &&
      item.banner,
  );
  if (others.length === 0) return null;

  return (
    <div className="mt-20 md:mt-24">
      <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
        <div>
          <p className="font-label text-gold">Complete the edit</p>
          <h3 className="font-display mt-2 text-3xl text-ink md:text-4xl">Pair up with</h3>
        </div>
        <p className="hidden text-sm font-light text-ink/80 sm:block">Scroll for more →</p>
      </div>

      {/* Phone: 2-col category cards */}
      <div className="grid grid-cols-2 gap-3 md:hidden">
        {others.map((item) => (
          <Link
            key={item.slug}
            href={buildShopHref({ category: item.slug })}
            onClick={() => onSelect(item.slug)}
            className="group relative aspect-[4/5] overflow-hidden rounded-xl"
          >
            <ResponsiveBannerImage
              src={item.banner}
              alt=""
              sizes="50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3">
              <p className="font-label text-[9px] tracking-[0.14em] text-gold uppercase">Shop</p>
              <p className="font-display mt-1 text-lg leading-tight text-ivory">{item.name}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Tablet+: horizontal snap rail */}
      <div
        className="-mx-10 hidden gap-4 overflow-x-auto px-10 pb-2 snap-x snap-mandatory scroll-smooth md:flex [scrollbar-width:thin]"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {others.map((item) => (
          <Link
            key={item.slug}
            href={buildShopHref({ category: item.slug })}
            onClick={() => onSelect(item.slug)}
            className="group relative aspect-[4/5] w-[17.5rem] shrink-0 snap-start overflow-hidden rounded-[1.25rem]"
          >
            <ResponsiveBannerImage
              src={item.banner}
              alt=""
              sizes="280px"
              className="object-cover transition-transform duration-[1.1s] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-ink/15 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6">
              <p className="font-label text-[10px] text-gold">Shop</p>
              <p className="font-display mt-1.5 text-[1.75rem] text-ivory">{item.name}</p>
              <p className="mt-1.5 line-clamp-2 text-sm font-light text-ivory/80">{item.line}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ScrollablePills({ children, alignRight = false, className = '' }) {
  const ref = useRef(null);
  const dragRef = useRef({ down: false, startX: 0, startLeft: 0, moved: false });
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      const left = el.scrollLeft > 4;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    const onWheel = (e) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        el.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    window.addEventListener('resize', sync);
    return () => {
      el.removeEventListener('scroll', sync);
      el.removeEventListener('wheel', onWheel);
      ro?.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [children]);

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    const el = ref.current;
    if (!el || el.scrollWidth <= el.clientWidth + 2) return;
    dragRef.current = { down: true, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
    const onMove = (ev) => {
      if (!dragRef.current.down) return;
      const dx = ev.clientX - dragRef.current.startX;
      if (Math.abs(dx) > 5) dragRef.current.moved = true;
      el.scrollLeft = dragRef.current.startLeft - dx;
    };
    const onUp = () => {
      dragRef.current.down = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.setTimeout(() => {
        dragRef.current.moved = false;
      }, 0);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const onClickCapture = (e) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const scrollBy = (dir) => {
    ref.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  return (
    <div className={`relative -mx-4 md:mx-0 ${className}`}>
      <div
        ref={ref}
        onMouseDown={onMouseDown}
        onClickCapture={onClickCapture}
        className="w-full overflow-x-auto overflow-y-hidden px-4 py-1 touch-pan-x select-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:px-5 md:px-0"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div
          className={`flex w-max min-w-full flex-nowrap items-center gap-1.5 ${
            alignRight ? 'lg:justify-end' : 'justify-start'
          }`}
        >
          {children}
        </div>
      </div>

      {edges.left ? (
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden items-center bg-gradient-to-r from-white via-white/95 to-transparent pr-5 md:flex">
          <button
            type="button"
            aria-label="Scroll collections left"
            onClick={() => scrollBy(-1)}
            className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-ink/12 bg-white text-ink/75 shadow-sm transition-colors hover:border-burgundy/35 hover:text-burgundy"
          >
            <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden>
              <path d="M10 3.5 5.5 8l4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      ) : null}

      {edges.right ? (
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden items-center bg-gradient-to-l from-white via-white/95 to-transparent pl-5 md:flex">
          <button
            type="button"
            aria-label="Scroll collections right"
            onClick={() => scrollBy(1)}
            className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full border border-ink/12 bg-white text-ink/75 shadow-sm transition-colors hover:border-burgundy/35 hover:text-burgundy"
          >
            <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden>
              <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CategoryPill({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-2 font-label text-[10px] tracking-[0.1em] uppercase transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-3 sm:py-1.5 sm:text-[10px] sm:tracking-[0.12em] xl:px-4 xl:py-2 xl:tracking-[0.14em] ${
        active
          ? 'bg-velvet-texture text-ivory'
          : 'bg-transparent text-ink/80 hover:bg-ivory hover:text-ink'
      }`}
      aria-current={active ? 'page' : undefined}
    >
      {children}
    </button>
  );
}
