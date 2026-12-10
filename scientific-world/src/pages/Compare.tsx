import { Link } from 'react-router';
import { ExternalLink, X } from 'lucide-react';
import type { ProductDetail } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { compare, useIds } from '../lib/store';
import { Breadcrumbs, EmptyState, ErrorState, PageHeader, Price } from '../components/ui';
import { ProductImage } from '../components/ProductCard';
import { AffiliateNote } from '../components/Disclosure';

const NA = <span className="text-slate-400" title="Not available">—</span>;

export default function Compare() {
  useMeta('Compare products');
  const ids = useIds('sw_compare');
  const { data, error, loading, reload } = useApi<{ items: ProductDetail[] }>(ids.length ? `/api/compare?ids=${ids.join(',')}` : null);
  const items = data?.items ?? [];
  const specKeys = [...new Set(items.flatMap((p) => p.specs.map((s) => s.key)))];
  const cols = `minmax(130px, 160px) repeat(${Math.max(items.length, 1)}, minmax(180px, 1fr))`;

  const Row = ({ label, render }: { label: string; render: (p: ProductDetail) => React.ReactNode }) => (
    <div role="row" className="grid border-b border-slate-100" style={{ gridTemplateColumns: cols }}>
      <div role="rowheader" className="sticky left-0 z-10 bg-slate-50 px-3 py-3 text-sm font-medium text-slate-600">{label}</div>
      {items.map((p) => <div role="cell" key={p.id} className="break-words px-3 py-3 text-sm text-slate-800">{render(p)}</div>)}
    </div>
  );
  const listCell = (l: string[]) => (l.length ? <ul className="list-disc space-y-1 pl-4">{l.map((x, i) => <li key={i}>{x}</li>)}</ul> : NA);

  return (
    <>
      <PageHeader title="Compare products" subtitle="Compare up to four products side by side. Only information we actually have is shown — missing details are marked with a dash.">
        <Breadcrumbs items={[{ label: 'Compare' }]} />
      </PageHeader>
      <div className="container-sw py-8">
        {ids.length === 0 && <EmptyState title="Nothing to compare yet" message="Tap the compare icon on any product card to add it here. You can compare up to 4 products." action={<Link to="/products" className="btn-primary">Browse products</Link>} />}
        {loading && <div className="skeleton h-96" />}
        {error && <ErrorState message={error.message} onRetry={reload} />}
        {items.length > 0 && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600">{items.length} of 4 products. Scroll sideways on small screens.</p>
              <button type="button" className="btn-outline" onClick={() => compare.clear()}>Clear all</button>
            </div>
            <div className="card overflow-x-auto" role="table" aria-label="Product comparison">
              <div className="min-w-fit">
                <div role="row" className="grid border-b border-slate-200" style={{ gridTemplateColumns: cols }}>
                  <div role="columnheader" className="sticky left-0 z-10 bg-white px-3 py-3"><span className="sr-only">Attribute</span></div>
                  {items.map((p) => (
                    <div role="columnheader" key={p.id} className="relative px-3 py-3">
                      <button type="button" onClick={() => compare.remove(p.id)} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-red-600" aria-label={`Remove ${p.name}`}><X className="h-4 w-4" /></button>
                      <ProductImage src={p.image_url} alt={p.image_alt} icon={p.category_icon} className="mb-2 aspect-square w-full max-w-[140px] rounded-xl p-2" />
                      <Link to={`/products/${p.slug}`} className="block pr-8 text-sm font-semibold text-slate-900 hover:text-electric-700">{p.name}</Link>
                    </div>
                  ))}
                </div>
                <Row label="Price" render={(p) => <Price price={p.price_paise} original={p.original_price_paise} verifiedAt={p.price_verified_at} />} />
                <Row label="Brand" render={(p) => p.brand || NA} />
                <Row label="Merchant" render={(p) => p.merchant || NA} />
                <Row label="Category" render={(p) => p.subcategory_name || p.category_name || NA} />
                {specKeys.map((k) => <Row key={k} label={k} render={(p) => p.specs.find((s) => s.key === k)?.value || NA} />)}
                <Row label="Key features" render={(p) => listCell(p.features)} />
                <Row label="Pros" render={(p) => listCell(p.pros)} />
                <Row label="Cons" render={(p) => listCell(p.cons)} />
                <Row label="Buy" render={(p) => p.has_affiliate_url
                  ? <a href={`/go/${p.slug}`} target="_blank" rel="sponsored nofollow noopener" className="btn-primary w-full">Check price <ExternalLink className="h-3.5 w-3.5" /></a>
                  : NA} />
              </div>
            </div>
            <div className="mt-4"><AffiliateNote compact /></div>
          </>
        )}
      </div>
    </>
  );
}
