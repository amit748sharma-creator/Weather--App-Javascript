import { useSearchParams, Link } from 'react-router';
import { useState, type FormEvent } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { Paged, ProductFacets, ProductSummary } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { qs } from '../lib/api';
import { ProductGrid } from './ProductCard';
import { SearchBox } from './SearchBox';
import { EmptyState, ErrorState, GridSkeleton, Pagination } from './ui';

const SORTS = [
  ['relevance', 'Best match'], ['newest', 'Newest'], ['popular', 'Most popular'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['featured', 'Featured first'],
] as const;

interface Props { category?: string; subcategory?: string; flag?: string; defaultSort?: string; emptyTitle?: string; emptyMessage?: string; showSearch?: boolean }

export function ProductBrowser({ category, subcategory, flag, defaultSort = 'newest', emptyTitle, emptyMessage, showSearch = false }: Props) {
  const [sp, setSp] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const get = (k: string) => sp.get(k) || '';
  const sort = get('sort') || defaultSort;
  const page = Math.max(1, Number(get('page')) || 1);
  const brands = get('brand').split(',').filter(Boolean);
  const merchants = get('merchant').split(',').filter(Boolean);
  const path = `/api/products${qs({ q: get('q'), category, subcategory, flag, brand: get('brand'), merchant: get('merchant'), min: get('min'), max: get('max'), sort, page, limit: 24, facets: 1 })}`;
  const { data, error, loading, reload } = useApi<Paged<ProductSummary> & { facets: ProductFacets; relaxed?: boolean; did_you_mean?: string | null }>(path, { keepPrevious: true });

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
    if (!('page' in changes)) next.delete('page');
    setSp(next, { replace: false });
  };
  const toggleIn = (key: 'brand' | 'merchant', list: string[], val: string) => update({ [key]: (list.includes(val) ? list.filter((x) => x !== val) : [...list, val]).join(',') || null });
  const activeCount = brands.length + merchants.length + (get('min') ? 1 : 0) + (get('max') ? 1 : 0);
  const onPrice = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    update({ min: String(f.get('min') || '') || null, max: String(f.get('max') || '') || null });
  };

  const facets = data?.facets;
  const filters = (
    <div className="space-y-6">
      <form onSubmit={onPrice} key={`${get('min')}-${get('max')}`}>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Price (₹)</legend>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="pmin">Minimum price</label>
            <input id="pmin" name="min" type="number" inputMode="numeric" min={0} defaultValue={get('min')} placeholder="Min" className="input" />
            <span className="text-slate-400">–</span>
            <label className="sr-only" htmlFor="pmax">Maximum price</label>
            <input id="pmax" name="max" type="number" inputMode="numeric" min={0} defaultValue={get('max')} placeholder="Max" className="input" />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[500, 1000, 5000, 20000].map((v) => (
              <button key={v} type="button" onClick={() => update({ min: null, max: String(v) })} className={`chip min-h-9 ${get('max') === String(v) ? 'border-electric-500 bg-blue-50 text-electric-700' : 'border-slate-300 text-slate-600 hover:border-electric-500'}`}>Under ₹{v.toLocaleString('en-IN')}</button>
            ))}
          </div>
          <button type="submit" className="btn-outline mt-3 w-full">Apply price</button>
          <p className="mt-2 text-xs text-slate-500">Products without a verified price are hidden when a price filter is set.</p>
        </fieldset>
      </form>
      {facets && facets.brands.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Brand</legend>
          <div className="max-h-56 space-y-1 overflow-y-auto">
            {facets.brands.map((b) => (
              <label key={b} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4 accent-electric-600" checked={brands.includes(b)} onChange={() => toggleIn('brand', brands, b)} /> {b}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {facets && facets.merchants.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Merchant</legend>
          <div className="space-y-1">
            {facets.merchants.map((m) => (
              <label key={m} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4 accent-electric-600" checked={merchants.includes(m)} onChange={() => toggleIn('merchant', merchants, m)} /> {m}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {activeCount > 0 && <button type="button" onClick={() => update({ brand: null, merchant: null, min: null, max: null })} className="text-sm font-semibold text-electric-700 hover:underline">Clear all filters</button>}
    </div>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="hidden lg:block" aria-label="Filters">{filters}</aside>
      <div className="min-w-0">
        {showSearch && (
          <SearchBox key={get('q')} id="sq" initialValue={get('q')} showIcon={false} formClassName="mb-4 flex gap-2" placeholder="Search products, brands, categories…" inputClassName="input">
            <button className="btn-primary">Search</button>
          </SearchBox>
        )}
        {showSearch && data?.did_you_mean && (
          <p className="mb-3 text-sm text-slate-600">
            Did you mean <Link to={`/search?q=${encodeURIComponent(data.did_you_mean)}`} className="font-semibold text-electric-700 underline">{data.did_you_mean}</Link>?
          </p>
        )}
        {showSearch && data?.relaxed && data.items.length > 0 && (
          <p className="mb-3 text-sm text-slate-600">No exact match for every word, so these are the closest products.</p>
        )}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-outline lg:hidden" onClick={() => setFiltersOpen(true)} aria-expanded={filtersOpen}>
            <SlidersHorizontal className="h-4 w-4" /> Filters{activeCount ? ` (${activeCount})` : ''}
          </button>
          <p className="mr-auto text-sm text-slate-600" aria-live="polite">{data ? `${data.total} product${data.total === 1 ? '' : 's'}` : ' '}</p>
          <label htmlFor="sort" className="sr-only">Sort by</label>
          <select id="sort" value={sort} onChange={(e) => update({ sort: e.target.value })} className="input w-auto min-w-0 pr-8">
            {SORTS.filter(([v]) => v !== 'relevance' || get('q')).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {loading && !data && <GridSkeleton />}
        {error && <ErrorState message={error.message} onRetry={reload} />}
        {data && data.items.length === 0 && (
          <EmptyState
            title={activeCount || get('q') ? 'No products match your filters' : emptyTitle ?? 'No products here yet'}
            message={activeCount || get('q') ? 'Try removing a filter or searching for something else.' : emptyMessage ?? 'We only list products we have researched. Check back soon, or explore other categories.'}
            action={activeCount ? <button type="button" className="btn-outline" onClick={() => update({ brand: null, merchant: null, min: null, max: null })}>Clear filters</button> : <Link to="/categories" className="btn-primary">Browse categories</Link>}
          />
        )}
        {data && data.items.length > 0 && <div className={loading ? 'opacity-60 transition' : ''}><ProductGrid products={data.items} /></div>}
        {data && <Pagination page={data.page} total={data.total} pageSize={data.page_size} onPage={(p) => { update({ page: String(p) }); window.scrollTo({ top: 0 }); }} />}
      </div>
      {filtersOpen && (
        <div role="dialog" aria-modal="true" aria-label="Filters" className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-black/50" aria-label="Close filters" onClick={() => setFiltersOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Filters</h2>
              <button type="button" onClick={() => setFiltersOpen(false)} className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200" aria-label="Close filters"><X className="h-5 w-5" /></button>
            </div>
            {filters}
            <button type="button" className="btn-primary mt-6 w-full" onClick={() => setFiltersOpen(false)}>Show {data?.total ?? ''} results</button>
          </div>
        </div>
      )}
    </div>
  );
}
