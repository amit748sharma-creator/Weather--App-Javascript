import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Category, Subcategory } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { CategoryIcon, ICONS } from '../lib/icons';
import { slugify } from '../../shared/format';
import { AdminCard, AdminHeader, Checkbox, Select, TextArea, TextInput, confirmDanger, useToast } from './ui';
import { ErrorState } from '../components/ui';

type Editing = { kind: 'cat'; item: Partial<Category> } | { kind: 'sub'; categoryId: number; item: Partial<Subcategory> } | null;

function EditForm({ editing, onDone }: { editing: NonNullable<Editing>; onDone: (saved: boolean) => void }) {
  const toast = useToast();
  const [f, setF] = useState<Record<string, string | boolean>>({
    name: editing.item.name ?? '', slug: editing.item.slug ?? '', description: editing.item.description ?? '', icon: editing.item.icon ?? (editing.kind === 'cat' ? 'box' : ''),
    image_url: editing.item.image_url ?? '', is_visible: editing.item.is_visible ?? true,
    seo_title: (editing.item as Category).seo_title ?? '', seo_description: (editing.item as Category).seo_description ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: string, v: string | boolean) => setF((s) => ({ ...s, [k]: v, ...(k === 'name' && !editing.item.id ? { slug: slugify(String(v)) } : {}) }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const id = editing.item.id;
    const url = editing.kind === 'cat' ? (id ? `/api/admin/categories/${id}` : '/api/admin/categories') : (id ? `/api/admin/subcategories/${id}` : `/api/admin/categories/${editing.categoryId}/subcategories`);
    try { await api(url, { method: id ? 'PUT' : 'POST', body: f }); toast('ok', 'Saved'); onDone(true); }
    catch (err) { if (err instanceof ApiError) { setErrors(err.details ?? {}); toast('error', err.message); } }
  };
  const t = (k: string, label: string, hint?: string) => <TextInput label={label} name={k} value={String(f[k] ?? '')} onChange={(e) => set(k, e.target.value)} error={errors[k]} hint={hint} />;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Edit category">
      <form onSubmit={submit} className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:max-w-lg sm:rounded-3xl sm:p-6">
        <h2 className="mb-4 text-xl font-semibold">{editing.item.id ? 'Edit' : 'New'} {editing.kind === 'cat' ? 'category' : 'subcategory'}</h2>
        <div className="space-y-4">
          {t('name', 'Name *')}
          {t('slug', 'URL slug', 'Lowercase letters, numbers and dashes.')}
          <TextArea label="Description" name="description" value={String(f.description)} onChange={(e) => set('description', e.target.value)} rows={2} />
          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <Select label="Icon" name="icon" value={String(f.icon)} onChange={(e) => set('icon', e.target.value)}>
              {editing.kind === 'sub' && <option value="">Same as category</option>}
              {Object.keys(ICONS).map((k) => <option key={k} value={k}>{k}</option>)}
            </Select>
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink-950 text-cyan-glow"><CategoryIcon name={String(f.icon) || 'box'} className="h-5 w-5" /></span>
          </div>
          {t('image_url', 'Image URL (optional)', 'Shown on the categories page instead of the icon.')}
          {editing.kind === 'cat' && <>{t('seo_title', 'SEO title')}{t('seo_description', 'SEO description')}</>}
          <Checkbox name="is_visible" label="Visible on the website" checked={!!f.is_visible} onChange={(v) => set('is_visible', v)} />
        </div>
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => onDone(false)}>Cancel</button><button className="btn-primary">Save</button></div>
      </form>
    </div>
  );
}

