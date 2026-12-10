import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, ExternalLink, Trash2 } from 'lucide-react';
import type { AdminProduct, AffiliateNetwork, Category } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { slugify } from '../../shared/format';
import { AdminCard, AdminHeader, Checkbox, Select, TextArea, TextInput, confirmDanger, useToast } from './ui';
import { ProductImage } from '../components/ProductCard';

type F = Record<string, string>;
const today = () => new Date().toISOString().slice(0, 10);
const FLAGS = [['is_featured', 'Featured'], ['is_trending', 'Trending'], ['is_best_deal', 'Best deal'], ['is_editors_choice', 'Editor’s choice']] as const;

function toForm(p: AdminProduct | null): F {
  if (!p) return { status: 'draft', availability: 'unknown' };
  return {
    name: p.name, slug: p.slug, status: p.status, brand: p.brand, merchant: p.merchant, short_description: p.short_description, description: p.description,
    category_id: p.category_id ? String(p.category_id) : '', subcategory_id: p.subcategory_id ? String(p.subcategory_id) : '',
    network_id: p.network_id ? String(p.network_id) : '', affiliate_url: p.affiliate_url,
    price: p.price_paise != null ? String(p.price_paise / 100) : '', original_price: p.original_price_paise != null ? String(p.original_price_paise / 100) : '',
    price_verified_at: p.price_verified_at ? p.price_verified_at.slice(0, 10) : '', availability: p.availability,
    image_url: p.image_url, image_alt: p.image_alt, images: p.images.join('\n'),
    features: p.features.join('\n'), pros: p.pros.join('\n'), cons: p.cons.join('\n'), specs: p.specs.map((s) => `${s.key}: ${s.value}`).join('\n'),
    rating: p.rating != null ? String(p.rating) : '', rating_count: p.rating_count != null ? String(p.rating_count) : '', rating_source: p.rating_source,
    seo_title: p.seo_title, seo_description: p.seo_description,
    ...Object.fromEntries(FLAGS.map(([k]) => [k, p[k] ? '1' : ''])),
  };
}

