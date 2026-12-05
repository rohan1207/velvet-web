'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import AppImage from '@/components/AppImage';
import VariantDropdown from '@/components/VariantDropdown';
import NotifyMeButton from '@/components/NotifyMeButton';
import { money } from '@/lib/format';
import { flyToCart, prefersReducedMotion } from '@/lib/fly-to-cart';
import { useStore } from '@/context/StoreContext';
import { sortByColourPriority } from '@/lib/catalog/color-order';
import { setPriceForColour } from '@/lib/set-pricing';

function mediaUrl(item) {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  return String(item.url || item.src || item.image || item.heroUrl || '').trim();
}

function sameImageUrl(a = '', b = '') {
  if (!a || !b) return false;
  if (a === b) return true;
  const strip = (u) => String(u).split('#')[0].split('?')[0];
  return strip(a) === strip(b);
}

function galleryForColour(colour, fallbackGallery = [], fallbackHero = '') {
  const fromColour = Array.isArray(colour?.gallery)
    ? colour.gallery.map(mediaUrl).filter(Boolean)
    : [];
  const hero = mediaUrl(colour?.heroUrl);
  const list = [...(hero ? [hero] : []), ...fromColour, ...fallbackGallery, fallbackHero]
    .map((u) => String(u || '').trim())
    .filter(Boolean);
  const unique = [];
  for (const url of list) {
    if (unique.some((u) => sameImageUrl(u, url))) continue;
    unique.push(url);
  }
  return unique;
}

/** Hover alternate: set gallery, then any member hero/gallery that isn't the cover. */
function resolveSetHoverImage(cover = '', setGallery = [], members = []) {
  const coverUrl = mediaUrl(cover);
  for (const raw of setGallery || []) {
    const url = mediaUrl(raw);
    if (url && !sameImageUrl(url, coverUrl)) return url;
  }
  for (const m of members || []) {
    for (const raw of [m.image, m.heroUrl, ...(Array.isArray(m.gallery) ? m.gallery : [])]) {
      const url = mediaUrl(raw);
      if (url && !sameImageUrl(url, coverUrl) && !/\.(mp4|webm|mov)(\?|$)/i.test(url)) {
        return url;
      }
    }
  }
  return '';
}