export default function Categories() {
  const { data, error, reload } = useApi<Category[]>('/api/admin/categories');
  const toast = useToast();
  const [editing, setEditing] = useState<Editing>(null);
  const [open, setOpen] = useState<number | null>(null);
  const refresh = () => { clearApiCache(); reload(); };

  const move = async (list: { id: number }[], idx: number, dir: -1 | 1, url: string) => {
    const ids = list.map((x) => x.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    try { await api(url, { method: 'POST', body: { ids } }); refresh(); } catch (e) { toast('error', (e as Error).message); }
  };
  const toggleVis = async (kind: 'cat' | 'sub', item: Category | Subcategory) => {
    try { await api(kind === 'cat' ? `/api/admin/categories/${item.id}` : `/api/admin/subcategories/${item.id}`, { method: 'PUT', body: { ...item, is_visible: !item.is_visible } }); refresh(); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const del = async (kind: 'cat' | 'sub', item: Category | Subcategory) => {
    if (!confirmDanger(`Delete “${item.name}”? Products in it will NOT be deleted, but will lose this ${kind === 'cat' ? 'category' : 'subcategory'}.`)) return;
    try { await api(kind === 'cat' ? `/api/admin/categories/${item.id}` : `/api/admin/subcategories/${item.id}`, { method: 'DELETE' }); toast('ok', 'Deleted'); refresh(); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const iconBtn = 'grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30';

  return (
    <>
      <AdminHeader title="Categories" subtitle="Create, edit, hide and reorder categories and subcategories." actions={<button className="btn-primary" onClick={() => setEditing({ kind: 'cat', item: {} })}><Plus className="h-4 w-4" /> New category</button>} />
      {error && <ErrorState message={error.message} onRetry={reload} />}
      <div className="space-y-3">
        {data?.map((c, i) => (
          <AdminCard key={c.id}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-950 text-cyan-glow"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{c.name} {!c.is_visible && <span className="chip ml-1 border-amber-200 bg-amber-50 text-amber-800">Hidden</span>}</p>
                <p className="text-xs text-slate-500">/categories/{c.slug} · {c.product_count ?? 0} published products · {c.subcategories.length} subcategories</p>
              </div>
              <div className="flex flex-wrap items-center">
                <button className={iconBtn} disabled={i === 0} onClick={() => move(data, i, -1, '/api/admin/categories/reorder')} aria-label={`Move ${c.name} up`}><ArrowUp className="h-4 w-4" /></button>
                <button className={iconBtn} disabled={i === data.length - 1} onClick={() => move(data, i, 1, '/api/admin/categories/reorder')} aria-label={`Move ${c.name} down`}><ArrowDown className="h-4 w-4" /></button>
                <button className={iconBtn} onClick={() => toggleVis('cat', c)} aria-label={c.is_visible ? `Hide ${c.name}` : `Show ${c.name}`}>{c.is_visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                <button className={iconBtn} onClick={() => setEditing({ kind: 'cat', item: c })} aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></button>
                <button className={`${iconBtn} hover:text-red-600`} onClick={() => del('cat', c)} aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></button>
                <button className={iconBtn} onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id} aria-label={`Show subcategories of ${c.name}`}><ChevronDown className={`h-4 w-4 transition ${open === c.id ? 'rotate-180' : ''}`} /></button>
              </div>
            </div>
            {open === c.id && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <ul className="divide-y divide-slate-100">
                  {c.subcategories.map((s, j) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-2 py-1.5">
                      <span className="min-w-0 flex-1 text-sm">{s.name} <span className="text-xs text-slate-500">/{s.slug} · {s.product_count ?? 0}</span>{!s.is_visible && <span className="chip ml-2 border-amber-200 bg-amber-50 text-amber-800">Hidden</span>}</span>
                      <button className={iconBtn} disabled={j === 0} onClick={() => move(c.subcategories, j, -1, `/api/admin/categories/${c.id}/reorder-subcategories`)} aria-label={`Move ${s.name} up`}><ArrowUp className="h-4 w-4" /></button>
                      <button className={iconBtn} disabled={j === c.subcategories.length - 1} onClick={() => move(c.subcategories, j, 1, `/api/admin/categories/${c.id}/reorder-subcategories`)} aria-label={`Move ${s.name} down`}><ArrowDown className="h-4 w-4" /></button>
                      <button className={iconBtn} onClick={() => toggleVis('sub', s)} aria-label={s.is_visible ? `Hide ${s.name}` : `Show ${s.name}`}>{s.is_visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                      <button className={iconBtn} onClick={() => setEditing({ kind: 'sub', categoryId: c.id, item: s })} aria-label={`Edit ${s.name}`}><Pencil className="h-4 w-4" /></button>
                      <button className={`${iconBtn} hover:text-red-600`} onClick={() => del('sub', s)} aria-label={`Delete ${s.name}`}><Trash2 className="h-4 w-4" /></button>
                    </li>
                  ))}
                </ul>
                <button className="btn-outline mt-3" onClick={() => setEditing({ kind: 'sub', categoryId: c.id, item: {} })}><Plus className="h-4 w-4" /> Add subcategory</button>
              </div>
            )}
          </AdminCard>
        ))}
      </div>
      {editing && <EditForm editing={editing} onDone={(saved) => { setEditing(null); if (saved) refresh(); }} />}
    </>
  );
}
