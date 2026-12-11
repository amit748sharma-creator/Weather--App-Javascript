import { Link } from 'react-router';
import { BookOpen } from 'lucide-react';
import type { ArticleSummary } from '../../shared/types';
import { formatDate } from '../../shared/format';

export const articleHref = (a: Pick<ArticleSummary, 'type' | 'slug'>) =>
  a.type === 'guide' ? `/guides/${a.slug}` : a.type === 'review' ? `/reviews/${a.slug}` : `/blog/${a.slug}`;

export function ArticleCard({ a }: { a: ArticleSummary }) {
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:border-electric-400 hover:shadow-lg hover:shadow-slate-900/5">
      <Link to={articleHref(a)} tabIndex={-1} aria-hidden="true">
        {a.cover_image_url
          ? <img src={a.cover_image_url} alt={a.cover_image_alt} loading="lazy" className="aspect-[16/9] w-full object-cover" />
          : <div className="grid aspect-[16/9] place-items-center bg-neutral-100 text-neutral-400"><BookOpen className="h-10 w-10" /></div>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-electric-700">{a.category_name || (a.type === 'guide' ? 'Buying guide' : a.type === 'review' ? 'Review' : 'Article')}</p>
        <h3 className="font-sans text-lg font-semibold leading-snug text-slate-900"><Link to={articleHref(a)} className="hover:text-electric-700">{a.title}</Link></h3>
        {a.excerpt && <p className="line-clamp-2 text-sm text-slate-600">{a.excerpt}</p>}
        <p className="mt-auto pt-2 text-xs text-slate-500">{formatDate(a.published_at)}{a.author ? ` · ${a.author}` : ''}</p>
      </div>
    </article>
  );
}
