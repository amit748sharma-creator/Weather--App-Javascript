import { useSearchParams } from 'react-router';
import type { ArticleSummary, Paged } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { qs } from '../lib/api';
import { ArticleCard } from '../components/ArticleCard';
import { Breadcrumbs, EmptyState, ErrorState, PageHeader, Pagination } from '../components/ui';

const CFG = {
  guide: ['Buying guides', 'Research-based guides to help you choose the right product for your budget.'],
  review: ['Product reviews', 'In-depth reviews written by the Scientific World team.'],
  blog: ['Blog & articles', 'Science, space, technology and discovery.'],
} as const;

export default function Articles({ type }: { type: keyof typeof CFG }) {
  const [title, subtitle] = CFG[type];
  useMeta(title, subtitle);
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const category = sp.get('category') || '';
  const { data, error, loading, reload } = useApi<Paged<ArticleSummary>>(`/api/articles${qs({ type, page, category, limit: 12 })}`);
  const { data: cats } = useApi<{ id: number; slug: string; name: string }[]>('/api/article-categories');
  return (
    <>
      <PageHeader title={title} subtitle={subtitle}><Breadcrumbs items={[{ label: title }]} /></PageHeader>
      <div className="container-sw py-8">
        {cats && cats.length > 0 && (
          <div className="-mx-4 mb-6 overflow-x-auto px-4">
            <div className="flex gap-2 pb-1">
              {[{ slug: '', name: 'All' }, ...cats].map((c) => (
                <button key={c.slug} type="button" onClick={() => setSp(c.slug ? { category: c.slug } : {})} aria-pressed={category === c.slug}
                  className={`chip min-h-9 shrink-0 ${category === c.slug ? 'border-neutral-950 bg-neutral-950 text-white' : 'border-neutral-300 bg-white text-neutral-700 hover:border-neutral-900'}`}>{c.name}</button>
              ))}
            </div>
          </div>
        )}
        {loading && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton h-72" />)}</div>}
        {error && <ErrorState message={error.message} onRetry={reload} />}
        {data && data.items.length === 0 && <EmptyState title={`No ${title.toLowerCase()} published yet`} message="We are working on honest, well-researched content. Please check back soon." />}
        {data && data.items.length > 0 && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.items.map((a) => <ArticleCard key={a.id} a={a} />)}</div>}
        {data && <Pagination page={data.page} total={data.total} pageSize={data.page_size} onPage={(p) => setSp({ ...(category ? { category } : {}), page: String(p) })} />}
      </div>
    </>
  );
}
