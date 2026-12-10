import { useParams } from 'react-router';
import { useMemo } from 'react';
import type { ArticleDetail } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { renderMarkdown } from '../../shared/markdown';
import { formatDate, readingTime } from '../../shared/format';
import { Breadcrumbs, ErrorState, SectionHeader } from '../components/ui';
import { ProductGrid } from '../components/ProductCard';
import { AffiliateNote } from '../components/Disclosure';
import NotFound from './NotFound';

const SECTION = { guide: ['Buying guides', '/guides'], review: ['Reviews', '/reviews'], blog: ['Blog', '/blog'] } as const;

export default function ArticlePage({ type }: { type: keyof typeof SECTION }) {
  const { slug = '' } = useParams();
  const { data: a, error, loading, reload } = useApi<ArticleDetail>(`/api/articles/${encodeURIComponent(slug)}`);
  useMeta(a?.seo_title || a?.title || 'Article', a?.seo_description || a?.excerpt);
  const html = useMemo(() => (a ? renderMarkdown(a.content) : ''), [a]);
  if (error?.status === 404 || (a && a.type !== type)) return <NotFound />;
  if (error) return <div className="container-sw py-12"><ErrorState message={error.message} onRetry={reload} /></div>;
  if (loading || !a) return <div className="container-sw max-w-3xl space-y-4 py-12"><div className="skeleton h-10 w-3/4" /><div className="skeleton h-64" /></div>;
  const [label, to] = SECTION[type];
  return (
    <article className="pb-6">
      <header className="border-b border-slate-200 bg-white">
        <div className="container-sw max-w-4xl py-8 sm:py-10">
          <Breadcrumbs items={[{ label, to }, { label: a.title }]} />
          {a.category_name && <p className="text-xs font-semibold uppercase tracking-wider text-electric-700">{a.category_name}</p>}
          <h1 className="mt-2 text-3xl font-bold leading-tight text-slate-900 sm:text-[42px]">{a.title}</h1>
          {a.excerpt && <p className="mt-3 text-lg text-slate-600">{a.excerpt}</p>}
          <p className="mt-4 text-sm text-slate-500">By {a.author} · {formatDate(a.published_at)} · {readingTime(a.content)} min read{a.updated_at && a.published_at && a.updated_at.slice(0, 10) > a.published_at.slice(0, 10) ? ` · Updated ${formatDate(a.updated_at)}` : ''}</p>
        </div>
      </header>
      <div className="container-sw max-w-4xl py-8">
        {a.cover_image_url && <img src={a.cover_image_url} alt={a.cover_image_alt} className="mb-8 w-full rounded-2xl" />}
        {a.products.length > 0 && <div className="mb-6"><AffiliateNote /></div>}
        <div className="prose-sw" dangerouslySetInnerHTML={{ __html: html }} />
        {a.tags.length > 0 && <ul className="mt-8 flex flex-wrap gap-2">{a.tags.map((t) => <li key={t} className="chip border-slate-200 bg-white text-slate-600">#{t}</li>)}</ul>}
      </div>
      {a.products.length > 0 && (
        <section className="container-sw mt-4">
          <SectionHeader title="Products in this article" />
          <ProductGrid products={a.products} />
        </section>
      )}
    </article>
  );
}
