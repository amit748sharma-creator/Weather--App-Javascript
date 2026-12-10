import { Link, useParams } from 'react-router';
import type { Category, Subcategory } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { CategoryIcon } from '../lib/icons';
import { Breadcrumbs, ErrorState } from '../components/ui';
import { ProductBrowser } from '../components/ProductBrowser';
import NotFound from './NotFound';

export default function CategoryPage() {
  const { slug = '', sub } = useParams();
  const { data, error, loading, reload } = useApi<{ category: Category; subcategory?: Subcategory }>(`/api/categories/${encodeURIComponent(slug)}${sub ? '/' + encodeURIComponent(sub) : ''}`);
  const cat = data?.category;
  const subcat = data?.subcategory;
  useMeta(subcat ? `${subcat.name} — ${cat?.name}` : cat?.name ?? 'Category', subcat?.description || cat?.description);

  if (error?.status === 404) return <NotFound />;
  return (
    <>
      <div className="border-b border-ink-800 bg-ink-950 text-white">
        <div className="container-sw py-8 sm:py-10">
          <div className="[&_a]:text-slate-400 [&_a:hover]:text-white [&_span]:text-slate-200">
            <Breadcrumbs items={[{ label: 'Categories', to: '/categories' }, ...(cat ? (subcat ? [{ label: cat.name, to: `/categories/${cat.slug}` }, { label: subcat.name }] : [{ label: cat.name }]) : [])]} />
          </div>
          {loading && !data && <div className="skeleton h-10 w-64 bg-ink-800" />}
          {cat && (
            <div className="flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-blue-950 text-cyan-glow"><CategoryIcon name={subcat?.icon || cat.icon} className="h-7 w-7" /></span>
              <div className="min-w-0">
                <h1 className="text-3xl font-bold sm:text-4xl">{subcat ? subcat.name : cat.name}</h1>
                <p className="mt-1 text-slate-300">{subcat ? subcat.description || `${subcat.name} in ${cat.name}` : cat.description}</p>
              </div>
            </div>
          )}
          {cat && !subcat && cat.subcategories.length > 0 && (
            <nav aria-label="Subcategories" className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <ul className="flex gap-2 pb-1 sm:flex-wrap">
                {cat.subcategories.map((s) => (
                  <li key={s.id} className="shrink-0"><Link to={`/categories/${cat.slug}/${s.slug}`} className="chip min-h-9 border-ink-700 bg-ink-850 text-slate-200 hover:border-cyan-glow hover:text-white">{s.name}{s.product_count ? <span className="ml-1.5 text-slate-500">{s.product_count}</span> : null}</Link></li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </div>
      <div className="container-sw py-8">
        {error && <ErrorState message={error.message} onRetry={reload} />}
        {cat && (
          <ProductBrowser key={`${slug}/${sub ?? ''}`} category={cat.slug} subcategory={subcat?.slug}
            emptyTitle={`No ${subcat ? subcat.name.toLowerCase() : 'products'} listed yet`}
            emptyMessage="We only add products after researching them. Check back soon or explore another category." />
        )}
      </div>
    </>
  );
}
