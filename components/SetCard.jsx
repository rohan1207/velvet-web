'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AppImage from '@/components/AppImage';
import VariantDropdown from '@/components/VariantDropdown';
import { money } from '@/lib/format';
import { sortByColourPriority } from '@/lib/catalog/color-order';

function galleryForColour(colour, fallbackGallery = [], fallbackHero = '') {
  const fromColour = Array.isArray(colour?.gallery)
    ? colour.gallery
        .map((g) => (typeof g === 'string' ? g : g?.url))
        .filter(Boolean)
    : [];
  const hero = String(colour?.heroUrl || '').trim();
  const list = [...(hero ? [hero] : []), ...fromColour, ...fallbackGallery, fallbackHero]
    .map((u) => String(u || '').trim())
    .filter(Boolean);
  return [...new Set(list)];
}

export default function SetCard({ set, index = 0, className = '' }) {
  const href = set.href || `/sets/${set.slug}`;
  const pieceCount = Array.isArray(set.members) ? set.members.length : 0;

  const colourVariants = useMemo(() => {
    const raw = Array.isArray(set.colourVariants) ? set.colourVariants : [];
    const normalized = raw
      .map((c, i) => ({
        slug: String(c.id || c.slug || `colour-${i}`),
        label: c.label || c.colorLabel || `Colour ${i + 1}`,
        swatch: c.swatch || c.colorSwatch || '#C5C5C5',
        heroUrl: String(c.heroUrl || '').trim(),
        gallery: c.gallery || [],
        isPrimary: c.isPrimary === true,
      }))
      .filter((c) => c.label);
    // Only colours with a hero can swap the card image (admin upload per colour).
    const withHero = normalized.filter((c) => c.heroUrl);
    return sortByColourPriority(
      withHero.length > 1 ? withHero : [],
      (c) => c.label,
    );
  }, [set.colourVariants]);

  const defaultSlug = colourVariants[0]?.slug || '';
  const [activeSlug, setActiveSlug] = useState(defaultSlug);
  const [previewSlug, setPreviewSlug] = useState(null);

  useEffect(() => {
    setActiveSlug(colourVariants[0]?.slug || '');
    setPreviewSlug(null);
  }, [set.slug, colourVariants[0]?.slug]);

  const displaySlug = previewSlug || activeSlug;
  const activeColour =
    colourVariants.find((c) => c.slug === displaySlug) || colourVariants[0] || null;

  const fallbackGallery = Array.isArray(set.gallery) ? set.gallery : [];
  const images = galleryForColour(activeColour, fallbackGallery, set.image);
  const image = images[0] || set.image || '';

  return (
    <article
      data-restore-id={set.slug || undefined}
      className={`group flex h-full animate-[fade-up_0.9s_var(--ease-luxe)_both] flex-col ${className}`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <Link href={href} className="block" aria-label={`View ${set.name}`}>
        <div className="relative isolate aspect-square overflow-hidden bg-white">
          <AppImage
            key={image}
            src={image}
            alt={set.name}
            fill
            className="object-contain object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:group-hover:scale-[1.03]"
            sizes="(max-width:768px) 50vw, 25vw"
          />
          {set.outOfStock ? (
            <div className="pointer-events-none absolute inset-0 bg-ivory/40" aria-hidden />
          ) : null}
          {set.outOfStock ? (
            <span className="absolute top-2 left-2 rounded-full bg-white/95 px-2 py-0.5 font-label text-[8px] tracking-[0.14em] text-burgundy uppercase ring-1 ring-ink/8 md:top-2.5 md:left-2.5 md:px-2.5 md:py-1 md:text-[9px]">
              Sold out
            </span>
          ) : set.badge ? (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-1 font-label text-[9px] tracking-[0.14em] text-ink uppercase ring-1 ring-ink/6">
              {set.badge}
            </span>
          ) : null}
        </div>
      </Link>

      <div className="relative mt-2.5 flex flex-1 flex-col md:mt-3">
        <Link
          href={href}
          className="font-label line-clamp-2 min-h-[2.6em] w-full px-0.5 text-center text-[10px] leading-[1.25] tracking-[0.08em] text-ink uppercase transition-colors hover:text-burgundy md:text-[11px] md:tracking-[0.14em]"
        >
          {set.name}
        </Link>
        <p className="font-num mt-1.5 text-center text-[13px] tracking-[0.04em] text-ink/75 md:mt-2">
          {money(set.price)}
          {pieceCount ? (
            <span className="ml-1.5 text-[11px] tracking-normal text-ink/45">
              · {pieceCount} pcs
            </span>
          ) : null}
        </p>

        {colourVariants.length > 1 ? (
          <div className="mt-2 flex justify-center px-0.5 md:mt-2.5">
            <VariantDropdown
              variants={colourVariants}
              value={activeSlug || colourVariants[0]?.slug}
              onChange={(slug) => {
                setActiveSlug(slug);
                setPreviewSlug(null);
              }}
              onPreview={setPreviewSlug}
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}
