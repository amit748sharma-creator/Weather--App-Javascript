import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { GitCompareArrows, Heart, Menu, Search, X } from 'lucide-react';
import { Logo } from './Logo';
import { SocialLinks } from './SocialLinks';
import { useIds } from '../lib/store';
import { useSettings } from '../lib/settings';

const NAV = [
  { to: '/categories', label: 'Categories' },
  { to: '/deals', label: 'Deals' },
  { to: '/trending', label: 'Trending' },
  { to: '/guides', label: 'Buying Guides' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/blog', label: 'Blog' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const loc = useLocation();
  const wl = useIds('sw_wishlist').length;
  const cmp = useIds('sw_compare').length;
  const settings = useSettings();
  const inputRef = useRef<HTMLInputElement>(null);

  const [prevPath, setPrevPath] = useState(loc.pathname);
  if (prevPath !== loc.pathname) { setPrevPath(loc.pathname); setOpen(false); setSearchOpen(false); }
  useEffect(() => { if (searchOpen) inputRef.current?.focus(); }, [searchOpen]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term) nav(`/search?q=${encodeURIComponent(term)}`);
  };

  const iconBtn = 'relative grid h-11 w-11 place-items-center rounded-xl border border-ink-800 bg-ink-850 text-neutral-300 transition hover:border-neutral-500 hover:text-white';
  const badge = (n: number) => n > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-cyan-glow px-1 text-[11px] font-bold text-ink-950">{n}</span>;

  return (
    <header className="sticky top-0 z-40 border-b border-ink-800 bg-ink-950/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-ink-950">Skip to content</a>
      <div className="container-sw flex h-16 items-center gap-3 sm:h-[72px] sm:gap-5">
        <Link to="/" aria-label="Scientific World home" className="min-w-0 shrink"><Logo logoUrl={settings.logo_url} /></Link>
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'text-cyan-glow' : 'text-slate-300 hover:text-white'}`}>{n.label}</NavLink>
          ))}
        </nav>
        <div className="flex-1" />
        <form onSubmit={submit} role="search" className="hidden md:block">
          <label htmlFor="hdr-search" className="sr-only">Search products</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input id="hdr-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…"
              className="h-11 w-56 rounded-xl border border-ink-800 bg-ink-850 pl-9 pr-3 text-sm text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none xl:w-64" />
          </div>
        </form>
        <div className="flex items-center gap-1.5">
          <button type="button" className={`${iconBtn} md:hidden`} aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen((s) => !s)}><Search className="h-[18px] w-[18px]" /></button>
          <Link to="/wishlist" className={`${iconBtn} hidden min-[360px]:grid`} aria-label={`Wishlist (${wl} saved)`}><Heart className="h-[18px] w-[18px]" />{badge(wl)}</Link>
          <Link to="/compare" className={`${iconBtn} hidden min-[400px]:grid`} aria-label={`Compare (${cmp} selected)`}><GitCompareArrows className="h-[18px] w-[18px]" />{badge(cmp)}</Link>
          <button type="button" className={`${iconBtn} lg:hidden`} aria-label="Open menu" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
        </div>
      </div>
      {searchOpen && (
        <form onSubmit={submit} role="search" className="container-sw pb-3 md:hidden">
          <label htmlFor="m-search" className="sr-only">Search products</label>
          <input ref={inputRef} id="m-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products, brands, categories…"
            className="h-12 w-full rounded-xl border border-ink-700 bg-ink-850 px-4 text-base text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none" />
        </form>
      )}
      {/* Rendered into <body>: the header's backdrop-blur would otherwise trap this fixed panel inside the 64px header. */}
      {open && createPortal(
        <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/60" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(320px,88vw)] flex-col overflow-y-auto border-l border-ink-800 bg-ink-950 p-5">
            <div className="mb-6 flex items-center justify-between">
              <Logo compact logoUrl={settings.logo_url} />
              <button type="button" className={iconBtn} aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {[{ to: '/', label: 'Home' }, ...NAV, { to: '/products', label: 'All products' }, { to: '/latest', label: 'Latest' }, { to: '/editors-choice', label: 'Editor’s choice' },
                { to: '/wishlist', label: `Wishlist${wl ? ` (${wl})` : ''}` }, { to: '/compare', label: `Compare${cmp ? ` (${cmp})` : ''}` }].map((n) => (
                <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `rounded-xl px-4 py-3 text-base font-medium ${isActive ? 'bg-ink-850 text-cyan-glow' : 'text-slate-200 hover:bg-ink-850'}`}>{n.label}</NavLink>
              ))}
            </nav>
            <SocialLinks className="mt-6 border-t border-ink-800 pt-5" />
          </div>
        </div>,
        document.body,
      )}
    </header>
  );
}
