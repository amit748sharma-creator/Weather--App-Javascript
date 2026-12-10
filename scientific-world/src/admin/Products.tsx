import { Link, useSearchParams } from 'react-router';
import { useRef, useState } from 'react';
import { Download, Plus, Upload, Search } from 'lucide-react';
import type { Category } from '../../shared/types';
import { api, ApiError, qs } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { formatPaise } from '../../shared/format';
import { AdminCard, AdminHeader, StatusBadge, confirmDanger, useToast } from './ui';
import { ErrorState, Pagination } from '../components/ui';
import { parseCsvRows, chunkCsv } from './csv';

interface Row { id: number; slug: string; name: string; status: string; brand: string; merchant: string; price_paise: number | null; price_verified_at: string | null; image_url: string; affiliate_url: string; category_name: string | null; click_count: number; is_featured: number; is_trending: number; is_best_deal: number; is_editors_choice: number }

export default function Products() {
  const [sp, setSp] = useSearchParams();
  const toast = useToast();
  const page = Number(sp.get('page')) || 1;
  const path = `/api/admin/products${qs({ q: sp.get('q'), status: sp.get('status'), category_id: sp.get('category_id'), page })}`;
  const { data, error, reload } = useApi<{ items: Row[]; total: number; page: number; page_size: number }>(path);
  const { data: cats } = useApi<Category[]>('/api/admin/categories');
  const [selected, setSelected] = useState<number[]>([]);
  const [importing, setImporting] = useState('');
  const [importReport, setImportReport] = useState<{ created: number; updated: number; errors: { row: number; slug: string; errors: unknown }[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); n.delete('page'); setSp(n); };
  const refresh = () => { clearApiCache(); reload(); setSelected([]); };

  const bulk = async (action: 'publish' | 'draft' | 'delete') => {
    if (action === 'delete' && !confirmDanger(`Delete ${selected.length} product(s)? This cannot be undone.`)) return;
    try { await api('/api/admin/products/bulk', { method: 'POST', body: { ids: selected, action } }); toast('ok', `Updated ${selected.length} product(s)`); refresh(); }
    catch (e) { toast('error', (e as Error).message); }
  };

  const onImport = async (file: File) => {
    const text = await file.text();
    const { header, rows } = parseCsvRows(text);
    if (!rows.length) { toast('error', 'The CSV has no data rows'); return; }
    const chunks = chunkCsv(header, rows, 10);
    const report = { created: 0, updated: 0, errors: [] as { row: number; slug: string; errors: unknown }[] };
    try {
      for (let i = 0; i < chunks.length; i++) {
        setImporting(`Importing ${Math.min((i + 1) * 10, rows.length)} of ${rows.length}…`);
        const r = await api<{ created: number; updated: number; errors: { row: number; slug: string; errors: unknown }[] }>('/api/admin/products/import', { method: 'POST', raw: chunks[i], contentType: 'text/csv' });
        report.created += r.created; report.updated += r.updated;
        report.errors.push(...r.errors.map((e) => ({ ...e, row: e.row + i * 10 })));
      }
      toast(report.errors.length ? 'error' : 'ok', `Import finished: ${report.created} created, ${report.updated} updated, ${report.errors.length} failed`);
    } catch (e) {
      toast('error', e instanceof ApiError ? e.message : 'Import failed');
    } finally {
      setImporting(''); setImportReport(report); refresh();
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const allIds = data?.items.map((p) => p.id) ?? [];
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.includes(id));

  return (
    <>
      <AdminHeader title="Products" subtitle={data ? `${data.total} product(s)` : undefined} actions={<>
        <a href="/api/admin/products/export.csv" className="btn-outline"><Download className="h-4 w-4" /> Export CSV</a>
        <button type="button" className="btn-outline" onClick={() => fileRef.current?.click()} disabled={!!importing}><Upload className="h-4 w-4" /> {importing || 'Import CSV'}</button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} aria-label="CSV file to import" />
        <Link to="/admin/products/new" className="btn-primary"><Plus className="h-4 w-4" /> Add product</Link>
      </>} />
      {importReport && importReport.errors.length > 0 && (
        <AdminCard title="Import problems" actions={<button className="text-sm underline" onClick={() => setImportReport(null)}>Dismiss</button>}>
          <ul className="max-h-60 space-y-1 overflow-y-auto text-sm text-red-800">
            {importReport.errors.map((e, i) => <li key={i}>Row {e.row} ({e.slug || 'no name'}): {typeof e.errors === 'string' ? e.errors : Object.entries(e.errors as Record<string, string>).map(([k, v]) => `${k}: ${v}`).join('; ')}</li>)}
          </ul>
        </AdminCard>
      )}
      <div className="my-4 flex flex-col gap-2 sm:flex-row">
        <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); set('q', String(new FormData(e.currentTarget).get('q') || '')); }}>
          <label htmlFor="pq" className="sr-only">Search products</label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input id="pq" name="q" defaultValue={sp.get('q') || ''} placeholder="Search name, slug or brand…" className="input pl-9" />
        </form>
        <label htmlFor="ps" className="sr-only">Status</label>
        <select id="ps" className="input sm:w-40" value={sp.get('status') || ''} onChange={(e) => set('status', e.target.value)}>
          <option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option>
        </select>
        <label htmlFor="pc" className="sr-only">Category</label>
        <select id="pc" className="input sm:w-56" value={sp.get('category_id') || ''} onChange={(e) => set('category_id', e.target.value)}>
          <option value="">All categories</option>{cats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-ink-950 p-3 text-sm text-white">
          <span className="mr-auto">{selected.length} selected</span>
          <button className="btn-ghost-dark" onClick={() => bulk('publish')}>Publish</button>
          <button className="btn-ghost-dark" onClick={() => bulk('draft')}>Move to draft</button>
          <button className="btn-danger" onClick={() => bulk('delete')}>Delete</button>
        </div>
      )}
      {error && <ErrorState message={error.message} onRetry={reload} />}
      {data && data.items.length === 0 && <div className="card p-10 text-center text-slate-600">No products found. <Link to="/admin/products/new" className="font-semibold text-electric-700 underline">Add your first product</Link>.</div>}
      {data && data.items.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-10 p-3"><input type="checkbox" aria-label="Select all" className="h-4 w-4" checked={allSelected} onChange={() => setSelected(allSelected ? [] : allIds)} /></th>
                <th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Link</th><th className="p-3">Clicks</th><th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-3"><input type="checkbox" aria-label={`Select ${p.name}`} className="h-4 w-4" checked={selected.includes(p.id)} onChange={() => setSelected((s) => s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id])} /></td>
                  <td className="p-3">
                    <Link to={`/admin/products/${p.id}`} className="font-semibold text-slate-900 hover:text-electric-700">{p.name}</Link>
                    <p className="text-xs text-slate-500">{[p.brand, p.merchant].filter(Boolean).join(' · ') || p.slug}</p>
                    <p className="mt-1 flex flex-wrap gap-1">{p.is_featured ? <span className="chip border-slate-200 text-[10px]">Featured</span> : null}{p.is_trending ? <span className="chip border-slate-200 text-[10px]">Trending</span> : null}{p.is_best_deal ? <span className="chip border-slate-200 text-[10px]">Deal</span> : null}{p.is_editors_choice ? <span className="chip border-slate-200 text-[10px]">Editor’s choice</span> : null}</p>
                  </td>
                  <td className="p-3 text-slate-700">{p.category_name ?? <span className="text-slate-400">—</span>}</td>
                  <td className="p-3">{formatPaise(p.price_paise) ?? <span className="text-slate-400">Unknown</span>}{p.price_paise != null && !p.price_verified_at && <p className="text-xs text-amber-700">Not verified</p>}</td>
                  <td className="p-3">{p.affiliate_url ? <span className="text-emerald-700">Yes</span> : <span className="text-amber-700">Missing</span>}</td>
                  <td className="p-3 tabular-nums">{p.click_count}</td>
                  <td className="p-3"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={data.page} total={data.total} pageSize={data.page_size} onPage={(p) => { const n = new URLSearchParams(sp); n.set('page', String(p)); setSp(n); }} />}
    </>
  );
}
