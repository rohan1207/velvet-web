'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePathname, useSearchParams } from 'next/navigation';
import { useStore } from '@/context/StoreContext';
import SocialLinks from '@/components/SocialIcons';
import MegaMenu from './MegaMenu';

/** Top row — house links (left of logo) */
const houseLinks = [
  { href: '/', label: 'Home', match: 'home', icon: 'home' },
  { href: '/gifting', label: 'Gifting', match: 'gifting', mega: 'gifting', icon: 'gifting' },
  // Shop mega — paused for now
  // { href: '/shop', label: 'Shop', match: 'shop', mega: 'shop' },
  { href: '/about', label: 'Brand', match: 'brand', mega: 'brand', icon: 'brand' },
];

/** Second row — product categories (full width, desktop) */
const categoryLinks = [
  { href: '/shop', label: 'All', match: 'shop' },
  { href: '/shop?category=earrings', label: 'Earrings', match: 'earrings' },
  { href: '/shop?category=bracelets', label: 'Bracelets', match: 'bracelets' },
  { href: '/shop?category=necklaces', label: 'Necklaces', match: 'necklaces' },
  { href: '/shop?category=pendants', label: 'Pendants', match: 'pendants' },
  // Chokers live under Accessories (with chains + brooches)
  // { href: '/shop?category=chokers', label: 'Chokers', match: 'chokers' },
  { href: '/shop?category=rings', label: 'Rings', match: 'rings' },
  {
    href: '/shop?category=accessories',
    label: 'Accessories',
    match: 'accessories',
    mega: 'accessories',
    children: [
      { href: '/shop?category=chains', label: 'Chains', match: 'chains' },
      { href: '/shop?category=brooches', label: 'Brooches', match: 'brooches' },
    ],
  },
  { href: '/shop?category=anklets', label: 'Anklets', match: 'anklets' },
  { href: '/shop?category=sets', label: 'Sets', match: 'sets' },
];

function HouseIcon({ name, className = 'h-4 w-4' }) {
  if (name === 'home') return <IconHome className={className} />;
  if (name === 'gifting') return <IconGift className={className} />;
  if (name === 'brand') return <IconBrand className={className} />;
  return null;
}

function HouseLink({ link, active, onOpenMega, onCloseMega }) {
  return (
    <Link
      href={link.href}
      aria-label={link.icon ? link.label : undefined}
      onMouseEnter={() => {
        if (link.mega) onOpenMega(link.mega);
        else onCloseMega();
      }}
      className={`relative inline-flex shrink-0 items-center gap-1.5 px-2 py-1 font-label text-[10px] font-semibold tracking-[0.14em] uppercase transition-colors duration-300 xl:px-2.5 xl:text-[11px] xl:tracking-[0.16em] ${
        active ? 'text-white' : 'text-white/75 hover:text-white'
      }`}
    >
      {link.icon ? <HouseIcon name={link.icon} className="h-4 w-4 xl:h-[1.1rem] xl:w-[1.1rem]" /> : null}
      <span>{link.label}</span>
      {active ? (
        <motion.span
          layoutId="nav-house-underline"
          className="absolute inset-x-2 -bottom-0.5 h-px bg-gold"
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        />
      ) : null}
    </Link>
  );
}

function CategoryLink({ link, active, onOpenMega, onCloseMega }) {
  return (
    <Link
      href={link.href}
      onMouseEnter={() => {
        if (link.mega) onOpenMega(link.mega);
        else onCloseMega();
      }}
      className={`relative shrink-0 px-2.5 py-2 font-label text-[10px] font-medium tracking-[0.13em] uppercase transition-colors duration-300 sm:px-3 sm:text-[11px] md:px-3.5 lg:py-2.5 xl:px-4 xl:text-[12px] xl:tracking-[0.16em] ${
        active ? 'text-white' : 'text-white/75 hover:text-white'
      }`}
    >
      {link.label}
      {active ? (
        <motion.span
          layoutId="nav-category-underline"
          className="absolute inset-x-2.5 bottom-1 h-px bg-gold md:inset-x-3"
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        />
      ) : null}
    </Link>
  );
}