function IconHeart({ filled = false, className = 'h-4 w-4 md:h-[1.2rem] md:w-[1.2rem]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={filled ? 'currentColor' : 'none'} aria-hidden>
      <path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconEye({ className = 'h-5 w-5 md:h-[1.35rem] md:w-[1.35rem]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <path
        d="M2.5 12S6.2 5.5 12 5.5 21.5 12 21.5 12 17.8 18.5 12 18.5 2.5 12 2.5 12Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function IconBagMini({ className = 'h-[1.05rem] w-[1.05rem] md:h-5 md:w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M7.2 8.5h9.6l.7 11.2H6.5L7.2 8.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 8.5V7.2a2.8 2.8 0 0 1 5.6 0v1.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ActionIcon({ label, onClick, children, active = false, className = '' }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick?.();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-300 md:h-10 md:w-10 ${
        active ? 'bg-velvet-texture text-ivory' : 'text-ink/85 hover:text-burgundy'
      } ${className}`}
    >
      {children}
    </button>
  );
}

const MORPH_MS = 320;
const RESET_MS = 420;

export default function SetCard({ set, index = 0, className = '', showQuickView = true }) {
  const { wishlist, toggleWishlist, addItemsToCart, openQuickView } = useStore();
  const href = set.href || `/sets/${set.slug}`;
  const pieceCount = Array.isArray(set.members) ? set.members.length : 0;
  const wished = wishlist.includes(set.slug);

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
    // Always show swatches when 2+ colours exist (hero optional — price still switches).
    return sortByColourPriority(normalized.length > 1 ? normalized : [], (c) => c.label);
  }, [set.colourVariants]);

  const defaultSlug = colourVariants[0]?.slug || '';
  const [activeSlug, setActiveSlug] = useState(defaultSlug);
  const [previewSlug, setPreviewSlug] = useState(null);
  const [bagPhase, setBagPhase] = useState('idle');
  const bagBtnRef = useRef(null);
  const animTokenRef = useRef(0);
  const timersRef = useRef([]);

  useEffect(() => {
    setActiveSlug(colourVariants[0]?.slug || '');
    setPreviewSlug(null);
  }, [set.slug, colourVariants[0]?.slug]);

  useEffect(() => {
    return () => {
      animTokenRef.current += 1;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const displaySlug = previewSlug || activeSlug;
  const activeColour =
    colourVariants.find((c) => c.slug === displaySlug) || colourVariants[0] || null;
  const colourLabel = activeColour?.label || set.colour || '';

  const priced = useMemo(
    () => setPriceForColour(set, colourLabel),
    [set, colourLabel],
  );
  const displayMembers = priced.members;
  const displayPrice = priced.price;
  const soldOut = displayMembers.length
    ? displayMembers.some((m) => m.outOfStock)
    : !!set.outOfStock;

  const fallbackGallery = Array.isArray(set.gallery) ? set.gallery : [];
  // Only swap card cover when the selected colour has its own hero.
  const images = activeColour?.heroUrl
    ? galleryForColour(activeColour, fallbackGallery, set.image)
    : galleryForColour(null, fallbackGallery, set.image);
  const image = images[0] || set.image || '';
  const hoverImage = useMemo(
    () =>
      resolveSetHoverImage(
        image,
        activeColour?.heroUrl ? images.slice(1) : fallbackGallery,
        displayMembers,
      ) || mediaUrl(set.hoverImage),
    [image, images, fallbackGallery, activeColour?.heroUrl, displayMembers, set.hoverImage],
  );

  const bagBusy = bagPhase !== 'idle';
  const bagCollapsed = bagPhase === 'morph' || bagPhase === 'flying';

  function schedule(fn, ms) {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }

  async function handleAddToBag(event) {
    event.preventDefault();
    event.stopPropagation();
    if (bagBusy || soldOut) return;

    const entries = (displayMembers || [])
      .filter((m) => m.slug && !m.outOfStock)
      .map((m) => ({
        slug: m.slug,
        size: 'One size',
        metal: m.colorLabel || colourLabel || 'Sterling Silver',
        qty: 1,
        name: m.name,
        price: m.price,
        image: m.image,
        colorLabel: m.colorLabel || '',
      }));
    if (!entries.length) return;

    const token = (animTokenRef.current += 1);
    addItemsToCart(entries);

    if (prefersReducedMotion() || !bagBtnRef.current) {
      setBagPhase('done');
      schedule(() => {
        if (animTokenRef.current === token) setBagPhase('idle');
      }, RESET_MS);
      return;
    }

    setBagPhase('morph');
    await new Promise((resolve) => schedule(resolve, MORPH_MS));
    if (animTokenRef.current !== token) return;

    setBagPhase('flying');
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    if (animTokenRef.current !== token) return;

    try {
      await flyToCart(bagBtnRef.current);
    } catch {
      /* fly util already resolves safely */
    }
    if (animTokenRef.current !== token) return;

    setBagPhase('done');
    schedule(() => {
      if (animTokenRef.current === token) setBagPhase('idle');
    }, RESET_MS);
  }

  return (
    <article
      data-restore-id={set.slug || undefined}
      className={`group flex h-full animate-[fade-up_0.9s_var(--ease-luxe)_both] flex-col ${className}`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="relative isolate aspect-square overflow-hidden bg-white">
        <AppImage
          key={image}
          src={image}
          alt={set.name}
          fill
          className="object-contain object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:group-hover:scale-[1.03]"
          sizes="(max-width:768px) 50vw, 25vw"
        />
        {hoverImage ? (
          <div className="pointer-events-none absolute inset-0 bg-white opacity-0 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:group-hover:scale-[1.03] [@media(hover:hover)]:group-hover:opacity-100">
            <AppImage
              src={hoverImage}
              alt=""
              fill
              sizes="(max-width:768px) 50vw, 25vw"
              className="object-contain object-center"
            />
          </div>
        ) : null}
        {soldOut ? (
          <div className="pointer-events-none absolute inset-0 z-[5] bg-ivory/40" aria-hidden />
        ) : null}
        {soldOut ? (
          <span className="pointer-events-none absolute top-2 left-2 z-[15] rounded-full bg-white/95 px-2 py-0.5 font-label text-[8px] tracking-[0.14em] text-burgundy uppercase ring-1 ring-ink/8 md:top-2.5 md:left-2.5 md:px-2.5 md:py-1 md:text-[9px]">
            Sold out
          </span>
        ) : null}
        <Link href={href} className="absolute inset-0 z-10" aria-label={`View ${set.name}`} />
      </div>

      <div className="relative mt-2.5 flex flex-1 flex-col md:mt-3">
        <Link
          href={href}
          className="font-label line-clamp-2 min-h-[2.6em] w-full px-0.5 text-center text-[10px] leading-[1.25] tracking-[0.08em] text-ink uppercase transition-colors hover:text-burgundy md:text-[11px] md:tracking-[0.14em]"
        >
          {set.name}
        </Link>
        <p className="font-num mt-1.5 text-center text-[13px] tracking-[0.04em] text-ink/75 md:mt-2">
          {money(displayPrice)}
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

        <div className="mt-auto flex items-center justify-between gap-1 px-0.5 pt-2.5 sm:gap-1.5 sm:px-4 md:px-6 md:pt-3.5">
          <div className="flex items-center gap-0">
            <ActionIcon
              label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
              active={wished}
              onClick={() => toggleWishlist(set.slug)}
            >
              <IconHeart filled={wished} />
            </ActionIcon>
            {showQuickView ? (
              <ActionIcon
                label="Quick view"
                className="hidden md:flex"
                onClick={() => openQuickView(set.slug)}
              >
                <IconEye />
              </ActionIcon>
            ) : null}
          </div>

          {soldOut ? (
            <NotifyMeButton
              slug={set.slug}
              kind="set"
              name={set.name}
              variant="card"
            />
          ) : (
            <button
              ref={bagBtnRef}
              type="button"
              disabled={bagBusy || !(displayMembers || []).some((m) => m.slug && !m.outOfStock)}
              aria-busy={bagBusy}
              aria-label={bagPhase === 'done' ? 'Added to bag' : 'Add set to bag'}
              onClick={handleAddToBag}
              onPointerDown={(event) => event.stopPropagation()}
              className={`bg-velvet-texture relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-label text-ivory uppercase transition-[width,height,padding,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                bagPhase === 'flying'
                  ? 'h-8 w-8 px-0 py-0 opacity-0 md:h-9 md:w-9'
                  : bagPhase === 'morph'
                    ? 'h-8 w-8 px-0 py-0 md:h-9 md:w-9'
                    : bagPhase === 'done'
                      ? 'h-8 min-w-[4.25rem] px-3 py-1.5 md:h-10 md:min-w-[6.5rem] md:px-5 md:py-2'
                      : 'h-8 min-w-[4.25rem] px-3 py-1.5 hover:opacity-90 active:scale-[0.98] md:h-10 md:min-w-[6.5rem] md:px-5 md:py-2'
              } ${bagBusy ? 'cursor-default' : 'cursor-pointer'} disabled:opacity-100`}
            >
              <span
                className={`whitespace-nowrap text-[8px] tracking-[0.1em] transition-opacity duration-200 md:text-[9px] md:tracking-[0.14em] ${
                  bagPhase === 'idle' || bagPhase === 'done'
                    ? 'opacity-100'
                    : 'pointer-events-none absolute opacity-0'
                }`}
              >
                {bagPhase === 'done' ? 'Added' : 'Add'}
              </span>
              <span
                className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
                  bagCollapsed ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                <IconBagMini />
              </span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
