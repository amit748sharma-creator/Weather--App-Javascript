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
      <div className={`grid place-items-center bg-neutral-100 text-neutral-400 ${className}`} role="img" aria-label={`${alt} (image not available)`}>
        <CategoryIcon name={icon} className="h-12 w-12 opacity-80" />
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`bg-neutral-100 object-contain ${className}`} />;
}

export function ProductCard({ p }: { p: ProductSummary }) {
  const wl = useIds('sw_wishlist');
  const cmp = useIds('sw_compare');
  const inWl = wl.includes(p.id);
  const inCmp = cmp.includes(p.id);
  const [full, setFull] = useState(false);
  return (
    <article className="group relative flex min-w-0 flex-col">
      <Link to={`/products/${p.slug}`} className="relative block overflow-hidden rounded-2xl" tabIndex={-1} aria-hidden="true">
        <ProductImage src={p.image_url} alt={p.image_alt} icon={p.category_icon} className="aspect-square w-full p-4 transition duration-300 group-hover:scale-[1.03]" />
        <span className="absolute left-2 top-2 flex max-w-[60%] flex-wrap gap-1">
          {p.is_editors_choice && <span className="chip border-amber-200 bg-amber-50 text-amber-800">Editor’s choice</span>}
          {p.is_best_deal && <span className="chip border-emerald-200 bg-emerald-50 text-emerald-800">Deal</span>}
        </span>
      </Link>
      <div className="absolute right-2 top-2 flex flex-col gap-1.5">
        <button type="button" onClick={() => wishlist.toggle(p.id)} aria-pressed={inWl} aria-label={inWl ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
          className={`grid h-10 w-10 place-items-center rounded-full bg-white shadow-sm transition ${inWl ? 'text-rose-600' : 'text-neutral-700 hover:text-rose-600'}`}>
          <Heart className="h-[18px] w-[18px]" fill={inWl ? 'currentColor' : 'none'} />
        </button>
        <button type="button" onClick={() => { if (!compare.toggle(p.id)) { setFull(true); setTimeout(() => setFull(false), 2500); } }} aria-pressed={inCmp}
          aria-label={inCmp ? `Remove ${p.name} from comparison` : `Add ${p.name} to comparison`}
          className={`grid h-10 w-10 place-items-center rounded-full bg-white shadow-sm transition ${inCmp ? 'bg-neutral-950 text-white' : 'text-neutral-700 hover:text-neutral-950'}`}>
          <GitCompareArrows className="h-[18px] w-[18px]" />
        </button>
      </div>
      {full && <p role="status" className="absolute inset-x-2 top-24 rounded-lg bg-ink-950 px-3 py-2 text-xs text-white">You can compare up to 4 products.</p>}
      <div className="flex flex-1 flex-col gap-1.5 px-1 pt-3">
        <p className="truncate text-xs font-medium text-neutral-500">{[p.brand, p.merchant].filter(Boolean).join(' · ') || p.category_name}</p>
        <h3 className="line-clamp-2 font-sans text-sm font-semibold leading-snug text-neutral-950 sm:text-[15px]">
          <Link to={`/products/${p.slug}`} className="hover:underline">{p.name}</Link>
        </h3>
        {p.features.length > 0 && (
          <ul className="hidden space-y-0.5 text-[13px] text-neutral-500 sm:block">
            {p.features.slice(0, 2).map((f, i) => <li key={i} className="line-clamp-1">• {f}</li>)}
          </ul>
        )}
        <div className="mt-auto pt-1"><Price price={p.price_paise} original={p.original_price_paise} verifiedAt={p.price_verified_at} /></div>
        <div className="flex gap-2 pt-1.5">
          <Link to={`/products/${p.slug}`} className={`btn-outline flex-1 px-2 ${p.has_affiliate_url ? 'hidden' : ''}`}>Details</Link>
          {p.has_affiliate_url && (
            <a href={`/go/${p.slug}`} target="_blank" rel="sponsored nofollow noopener" className="btn-primary min-h-10 flex-1 px-2 text-[13px] sm:min-h-11 sm:text-sm" aria-label={`Check price of ${p.name} at ${p.merchant || 'retailer'} (opens in a new tab, affiliate link)`}>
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
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
      {products.map((p) => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}