export default function ProductForm() {
  const { id } = useParams();
  const isNew = !id;
  const nav = useNavigate();
  const toast = useToast();
  const { data: cats } = useApi<Category[]>('/api/admin/categories');
  const { data: nets } = useApi<AffiliateNetwork[]>('/api/admin/networks');
  const { data: existing, error: loadErr } = useApi<AdminProduct>(isNew ? null : `/api/admin/products/${id}`);
  const [f, setF] = useState<F>(() => toForm(null));
  const [extra, setExtra] = useState<number[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [loadedId, setLoadedId] = useState<number | null>(null);

  if (existing && existing.id !== loadedId) { setLoadedId(existing.id); setF(toForm(existing)); setExtra(existing.extra_category_ids); setSlugTouched(true); }
  useEffect(() => { document.title = `${isNew ? 'New product' : 'Edit product'} — Admin`; }, [isNew]);

  const set = (k: string, v: string) => setF((s) => {
    const n = { ...s, [k]: v };
    if (k === 'name' && !slugTouched) n.slug = slugify(v);
    if (k === 'category_id') n.subcategory_id = '';
    if (k === 'price' && v && !s.price_verified_at) n.price_verified_at = today();
    return n;
  });
  const subs = useMemo(() => cats?.find((c) => String(c.id) === f.category_id)?.subcategories ?? [], [cats, f.category_id]);
  const net = nets?.find((n) => String(n.id) === f.network_id);

  const save = async (status: 'draft' | 'published') => {
    setSaving(true); setErrors({});
    const body = {
      ...f, status, extra_category_ids: extra,
      category_id: f.category_id || null, subcategory_id: f.subcategory_id || null, network_id: f.network_id || null,
      price_verified_at: f.price_verified_at ? new Date(f.price_verified_at + 'T12:00:00Z').toISOString() : '',
      ...Object.fromEntries(FLAGS.map(([k]) => [k, f[k] === '1'])),
    };
    try {
      const saved = await api<AdminProduct>(isNew ? '/api/admin/products' : `/api/admin/products/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      clearApiCache();
      toast('ok', status === 'published' ? 'Product published' : 'Draft saved');
      setLoadedId(null);
      if (isNew) nav(`/admin/products/${saved.id}`, { replace: true }); else { setF(toForm(saved)); setLoadedId(saved.id); }
    } catch (e) {
      if (e instanceof ApiError) { setErrors(e.details ?? {}); toast('error', e.message); } else toast('error', 'Save failed');
    } finally { setSaving(false); }
  };
  const onSubmit = (e: FormEvent) => { e.preventDefault(); save(f.status === 'published' ? 'published' : 'draft'); };
  const del = async () => {
    if (!confirmDanger('Delete this product permanently? Its click history will be kept without the product link.')) return;
    try { await api(`/api/admin/products/${id}`, { method: 'DELETE' }); clearApiCache(); toast('ok', 'Product deleted'); nav('/admin/products'); }
    catch (e) { toast('error', (e as Error).message); }
  };

  if (loadErr) return <p className="text-red-700">{loadErr.message}</p>;
  if (!isNew && !existing) return <div className="skeleton h-96" />;
  const inp = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { hint?: React.ReactNode } = {}) =>
    <TextInput label={label} name={name} value={f[name] ?? ''} onChange={(e) => set(name, e.target.value)} error={errors[name]} {...props} />;
  const area = (name: string, label: string, hint?: string, rows = 4) =>
    <TextArea label={label} name={name} value={f[name] ?? ''} onChange={(e) => set(name, e.target.value)} error={errors[name]} hint={hint} rows={rows} />;

  return (
    <form onSubmit={onSubmit} noValidate>
      <Link to="/admin/products" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> All products</Link>
      <AdminHeader title={isNew ? 'Add product' : f.name || 'Edit product'} subtitle={isNew ? 'Only add real products with information you have checked.' : `Status: ${existing?.status} · ${existing?.click_count ?? 0} clicks`}
        actions={!isNew && existing?.status === 'published' ? <a href={`/products/${existing.slug}`} target="_blank" rel="noopener" className="btn-outline"><ExternalLink className="h-4 w-4" /> View</a> : undefined} />
      {Object.keys(errors).length > 0 && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">Please fix the highlighted fields below.</p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <AdminCard title="Basic information">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">{inp('name', 'Product name *', { required: true, maxLength: 200 })}</div>
              <TextInput label="URL slug" name="slug" value={f.slug ?? ''} onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)); }} error={errors.slug} hint={`/products/${f.slug || '…'}`} />
              {inp('brand', 'Brand')}
              {inp('merchant', 'Merchant / store', { hint: 'e.g. Amazon.in, Flipkart, brand store' })}
              <div className="sm:col-span-2">{inp('short_description', 'Short description', { maxLength: 300, hint: 'One or two sentences in your own words (shown on cards and in search results).' })}</div>
              <div className="sm:col-span-2">{area('description', 'Full description', 'Markdown supported: ## headings, **bold**, - lists, [links](https://…). Write your own words — do not copy retailer text.', 8)}</div>
            </div>
          </AdminCard>
          <AdminCard title="Price & availability">
            <div className="grid gap-4 sm:grid-cols-2">
              {inp('price', 'Current price (₹)', { inputMode: 'decimal', hint: 'Leave empty if unknown — the site will show “Check latest price”.' })}
              {inp('original_price', 'Original / MRP (₹)', { inputMode: 'decimal', hint: 'Only if verified. A discount is shown only when both prices are verified.' })}
              {inp('price_verified_at', 'Price verified on', { type: 'date', hint: 'The date you checked the price on the retailer’s site.' })}
              <Select label="Availability" name="availability" value={f.availability} onChange={(e) => set('availability', e.target.value)}>
                <option value="unknown">Unknown (not shown)</option><option value="in_stock">In stock</option><option value="out_of_stock">Out of stock</option><option value="preorder">Pre-order</option>
              </Select>
            </div>
          </AdminCard>
          <AdminCard title="Affiliate link">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Affiliate network" name="network_id" value={f.network_id} onChange={(e) => set('network_id', e.target.value)} error={errors.network_id}>
                <option value="">None</option>{nets?.map((n) => <option key={n.id} value={n.id}>{n.name}{n.is_enabled ? '' : ' (disabled)'}</option>)}
              </Select>
              <div className="sm:col-span-2">{inp('affiliate_url', 'Affiliate URL', { type: 'url', placeholder: 'https://…', hint: <>Paste the tracking link from your affiliate dashboard. Must start with https://.{net?.allowed_domains ? ` Allowed hosts for ${net.name}: ${net.allowed_domains}.` : ''} Visitors are sent through <code>/go/{f.slug || 'slug'}</code> so clicks are counted.</> })}</div>
            </div>
          </AdminCard>
          <AdminCard title="Images">
            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <div className="space-y-4">
                {inp('image_url', 'Main image URL', { type: 'url', hint: 'Use images you have permission to use (e.g. from the affiliate program’s official image tools).' })}
                {inp('image_alt', 'Image alt text', { hint: 'Describe the image for screen readers and SEO.' })}
              </div>
              <ProductImage src={f.image_url ?? ''} alt="Preview" className="aspect-square w-full rounded-xl border border-slate-200" />
              <div className="sm:col-span-2">{area('images', 'Additional image URLs', 'One URL per line (max 12).', 3)}</div>
            </div>
          </AdminCard>
          <AdminCard title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">{area('features', 'Key features', 'One per line.')}</div>
              {area('pros', 'Pros', 'One per line.')}
              {area('cons', 'Cons', 'One per line.')}
              <div className="sm:col-span-2">{area('specs', 'Specifications', 'One per line as “Name: Value”, e.g. “Battery: 30 hours”. Used in comparisons.', 6)}</div>
            </div>
          </AdminCard>
          <AdminCard title="Verified rating (optional)">
            <p className="mb-3 text-sm text-slate-600">Only fill this in from a real, named source (for example the retailer’s rating on the date you checked). Leave empty otherwise — no rating will be shown.</p>
            <div className="grid gap-4 sm:grid-cols-3">
              {inp('rating', 'Rating (0–5)', { inputMode: 'decimal' })}
              {inp('rating_count', 'Number of ratings', { inputMode: 'numeric' })}
              {inp('rating_source', 'Source', { placeholder: 'e.g. Amazon.in' })}
            </div>
          </AdminCard>
          <AdminCard title="SEO (optional)">
            <div className="grid gap-4">
              {inp('seo_title', 'SEO title', { maxLength: 120, hint: 'Defaults to the product name.' })}
              {area('seo_description', 'SEO description', 'Defaults to the short description. ~150 characters.', 2)}
            </div>
          </AdminCard>
        </div>
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <AdminCard title="Publish">
            <div className="flex flex-col gap-2">
              <button type="button" disabled={saving} className="btn-primary" onClick={() => save('published')}>{saving ? 'Saving…' : existing?.status === 'published' ? 'Update & keep published' : 'Publish'}</button>
              <button type="button" disabled={saving} className="btn-outline" onClick={() => save('draft')}>{existing?.status === 'published' ? 'Unpublish (save as draft)' : 'Save draft'}</button>
              {!isNew && <button type="button" onClick={del} className="btn mt-2 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /> Delete product</button>}
            </div>
          </AdminCard>
          <AdminCard title="Category">
            <div className="space-y-4">
              <Select label="Category" name="category_id" value={f.category_id} onChange={(e) => set('category_id', e.target.value)} error={errors.category_id}>
                <option value="">— Choose —</option>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              <Select label="Subcategory" name="subcategory_id" value={f.subcategory_id} onChange={(e) => set('subcategory_id', e.target.value)} error={errors.subcategory_id} disabled={!subs.length}>
                <option value="">— None —</option>{subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-slate-700">Also show in other categories ({extra.length})</summary>
                <div className="mt-2 space-y-1">
                  {cats?.filter((c) => String(c.id) !== f.category_id).map((c) => (
                    <label key={c.id} className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={extra.includes(c.id)} onChange={() => setExtra((x) => x.includes(c.id) ? x.filter((y) => y !== c.id) : [...x, c.id])} /> {c.name}</label>
                  ))}
                </div>
              </details>
            </div>
          </AdminCard>
          <AdminCard title="Highlight">
            <div className="grid gap-2">{FLAGS.map(([k, l]) => <Checkbox key={k} name={k} label={l} checked={f[k] === '1'} onChange={(v) => set(k, v ? '1' : '')} />)}</div>
          </AdminCard>
        </div>
      </div>
    </form>
  );
}