function IconHome({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M4.5 10.8 12 4.5l7.5 6.3V19a1.5 1.5 0 0 1-1.5 1.5h-3.75v-5.25h-4.5V20.5H6A1.5 1.5 0 0 1 4.5 19v-8.2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconGift({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M4.5 10.5h15v9.2a1.3 1.3 0 0 1-1.3 1.3H5.8a1.3 1.3 0 0 1-1.3-1.3v-9.2Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M3.8 7.2h16.4v3.3H3.8V7.2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 7.2v13.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M12 7.2c-.9-1.9-2.5-2.9-4-2.4s-2.3 2.2-1.5 3.5L12 7.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.2c.9-1.9 2.5-2.9 4-2.4s2.3 2.2 1.5 3.5L12 7.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconBrand({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M12 3.5c2.4 2.1 4.8 3.7 7.2 4.6-.4 5.4-2.8 9.1-7.2 12.1-4.4-3-6.8-6.7-7.2-12.1 2.4-.9 4.8-2.5 7.2-4.6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.2c.9.8 1.9 1.4 2.9 1.8-.2 2.1-1.1 3.5-2.9 4.7-1.8-1.2-2.7-2.6-2.9-4.7 1-.4 2-1 2.9-1.8Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSearch({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.6" />
      <path d="M16.2 16.2L20 20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function IconAccount({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <circle cx="12" cy="8.2" r="3.1" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M5.5 19.2c1.4-3.2 3.7-4.8 6.5-4.8s5.1 1.6 6.5 4.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconBag({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M7.2 8.5h9.6l.7 11.2H6.5L7.2 8.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 8.5V7.2a2.8 2.8 0 0 1 5.6 0v1.3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M10.4 13.2c.5.7 1 .9 1.6.9s1.1-.2 1.6-.9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconWishlist({ className = 'h-5 w-5', filled = false }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} className={className} aria-hidden>
      <path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconButton({ className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center text-white/85 transition-colors hover:text-white md:h-10 md:w-10 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const category = searchParams.get('category');
  const { cartCount, wishlist, setCartOpen, setSearchOpen, menuOpen, setMenuOpen } = useStore();
  const wishlistCount = wishlist?.length ?? 0;
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(null);
  const closeTimer = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setMega(null);
  }, [pathname, searchParams, setMenuOpen]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => {
      if (mq.matches) setMenuOpen(false);
    };
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setMenuOpen]);

  function openMega(key) {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setMega(key);
  }

  function scheduleCloseMega() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setMega(null), 140);
  }

  function closeMega() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setMega(null);
  }

  function isActive(link) {
    if (link.mega && mega === link.mega) return true;
    if (link.match === 'home') return pathname === '/';
    if (link.match === 'brand') {
      return (
        pathname.startsWith('/about') ||
        pathname.startsWith('/blogs') ||
        pathname.startsWith('/journal')
      );
    }
    if (link.match === 'gifting') return pathname.startsWith('/gifting');
    if (link.match === 'shop') return pathname === '/shop' && !category;
    if (link.match === 'accessories') {
      return (
        pathname.startsWith('/shop') &&
        (category === 'accessories' ||
          category === 'brooches' ||
          category === 'chains' ||
          category === 'chokers')
      );
    }
    if (pathname.startsWith('/shop')) return category === link.match;
    return false;
  }

  return (
    <>
      <header
        className={`relative w-full transition-[box-shadow,border-radius] duration-500 ${
          mega
            ? 'overflow-visible rounded-none'
            : 'overflow-hidden rounded-b-[1.35rem] md:rounded-b-[1.6rem]'
        }`}
        style={{
          backgroundColor: '#5E062A',
          backgroundImage: "url('/images/navbar-velvet.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          boxShadow:
            scrolled || mega
              ? '0 14px 40px rgba(74, 14, 19, 0.45)'
              : '0 6px 22px rgba(74, 14, 19, 0.28)',
        }}
        onMouseLeave={scheduleCloseMega}
      >
        {/* ——— Row 1: house links · logo · utilities ——— */}
        <div className="relative mx-auto grid h-[4.25rem] max-w-[1600px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 px-2.5 sm:h-[4.75rem] sm:gap-2 sm:px-4 md:h-[5.25rem] md:px-6 lg:px-8">
          <nav
            className="relative z-10 hidden min-w-0 items-center justify-start lg:flex"
            aria-label="House"
          >
            <div className="flex min-w-0 items-center gap-1 xl:gap-2">
              <div className="flex items-center gap-0.5">
                {houseLinks.map((link) => (
                  <HouseLink
                    key={link.label}
                    link={link}
                    active={isActive(link)}
                    onOpenMega={openMega}
                    onCloseMega={scheduleCloseMega}
                  />
                ))}
              </div>
              <span
                className="mx-0.5 hidden h-3.5 w-px shrink-0 bg-white/20 xl:mx-1 xl:block"
                aria-hidden
              />
              <div className="hidden shrink-0 xl:block" onMouseEnter={scheduleCloseMega}>
                <SocialLinks variant="navbar" />
              </div>
            </div>
          </nav>
          {/* Phone: menu + search on the left for a clean, balanced top bar */}
          <div className="relative z-10 flex min-w-0 items-center justify-start gap-0.5 md:hidden">
            <IconButton
              aria-label="Open menu"
              className="h-10 w-10"
              onClick={() => setMenuOpen(true)}
            >
              <span className="flex w-[1.2rem] flex-col gap-[5px]">
                <span className="h-[1.5px] w-full rounded-full bg-white" />
                <span className="h-[1.5px] w-3/4 rounded-full bg-white" />
              </span>
            </IconButton>
            <button
              type="button"
              aria-label="Search"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-white/85 transition-colors hover:text-white"
            >
              <IconSearch className="h-[1.2rem] w-[1.2rem]" />
            </button>
          </div>
          {/* md–lg: menu on the left to balance the utilities on the right */}
          <div className="relative z-10 hidden min-w-0 items-center justify-start md:flex lg:hidden">
            <IconButton
              aria-label="Open menu"
              className="h-10 w-10"
              onClick={() => setMenuOpen(true)}
            >
              <span className="flex w-[1.25rem] flex-col gap-[5px]">
                <span className="h-[1.5px] w-full rounded-full bg-white" />
                <span className="h-[1.5px] w-3/4 rounded-full bg-white" />
              </span>
            </IconButton>
          </div>

          <Link
            href="/"
            aria-label="Velvet Shell home"
            className="relative z-20 justify-self-center"
            onMouseEnter={scheduleCloseMega}
          >
            <span className="relative block h-[3.5rem] w-[3.5rem] overflow-visible sm:h-[4.15rem] sm:w-[4.15rem] md:h-[4.85rem] md:w-[4.85rem] xl:h-[5.25rem] xl:w-[5.25rem]">
              <Image
                src="/logo-splash.png"
                alt="Velvet Shell"
                fill
                priority
                className="origin-center object-contain scale-[1.2] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.26] sm:scale-[1.24] sm:hover:scale-[1.3] lg:scale-[1.2] lg:hover:scale-[1.28] xl:scale-[1.28]"
                sizes="(max-width: 640px) 84px, (max-width: 1024px) 96px, 110px"
                style={{ mixBlendMode: 'screen' }}
              />
            </span>
          </Link>

          {/* Right utilities: phone shows account + bag; tablet+ shows search, wishlist, account, bag */}
          <div className="relative z-10 flex min-w-0 items-center justify-end gap-0.5 sm:gap-1.5">
            <button
              type="button"
              aria-label="Search"
              onClick={() => setSearchOpen(true)}
              onMouseEnter={scheduleCloseMega}
              className="group hidden h-9 shrink-0 items-center justify-center gap-2.5 rounded-full border border-white/20 bg-white/10 px-3.5 text-white/80 transition-colors hover:border-white/35 hover:bg-white/15 hover:text-white md:inline-flex md:min-w-[10.5rem]"
            >
              <IconSearch className="h-4 w-4 shrink-0" />
              <span className="truncate font-label text-[11px] tracking-[0.12em] text-white/55 uppercase transition-colors group-hover:text-white/75">
                Search
              </span>
            </button>
            <Link
              href="/wishlist"
              aria-label={`Wishlist (${wishlistCount})`}
              className="relative hidden h-10 w-10 shrink-0 items-center justify-center text-white/85 transition-colors hover:text-white md:inline-flex"
            >
              <IconWishlist className="h-5 w-5" />
              {wishlistCount > 0 ? (
                <span className="absolute top-1.5 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-white px-1 text-[9px] font-semibold text-[#5E062A]">
                  {wishlistCount}
                </span>
              ) : null}
            </Link>
            <Link
              href="/account"
              aria-label="Account"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-white/85 transition-colors hover:text-white"
            >
              <IconAccount className="h-[1.2rem] w-[1.2rem] md:h-5 md:w-5" />
            </Link>
            <IconButton
              data-nav-cart
              aria-label={`Bag (${cartCount})`}
              onClick={() => setCartOpen(true)}
              className="relative h-10 w-10"
            >
              <IconBag className="h-[1.2rem] w-[1.2rem] md:h-5 md:w-5" />
              <span className="absolute top-1 right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-white px-1 text-[9px] font-semibold text-[#5E062A] sm:top-1.5 sm:right-1">
                {cartCount}
              </span>
            </IconButton>
          </div>
        </div>

        {/* ——— Row 2: categories (desktop / laptop only; mobile uses hamburger drawer) ——— */}
        <nav
          className="relative z-10 hidden border-t border-white/12 lg:block"
          aria-label="Categories"
        >
          <div className="mx-auto flex max-w-[1600px] items-center justify-start overflow-x-auto px-2.5 touch-pan-x [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden sm:px-4 lg:justify-center xl:px-8">
            <div className="flex w-max min-w-0 flex-nowrap items-center gap-x-0.5 sm:gap-x-1 xl:gap-x-1.5">
              {categoryLinks.map((link) => (
                <CategoryLink
                  key={link.label}
                  link={link}
                  active={isActive(link)}
                  onOpenMega={openMega}
                  onCloseMega={scheduleCloseMega}
                />
              ))}
            </div>
          </div>
        </nav>

        <MegaMenu open={mega} onOpen={openMega} onClose={closeMega} />
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 lg:hidden"
            style={{
              backgroundColor: '#5E062A',
              backgroundImage: "url('/images/navbar-velvet.jpg')",
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="mx-auto flex h-[4.25rem] max-w-[1600px] items-center justify-between border-b border-white/12 px-4 sm:h-[4.75rem] md:px-8">
              <Link
                href="/"
                aria-label="Velvet Shell home"
                className="relative block h-[3.25rem] w-[3.25rem] overflow-visible sm:h-[3.75rem] sm:w-[3.75rem]"
                onClick={() => setMenuOpen(false)}
              >
                <Image
                  src="/logo-splash.png"
                  alt=""
                  fill
                  className="origin-center object-contain scale-[1.2]"
                  sizes="84px"
                  style={{ mixBlendMode: 'screen' }}
                />
              </Link>
              <button
                type="button"
                className="rounded-full border border-white/25 px-3.5 py-1.5 font-label text-[10px] tracking-[0.16em] text-white/90 uppercase transition-colors hover:border-white/50 hover:text-white"
                onClick={() => setMenuOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="flex h-[calc(100%-4.5rem)] flex-col justify-between overflow-y-auto px-5 py-6 sm:px-6 sm:py-8">
              <div className="space-y-6">
                {/* House links */}
                <div>
                  <p className="mb-2.5 font-label text-[9px] tracking-[0.22em] text-gold/90 uppercase">
                    Velvet Shell
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {houseLinks.map((link) => (
                      <Link
                        key={link.label}
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center justify-center gap-1.5 rounded-full border px-3 py-2 font-label text-[10px] font-medium tracking-[0.14em] uppercase transition-colors ${
                          isActive(link)
                            ? 'border-gold/70 bg-white/12 text-white'
                            : 'border-white/15 bg-white/5 text-white/80 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        {link.icon ? <HouseIcon name={link.icon} className="h-3.5 w-3.5" /> : null}
                        <span>{link.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Shop categories — 2-column structured grid */}
                <div>
                  <p className="mb-2.5 font-label text-[9px] tracking-[0.22em] text-gold/90 uppercase">
                    Shop by category
                  </p>
                  <nav className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {categoryLinks.map((link) => (
                      <div key={link.label} className={link.children?.length ? 'col-span-2 mt-1 border-y border-white/10 py-2' : ''}>
                        <Link
                          href={link.href}
                          onClick={() => setMenuOpen(false)}
                          className={`block py-2 text-[1.05rem] font-medium tracking-[0.06em] uppercase transition-colors sm:text-[1.15rem] ${
                            isActive(link) ? 'text-gold' : 'text-white/90 hover:text-white'
                          }`}
                        >
                          {link.label}
                        </Link>
                        {link.children?.length ? (
                          <div className="mt-0.5 flex flex-wrap gap-2 pb-1">
                            {link.children.map((child) => (
                              <Link
                                key={child.label}
                                href={child.href}
                                onClick={() => setMenuOpen(false)}
                                className={`rounded-full border px-3 py-1 font-label text-[10px] tracking-[0.14em] uppercase transition-colors ${
                                  isActive(child)
                                    ? 'border-gold/70 bg-white/12 text-white'
                                    : 'border-white/18 text-white/75 hover:border-white/35 hover:text-white'
                                }`}
                              >
                                {child.label}
                              </Link>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </nav>
                </div>
              </div>

              <div className="mt-8 border-t border-white/12 pt-5">
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setSearchOpen(true);
                    }}
                    className="flex flex-col items-center gap-1 rounded-xl bg-white/5 py-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <IconSearch className="h-5 w-5" />
                    <span className="font-label text-[9px] tracking-[0.12em] uppercase">Search</span>
                  </button>
                  <Link
                    href="/wishlist"
                    onClick={() => setMenuOpen(false)}
                    className="relative flex flex-col items-center gap-1 rounded-xl bg-white/5 py-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <IconWishlist className="h-5 w-5" />
                    <span className="font-label text-[9px] tracking-[0.12em] uppercase">
                      Saved{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
                    </span>
                  </Link>
                  <Link
                    href="/account"
                    onClick={() => setMenuOpen(false)}
                    className="flex flex-col items-center gap-1 rounded-xl bg-white/5 py-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <IconAccount className="h-5 w-5" />
                    <span className="font-label text-[9px] tracking-[0.12em] uppercase">Account</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setCartOpen(true);
                    }}
                    className="flex flex-col items-center gap-1 rounded-xl bg-white/5 py-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <IconBag className="h-5 w-5" />
                    <span className="font-label text-[9px] tracking-[0.12em] uppercase">
                      Bag ({cartCount})
                    </span>
                  </button>
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <p className="font-label text-[9px] tracking-[0.22em] text-gold/90 uppercase">
                    Follow
                  </p>
                  <SocialLinks variant="drawer" />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}