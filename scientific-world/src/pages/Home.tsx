import { Link, useNavigate } from 'react-router';
import { useState, type FormEvent } from 'react';
import { ShieldCheck, Clock, BadgeIndianRupee, ArrowRight, Search } from 'lucide-react';
import type { Category, HomeSectionData } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { useSettings } from '../lib/settings';
import { CategoryIcon } from '../lib/icons';
import { ProductGrid } from '../components/ProductCard';
import { ArticleCard } from '../components/ArticleCard';
import { ErrorState, GridSkeleton, SectionHeader } from '../components/ui';

const POPULAR = [['Telescopes', '/categories/science-space/telescopes'], ['Microphones', '/categories/creator-equipment/microphones'], ['AI video tools', '/categories/ai-tools/ai-video-generators'], ['Earbuds', '/categories/technology/wireless-earbuds']];

function Hero() {
  const s = useSettings();
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const submit = (e: FormEvent) => { e.preventDefault(); if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`); };
  const title = s.hero_title || 'Explore. Discover. Upgrade.';
  const last = title.split(' ').pop();
  const rest = title.slice(0, title.length - (last?.length ?? 0));
  return (
    <section className="relative overflow-hidden bg-ink-950 text-white">
      <svg className="pointer-events-none absolute -right-24 top-1/2 hidden h-[520px] w-[520px] -translate-y-1/2 opacity-90 lg:block xl:right-0" viewBox="0 0 360 360" fill="none" aria-hidden="true">
        <circle cx="180" cy="180" r="170" stroke="#1E293B" strokeDasharray="3 7" />
        <circle cx="180" cy="180" r="120" stroke="#1E293B" />
        <g className="origin-center animate-[spin_60s_linear_infinite]" style={{ transformOrigin: '180px 180px' }}>
          <ellipse cx="180" cy="180" rx="150" ry="58" stroke="#3B82F6" strokeWidth="2.5" />
          <ellipse cx="180" cy="180" rx="150" ry="58" stroke="#22D3EE" strokeWidth="2.5" transform="rotate(60 180 180)" />
          <ellipse cx="180" cy="180" rx="150" ry="58" stroke="#60A5FA" strokeWidth="2.5" transform="rotate(120 180 180)" />
          <circle cx="330" cy="180" r="8" fill="#3B82F6" />
          <circle cx="105" cy="50" r="7" fill="#22D3EE" />
        </g>
        <circle cx="180" cy="180" r="26" fill="#22D3EE" />
        <circle cx="180" cy="180" r="40" stroke="#22D3EE" strokeOpacity=".35" />
      </svg>
      <div className="container-sw relative py-14 sm:py-20 lg:py-24">
        <div className="max-w-2xl">
          <span className="chip border-cyan-900 bg-cyan-950/40 px-3 py-1.5 font-semibold tracking-[0.12em] text-cyan-glow">PRODUCT DISCOVERY FOR INDIA</span>
          <h1 className="mt-5 text-[34px] font-bold leading-[1.05] sm:text-5xl lg:text-[58px]">{rest}<span className="text-cyan-glow">{last}</span></h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">{s.hero_subtitle || 'Gadgets, AI tools, science kits and creator gear — handpicked, compared honestly, with prices in ₹.'}</p>
          <form onSubmit={submit} role="search" className="mt-7 flex max-w-xl flex-col gap-2 sm:flex-row">
            <label htmlFor="hero-q" className="sr-only">Search products</label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input id="hero-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search telescopes, microphones, AI tools…"
                className="h-[52px] w-full rounded-xl border border-ink-700 bg-ink-850 pl-12 pr-4 text-base text-white placeholder:text-slate-500 focus:border-cyan-glow focus:outline-none" />
            </div>
            <button type="submit" className="btn h-[52px] bg-electric-500 px-6 text-base text-white hover:bg-electric-600">Search</button>
          </form>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-400">Popular:</span>
            {POPULAR.map(([l, to]) => <Link key={to} to={to} className="chip border-ink-800 px-3 py-1.5 text-[13px] text-slate-300 hover:border-cyan-glow hover:text-white">{l}</Link>)}
          </div>
        </div>
      </div>
    </section>
  );
}

function Categories({ cats }: { cats: Category[] }) {
  return (
    <section className="border-t border-ink-800 bg-ink-900">
      <div className="container-sw py-12 sm:py-14">
        <SectionHeader dark title="Shop by category" subtitle={`${cats.length} departments, ${cats.reduce((a, c) => a + (c.product_count ?? 0), 0)} products listed`} link="/categories" linkLabel="All categories" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {cats.map((c) => (
            <Link key={c.id} to={`/categories/${c.slug}`} className="group flex flex-col gap-3 rounded-2xl border border-ink-800 bg-ink-850 p-4 transition hover:border-cyan-glow hover:bg-[#16213A] sm:p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-950 text-electric-400 transition group-hover:text-cyan-glow"><CategoryIcon name={c.icon} className="h-[22px] w-[22px]" /></span>
              <span className="text-sm font-semibold leading-snug text-white sm:text-[15px]">{c.name}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function TrustStrip() {
  const items = [
    [ShieldCheck, 'Honest by design', 'No fake prices, ratings or countdown timers.'],
    [Clock, 'Price-check dates', 'Every price shows when it was last verified.'],
    [BadgeIndianRupee, 'Affiliate disclosure', 'We may earn a commission on qualifying purchases, at no extra cost to you.'],
  ] as const;
  return (
    <section className="border-y border-blue-100 bg-blue-50">
      <div className="container-sw grid gap-5 py-7 md:grid-cols-3">
        {items.map(([Icon, t, d]) => (
          <div key={t} className="flex gap-3">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-electric-700" aria-hidden="true" />
            <p className="text-sm"><strong className="block text-slate-900">{t}</strong><span className="text-slate-600">{d}</span></p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  useMeta('');
  const { data, error, loading, reload } = useApi<{ sections: HomeSectionData[]; categories: Category[] }>('/api/home');
  const s = useSettings();
  const productSections = data?.sections.filter((x) => x.products) ?? [];
  const hasProducts = productSections.some((x) => (x.products?.length ?? 0) > 0);

  return (
    <>
      <Hero />
      {data && <Categories cats={data.categories} />}
      {loading && <div className="container-sw py-12"><GridSkeleton count={4} /></div>}
      {error && <div className="container-sw py-12"><ErrorState message={error.message} onRetry={reload} /></div>}
      {data && !hasProducts && (
        <section className="container-sw py-14">
          <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="flex-1">
              <h2 className="text-2xl font-semibold text-slate-900">Our product picks are on the way</h2>
              <p className="mt-1 text-slate-600">We only list products we have researched, with real prices. Explore the categories or read our guides in the meantime.</p>
            </div>
            <div className="flex flex-wrap gap-2"><Link to="/categories" className="btn-primary">Browse categories <ArrowRight className="h-4 w-4" /></Link><Link to="/guides" className="btn-outline">Buying guides</Link></div>
          </div>
        </section>
      )}
      {data?.sections.map((sec) => {
        if (sec.products && sec.products.length > 0) {
          return (
            <section key={sec.id} className="container-sw pt-12">
              <SectionHeader title={sec.title} subtitle={sec.subtitle} link={sec.link} />
              <ProductGrid products={sec.products} />
            </section>
          );
        }
        if (sec.articles && sec.articles.length > 0) {
          return (
            <section key={sec.id} className="container-sw pt-14">
              <SectionHeader title={sec.title} subtitle={sec.subtitle} link={sec.link} />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{sec.articles.map((a) => <ArticleCard key={a.id} a={a} />)}</div>
            </section>
          );
        }
        return null;
      })}
      {s.newsletter_url && (
        <section className="container-sw pt-14">
          <div className="flex flex-col items-start gap-4 rounded-3xl bg-ink-950 p-7 text-white sm:flex-row sm:items-center sm:p-10">
            <div className="flex-1"><h2 className="text-2xl font-semibold">Get new picks and guides by email</h2><p className="mt-1 text-slate-400">No spam. Unsubscribe any time.</p></div>
            <a href={s.newsletter_url} target="_blank" rel="noopener noreferrer" className="btn-cyan">Subscribe</a>
          </div>
        </section>
      )}
      <div className="pt-14"><TrustStrip /></div>
    </>
  );
}
