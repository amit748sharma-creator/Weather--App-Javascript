import { Link } from 'react-router';
import type { Category } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { CategoryArt } from '../components/CategoryArt';
import { Breadcrumbs, ErrorState, PageHeader } from '../components/ui';

export default function Categories() {
  useMeta('All categories', 'Browse every Scientific World category.');
  const { data, error, loading, reload } = useApi<Category[]>('/api/categories');
  return (
    <>
      <PageHeader title="All categories" subtitle="Ten departments and more than 150 subcategories — from telescopes to gaming chairs.">
        <Breadcrumbs items={[{ label: 'Categories' }]} />
      </PageHeader>
      <div className="container-sw py-8">
        {loading && <div className="grid gap-4 md:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-48" />)}</div>}
        {error && <ErrorState message={error.message} onRetry={reload} />}
        <div className="grid gap-4 md:grid-cols-2">
          {data?.map((c) => (
            <section key={c.id} className="card p-5 sm:p-6" aria-labelledby={`cat-${c.id}`}>
              <div className="flex items-start gap-4">
                <Link to={`/categories/${c.slug}`} className="group w-24 shrink-0 sm:w-28" tabIndex={-1} aria-hidden="true"><CategoryArt slug={c.slug} icon={c.icon} imageUrl={c.image_url} /></Link>
                <div className="min-w-0 flex-1">
                  <h2 id={`cat-${c.id}`} className="text-xl font-semibold"><Link to={`/categories/${c.slug}`} className="hover:text-electric-700">{c.name}</Link></h2>
                  <p className="mt-1 text-sm text-slate-600">{c.description}</p>
                  <p className="mt-1 text-xs text-slate-500">{c.product_count ?? 0} products</p>
                </div>
              </div>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {c.subcategories.map((s) => (
                  <li key={s.id}><Link to={`/categories/${c.slug}/${s.slug}`} className="chip min-h-8 border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-900 hover:text-neutral-950">{s.name}</Link></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
