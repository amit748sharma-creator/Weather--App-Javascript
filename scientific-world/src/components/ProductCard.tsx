import { Link } from 'react-router';
import { useState } from 'react';
import { Heart, GitCompareArrows, ExternalLink } from 'lucide-react';
import type { ProductSummary } from '../../shared/types';
import { CategoryIcon } from '../lib/icons';
import { compare, useIds, wishlist } from '../lib/store';
import { Price } from './ui';

export function ProductImage({ src, alt, icon, className = '' }: { src: string; alt: string; icon?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`grid place-items-center bg-gradient-to-br from-blue-50 to-cyan-50 text-electric-500 ${className}`} role="img" aria-label={`${alt} (image not available)`}>
        <CategoryIcon name={icon} className="h-12 w-12 opacity-80" />
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`bg-white object-contain ${className}`} />;
}

export function ProductCard({ p }: { p: ProductSummary }) {
  const wl = useIds('sw_wishlist');
  const cmp = useIds('sw_compare');
  const inWl = wl.includes(p.id);
  const inCmp = cmp.includes(p.id);
  const [full, setFull] = useState(false);
  return (
    <article className="card group relative flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-electric-400 hover:shadow-lg hover:shadow-slate-900/5">
      <Link to={`/products/${p.slug}`} className="relative block" tabIndex={-1} aria-hidden="true">
        <ProductImage src={p.image_url} alt={p.image_alt} icon={p.category_icon} className="aspect-[4/3] w-full p-3" />
        <span className="absolute left-2 top-2 flex flex-wrap gap-1">
          {p.is_editors_choice && <span className="chip border-amber-200 bg-amber-50 text-amber-800">Editor’s choice</span>}
          {p.is_best_deal && <span className="chip border-emerald-200 bg-emerald-50 text-emerald-800">Deal</span>}
        </span>
      </Link>
      <div className="absolute right-2 top-2 flex flex-col gap-1.5">
        <button type="button" onClick={() => wishlist.toggle(p.id)} aria-pressed={inWl} aria-label={inWl ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
          className={`grid h-10 w-10 place-items-center rounded-full border bg-white/95 shadow-sm transition ${inWl ? 'border-rose-200 text-rose-600' : 'border-slate-200 text-slate-500 hover:text-rose-600'}`}>
          <Heart className="h-[18px] w-[18px]" fill={inWl ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={() => { if (!compare.toggle(p.id)) { setFull(true); setTimeout(() => setFull(false), 2500); } }} aria-pressed={inCmp}
          aria-label={inCmp ? `Remove ${p.name} from comparison` : `Add ${p.name} to comparison`}
          className={`grid h-10 w-10 place-items-center rounded-full border bg-white/95 shadow-sm transition ${inCmp ? 'border-electric-400 text-electric-700' : 'border-slate-200 text-slate-500 hover:text-electric-700'}`}>
          <GitCompareArrows className="h-[18px] w-[18px]" />
        </button>
      </div>
      {full && <p role="status" className="absolute inset-x-2 top-24 rounded-lg bg-ink-950 px-3 py-2 text-xs text-white">You can compare up to 4 products.</p>}
      <div className="flex flex-1 flex-col gap-2 border-t border-slate-100 p-4">
        <p className="text-xs font-medium text-slate-500">{[p.brand, p.merchant].filter(Boolean).join(' · ') || p.category_name}</p>
        <h3 className="font-sans text-[15px] font-semibold leading-snug text-slate-900">
          <Link to={`/products/${p.slug}`} className="hover:text-electric-700">{p.name}</Link>
        </h3>
        {p.features.length > 0 && (
          <ul className="space-y-0.5 text-[13px] text-slate-600">
            {p.features.slice(0, 2).map((f, i) => <li key={i} className="line-clamp-1">• {f}</li>)}
          </ul>
        )}
        <div className="mt-auto pt-1"><Price price={p.price_paise} original={p.original_price_paise} verifiedAt={p.price_verified_at} /></div>
        <div className="flex gap-2 pt-1">
          <Link to={`/products/${p.slug}`} className="btn-outline flex-1 px-2">Details</Link>
          {p.has_affiliate_url && (
            <a href={`/go/${p.slug}`} target="_blank" rel="sponsored nofollow noopener" className="btn-primary flex-1 px-2" aria-label={`Check price of ${p.name} at ${p.merchant || 'retailer'} (opens in a new tab, affiliate link)`}>
              Check price <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
      {products.map((p) => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}
