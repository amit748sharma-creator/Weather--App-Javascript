import { Link, useParams } from 'react-router';
import { useEffect, useState } from 'react';
import { Check, ExternalLink, GitCompareArrows, Heart, Minus, Star } from 'lucide-react';
import type { ProductDetail, ProductSummary } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { compare, recent, useIds, wishlist } from '../lib/store';
import { renderMarkdown } from '../../shared/markdown';
import { formatDate } from '../../shared/format';
import { Breadcrumbs, ErrorState, Price, SectionHeader } from '../components/ui';
import { ProductGrid, ProductImage } from '../components/ProductCard';
import { AffiliateNote } from '../components/Disclosure';
import NotFound from './NotFound';

const AVAIL: Record<string, [string, string]> = {
  in_stock: ['In stock when last checked', 'text-emerald-700'],
  out_of_stock: ['Out of stock when last checked', 'text-red-700'],
  preorder: ['Pre-order when last checked', 'text-amber-700'],
};

function Gallery({ p }: { p: ProductDetail }) {
  const images = [p.image_url, ...p.images].filter(Boolean);
  const [idx, setIdx] = useState(0);
  const current = images[idx] ?? '';
  return (
    <div>
      <div className="card overflow-hidden">
        <ProductImage src={current} alt={p.image_alt} icon={p.category_icon} className="aspect-square w-full p-6" />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((src, i) => (
            <li key={src + i} className="shrink-0">
              <button type="button" onClick={() => setIdx(i)} aria-label={`Show image ${i + 1}`} aria-current={i === idx}
                className={`h-16 w-16 overflow-hidden rounded-xl border-2 bg-white p-1 ${i === idx ? 'border-electric-500' : 'border-slate-200'}`}>
                <img src={src} alt="" loading="lazy" className="h-full w-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function List({ items, kind }: { items: string[]; kind: 'pro' | 'con' | 'feature' }) {
  const Icon = kind === 'con' ? Minus : Check;
  const color = kind === 'pro' ? 'text-emerald-600' : kind === 'con' ? 'text-red-600' : 'text-electric-600';
  return (
    <ul className="space-y-2">
      {items.map((t, i) => <li key={i} className="flex gap-2 text-[15px] text-slate-700"><Icon className={`mt-0.5 h-5 w-5 shrink-0 ${color}`} aria-hidden="true" />{t}</li>)}
    </ul>
  );
}

export default function ProductPage() {
  const { slug = '' } = useParams();
  const { data, error, loading, reload } = useApi<{ product: ProductDetail; similar: ProductSummary[]; related: ProductSummary[] }>(`/api/products/${encodeURIComponent(slug)}`);
  const p = data?.product;
  useMeta(p?.seo_title || p?.name || 'Product', p?.seo_description || p?.short_description);
  const wl = useIds('sw_wishlist');
  const cmp = useIds('sw_compare');
  const [cmpMsg, setCmpMsg] = useState('');
  useEffect(() => { if (p) recent.add(p.id); }, [p]);

  const recentIds = useIds('sw_recent').filter((id) => id !== p?.id).slice(0, 4);
  const { data: recentData } = useApi<{ items: ProductSummary[] }>(recentIds.length ? `/api/products?ids=${recentIds.join(',')}&limit=4` : null);

  if (error?.status === 404) return <NotFound />;
  if (error) return <div className="container-sw py-12"><ErrorState message={error.message} onRetry={reload} /></div>;
  if (loading || !p) {
    return (
      <div className="container-sw grid gap-8 py-10 md:grid-cols-2" aria-busy="true">
        <div className="skeleton aspect-square" />
        <div className="space-y-4"><div className="skeleton h-4 w-1/3" /><div className="skeleton h-9 w-4/5" /><div className="skeleton h-8 w-1/3" /><div className="skeleton h-24" /></div>
      </div>
    );
  }
  const inWl = wl.includes(p.id);
  const inCmp = cmp.includes(p.id);
  const avail = AVAIL[p.availability];

  return (
    <div className="container-sw py-6 sm:py-8">
      <Breadcrumbs items={[
        ...(p.category_slug ? [{ label: p.category_name!, to: `/categories/${p.category_slug}` }] : []),
        ...(p.subcategory_slug && p.category_slug ? [{ label: p.subcategory_name!, to: `/categories/${p.category_slug}/${p.subcategory_slug}` }] : []),
        { label: p.name },
      ]} />
      <div className="grid gap-8 md:grid-cols-2 lg:gap-12">
        <Gallery p={p} />
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{[p.brand, p.merchant && `Sold by ${p.merchant}`].filter(Boolean).join(' · ')}</p>
          <h1 className="mt-1 text-[28px] font-bold leading-tight text-slate-900 sm:text-4xl">{p.name}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.is_editors_choice && <span className="chip border-amber-200 bg-amber-50 text-amber-800">Editor’s choice</span>}
            {p.is_best_deal && <span className="chip border-emerald-200 bg-emerald-50 text-emerald-800">Best deal</span>}
            {p.is_trending && <span className="chip border-blue-200 bg-blue-50 text-blue-800">Trending</span>}
          </div>
          {p.rating !== null && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-700">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
              <strong>{p.rating.toFixed(1)}</strong> / 5 from {p.rating_count?.toLocaleString('en-IN')} ratings on {p.rating_source}
            </p>
          )}
          {p.short_description && <p className="mt-4 text-base leading-relaxed text-slate-700">{p.short_description}</p>}
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
            <Price price={p.price_paise} original={p.original_price_paise} verifiedAt={p.price_verified_at} size="lg" />
            {avail && <p className={`mt-2 text-sm font-medium ${avail[1]}`}>{avail[0]}{p.price_verified_at ? ` (${formatDate(p.price_verified_at)})` : ''}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {p.has_affiliate_url ? (
                <a href={`/go/${p.slug}`} target="_blank" rel="sponsored nofollow noopener" className="btn-primary w-full py-3 text-center text-base leading-snug">
                  Check latest price{p.merchant ? ` on ${p.merchant}` : ''} <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : <p className="w-full rounded-xl bg-slate-50 p-3 text-sm text-slate-600">A buying link is not available for this product yet.</p>}
              <button type="button" onClick={() => wishlist.toggle(p.id)} aria-pressed={inWl} className="btn-outline flex-1">
                <Heart className={`h-4 w-4 ${inWl ? 'fill-rose-500 text-rose-500' : ''}`} aria-hidden="true" /> {inWl ? 'Saved' : 'Save'}
              </button>
              <button type="button" aria-pressed={inCmp} className="btn-outline flex-1" onClick={() => { if (!compare.toggle(p.id)) setCmpMsg('You can compare up to 4 products. Remove one first.'); else setCmpMsg(''); }}>
                <GitCompareArrows className="h-4 w-4" aria-hidden="true" /> {inCmp ? 'In comparison' : 'Compare'}
              </button>
            </div>
            {cmpMsg && <p role="status" className="mt-2 text-sm text-amber-700">{cmpMsg} <Link to="/compare" className="underline">Open comparison</Link></p>}
            <div className="mt-4"><AffiliateNote compact /></div>
          </div>
          {p.features.length > 0 && (
            <section className="mt-6" aria-labelledby="kf">
              <h2 id="kf" className="mb-3 text-lg font-semibold">Key features</h2>
              <List items={p.features} kind="feature" />
            </section>
          )}
        </div>
      </div>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-10">
          {(p.pros.length > 0 || p.cons.length > 0) && (
            <section aria-labelledby="pc" className="grid gap-4 sm:grid-cols-2">
              <h2 id="pc" className="sr-only">Pros and cons</h2>
              {p.pros.length > 0 && <div className="card p-5"><h3 className="mb-3 font-sans text-base font-semibold text-emerald-800">What we like</h3><List items={p.pros} kind="pro" /></div>}
              {p.cons.length > 0 && <div className="card p-5"><h3 className="mb-3 font-sans text-base font-semibold text-red-800">Keep in mind</h3><List items={p.cons} kind="con" /></div>}
            </section>
          )}
          {p.description && (
            <section aria-labelledby="desc">
              <h2 id="desc" className="mb-2 text-2xl font-semibold">About this product</h2>
              <div className="prose-sw" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.description) }} />
            </section>
          )}
        </div>
        {p.specs.length > 0 && (
          <section aria-labelledby="specs" className="min-w-0">
            <h2 id="specs" className="mb-3 text-2xl font-semibold">Specifications</h2>
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {p.specs.map((s, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-0">
                      <th scope="row" className="w-2/5 bg-slate-50 px-4 py-3 text-left align-top font-medium text-slate-600">{s.key}</th>
                      <td className="break-words px-4 py-3 text-slate-900">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-500">Specifications as listed by the manufacturer or retailer. Last updated {formatDate(p.updated_at)}.</p>
          </section>
        )}
      </div>

      {data.similar.length > 0 && <section className="mt-14"><SectionHeader title="Similar products" link={p.subcategory_slug ? `/categories/${p.category_slug}/${p.subcategory_slug}` : undefined} /><ProductGrid products={data.similar.slice(0, 4)} /></section>}
      {data.related.length > 0 && <section className="mt-14"><SectionHeader title={`More in ${p.category_name}`} link={`/categories/${p.category_slug}`} /><ProductGrid products={data.related.slice(0, 4)} /></section>}
      {recentData && recentData.items.length > 0 && <section className="mt-14"><SectionHeader title="Recently viewed" /><ProductGrid products={recentData.items} /></section>}
    </div>
  );
}
