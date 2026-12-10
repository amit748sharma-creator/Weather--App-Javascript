import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, ExternalLink, Trash2, X } from 'lucide-react';
import type { AdminArticle } from '../../shared/types';
import { api, ApiError, qs } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { slugify } from '../../shared/format';
import { renderMarkdown } from '../../shared/markdown';
import { AdminCard, AdminHeader, Select, TextArea, TextInput, confirmDanger, useToast } from './ui';

type F = Record<string, string>;
const toForm = (a: AdminArticle | null): F => a ? {
  title: a.title, slug: a.slug, type: a.type, excerpt: a.excerpt, cover_image_url: a.cover_image_url, cover_image_alt: a.cover_image_alt, author: a.author,
  content: a.content, article_category_id: a.article_category_id ? String(a.article_category_id) : '', tags: a.tags.join(', '), seo_title: a.seo_title,
  seo_description: a.seo_description, canonical_url: a.canonical_url, published_at: a.published_at ? a.published_at.slice(0, 10) : '', status: a.status,
} : { type: 'blog', author: 'Scientific World', status: 'draft' };

export default function ArticleForm() {
  const { id } = useParams();
  const isNew = !id;
  const nav = useNavigate();
  const toast = useToast();
  const { data: existing } = useApi<AdminArticle>(isNew ? null : `/api/admin/articles/${id}`);
  const { data: cats } = useApi<{ id: number; name: string }[]>('/api/admin/article-categories');
  const [f, setF] = useState<F>(() => toForm(null));
  const [productIds, setProductIds] = useState<number[]>([]);
  const [loaded, setLoaded] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState(false);
  const [pq, setPq] = useState('');
  const [saving, setSaving] = useState(false);
  if (existing && loaded !== existing.id) { setLoaded(existing.id); setF(toForm(existing)); setProductIds(existing.product_ids); }

  const { data: found } = useApi<{ items: { id: number; name: string; status: string }[] }>(pq.trim().length >= 2 ? `/api/admin/products${qs({ q: pq.trim() })}` : null);
  const { data: picked } = useApi<{ items: { id: number; name: string; status: string }[] }>(productIds.length ? `/api/admin/products?ids=${productIds.join(',')}` : null);
  const names = useMemo(() => new Map([...(picked?.items ?? []), ...(found?.items ?? [])].map((p) => [p.id, p.name])), [picked, found]);

  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v, ...(k === 'title' && isNew && loaded === null ? { slug: slugify(v) } : {}) }));
  const save = async (status: 'draft' | 'published') => {
    setSaving(true); setErrors({});
    try {
      const body = { ...f, status, product_ids: productIds, article_category_id: f.article_category_id || null, published_at: f.published_at ? new Date(f.published_at + 'T06:00:00Z').toISOString() : '' };
      const saved = await api<AdminArticle>(isNew ? '/api/admin/articles' : `/api/admin/articles/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      clearApiCache(); toast('ok', status === 'published' ? 'Published' : 'Draft saved');
      if (isNew) nav(`/admin/articles/${saved.id}`, { replace: true }); else { setLoaded(saved.id); setF(toForm(saved)); }
    } catch (e) { if (e instanceof ApiError) { setErrors(e.details ?? {}); toast('error', e.message); } }
    finally { setSaving(false); }
  };
  const del = async () => {
    if (!confirmDanger('Delete this article permanently?')) return;
    await api(`/api/admin/articles/${id}`, { method: 'DELETE' }); clearApiCache(); toast('ok', 'Deleted'); nav('/admin/articles');
  };
  if (!isNew && !existing) return <div className="skeleton h-96" />;
  const path = f.type === 'guide' ? '/guides/' : f.type === 'review' ? '/reviews/' : '/blog/';
  const t = (k: string, label: string, hint?: string, type = 'text') => <TextInput label={label} name={k} type={type} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} error={errors[k]} hint={hint} />;

  return (
    <div>
      <Link to="/admin/articles" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-600"><ArrowLeft className="h-4 w-4" /> All articles</Link>
      <AdminHeader title={isNew ? 'New article' : f.title || 'Edit article'} subtitle={existing ? `Status: ${existing.status}` : undefined}
        actions={existing?.status === 'published' ? <a className="btn-outline" target="_blank" rel="noopener" href={path + existing.slug}><ExternalLink className="h-4 w-4" /> View</a> : undefined} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <AdminCard>
            <div className="space-y-4">
              {t('title', 'Title *')}
              {t('slug', 'URL slug', `${path}${f.slug || '…'}`)}
              <TextArea label="Excerpt" name="excerpt" value={f.excerpt ?? ''} onChange={(e) => set('excerpt', e.target.value)} rows={2} hint="1–2 sentence summary shown on cards." />
            </div>
          </AdminCard>
          <AdminCard title="Content" actions={<button type="button" className="btn-outline" onClick={() => setPreview((p) => !p)}>{preview ? 'Edit' : 'Preview'}</button>}>
            {preview ? <div className="prose-sw min-h-64" dangerouslySetInnerHTML={{ __html: renderMarkdown(f.content ?? '') }} />
              : <TextArea label="Article body (Markdown)" name="content" value={f.content ?? ''} onChange={(e) => set('content', e.target.value)} rows={22} error={errors.content}
                hint="## Heading, ### Subheading, **bold**, *italic*, - bullet, 1. numbered, [link](https://…), ![alt](https://image-url), > quote" />}
          </AdminCard>
          <AdminCard title="Products in this article">
            <p className="mb-3 text-sm text-slate-600">Products listed here appear as cards with “Check price” buttons at the end of the article. Only published products are shown publicly.</p>
            <ul className="mb-3 space-y-1">
              {productIds.map((pid) => (
                <li key={pid} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">{names.get(pid) ?? `Product #${pid}`}
                  <button type="button" onClick={() => setProductIds((x) => x.filter((y) => y !== pid))} aria-label="Remove product" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-200"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            <label htmlFor="pq" className="label">Add a product</label>
            <input id="pq" className="input" placeholder="Type at least 2 letters of a product name…" value={pq} onChange={(e) => setPq(e.target.value)} />
            {found && pq.trim().length >= 2 && (
              <ul className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-slate-200">
                {found.items.filter((p) => !productIds.includes(p.id)).map((p) => (
                  <li key={p.id}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => { setProductIds((x) => [...x, p.id].slice(0, 20)); setPq(''); }}>{p.name} <span className="text-xs text-slate-500">({p.status})</span></button></li>
                ))}
                {found.items.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No products found</li>}
              </ul>
            )}
          </AdminCard>
          <AdminCard title="SEO">
            <div className="space-y-4">
              {t('seo_title', 'SEO title', 'Defaults to the title.')}
              <TextArea label="SEO description" name="seo_description" value={f.seo_description ?? ''} onChange={(e) => set('seo_description', e.target.value)} rows={2} />
              {t('canonical_url', 'Canonical URL (optional)', 'Only if this article was first published elsewhere.', 'url')}
            </div>
          </AdminCard>
        </div>
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <AdminCard title="Publish">
            <div className="flex flex-col gap-2">
              <button className="btn-primary" disabled={saving} onClick={() => save('published')}>{existing?.status === 'published' ? 'Update' : 'Publish'}</button>
              <button className="btn-outline" disabled={saving} onClick={() => save('draft')}>{existing?.status === 'published' ? 'Unpublish' : 'Save draft'}</button>
              {!isNew && <button className="btn mt-2 text-red-700 hover:bg-red-50" onClick={del}><Trash2 className="h-4 w-4" /> Delete</button>}
            </div>
          </AdminCard>
          <AdminCard title="Details">
            <div className="space-y-4">
              <Select label="Type" name="type" value={f.type} onChange={(e) => set('type', e.target.value)}><option value="blog">Blog article</option><option value="guide">Buying guide</option><option value="review">Review</option></Select>
              <Select label="Category" name="article_category_id" value={f.article_category_id ?? ''} onChange={(e) => set('article_category_id', e.target.value)}><option value="">None</option>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              {t('tags', 'Tags', 'Comma separated.')}
              {t('author', 'Author')}
              {t('published_at', 'Publication date', 'Leave empty to use the date you publish.', 'date')}
              {t('cover_image_url', 'Cover image URL', undefined, 'url')}
              {t('cover_image_alt', 'Cover image alt text')}
            </div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
