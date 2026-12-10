import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { AffiliateNetwork } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { AdminCard, AdminHeader, Checkbox, TextArea, TextInput, confirmDanger, useToast } from './ui';
import { ErrorState } from '../components/ui';

function Editor({ item, onDone }: { item: Partial<AffiliateNetwork>; onDone: (saved: boolean) => void }) {
  const toast = useToast();
  const [f, setF] = useState<Record<string, string | boolean>>({
    name: item.name ?? '', slug: item.slug ?? '', website_url: item.website_url ?? '', allowed_domains: item.allowed_domains ?? '', tracking_id: item.tracking_id ?? '',
    notes: item.notes ?? '', config_json: item.config_json ?? '{}', is_enabled: item.is_enabled ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { await api(item.id ? `/api/admin/networks/${item.id}` : '/api/admin/networks', { method: item.id ? 'PUT' : 'POST', body: f }); toast('ok', 'Saved'); onDone(true); }
    catch (err) { if (err instanceof ApiError) { setErrors(err.details ?? {}); toast('error', err.message); } }
  };
  const t = (k: string, l: string, hint?: string) => <TextInput label={l} name={k} value={String(f[k])} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))} error={errors[k]} hint={hint} />;
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Edit network">
      <form onSubmit={submit} className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:max-w-lg sm:rounded-3xl sm:p-6">
        <h2 className="mb-4 text-xl font-semibold">{item.id ? 'Edit network' : 'Add network'}</h2>
        <div className="space-y-4">
          {t('name', 'Name *')}
          {t('slug', 'Slug', 'Used in CSV imports (network column).')}
          {t('website_url', 'Program website', 'https://…')}
          {t('allowed_domains', 'Allowed link domains', 'Comma separated, e.g. amazon.in, amzn.to. Affiliate URLs for this network must point to one of these (subdomains allowed). Leave empty to allow any https link.')}
          {t('tracking_id', 'Tracking / associate ID', 'For your reference (e.g. yourtag-21). Shown only in admin.')}
          <TextArea label="Notes" name="notes" value={String(f.notes)} onChange={(e) => setF((s) => ({ ...s, notes: e.target.value }))} rows={2} />
          <TextArea label="Private configuration (JSON)" name="config_json" value={String(f.config_json)} onChange={(e) => setF((s) => ({ ...s, config_json: e.target.value }))} rows={3} error={errors.config_json}
            hint="Never shown publicly. Do NOT store API secret keys here — use `wrangler secret put` for real secrets." />
          <Checkbox name="is_enabled" label="Enabled (when disabled, product buttons for this network send visitors to the product page instead)" checked={!!f.is_enabled} onChange={(v) => setF((s) => ({ ...s, is_enabled: v }))} />
        </div>
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => onDone(false)}>Cancel</button><button className="btn-primary">Save</button></div>
      </form>
    </div>
  );
}

export default function Networks() {
  const { data, error, reload } = useApi<AffiliateNetwork[]>('/api/admin/networks');
  const [edit, setEdit] = useState<Partial<AffiliateNetwork> | null>(null);
  const toast = useToast();
  const del = async (n: AffiliateNetwork) => {
    if (!confirmDanger(`Delete ${n.name}? Products using it will have no network.`)) return;
    try { await api(`/api/admin/networks/${n.id}`, { method: 'DELETE' }); clearApiCache(); reload(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <>
      <AdminHeader title="Affiliate networks" subtitle="Joining a network and getting approved happens on the network’s own website. Add your details here once approved." actions={<button className="btn-primary" onClick={() => setEdit({})}><Plus className="h-4 w-4" /> Add network</button>} />
      {error && <ErrorState message={error.message} onRetry={reload} />}
      <div className="grid gap-3 md:grid-cols-2">
        {data?.map((n) => (
          <AdminCard key={n.id}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{n.name} {n.is_enabled ? <span className="chip ml-1 border-emerald-200 bg-emerald-50 text-emerald-800">Enabled</span> : <span className="chip ml-1 border-slate-200 bg-slate-100">Disabled</span>}</p>
                <p className="mt-1 text-xs text-slate-500">slug: {n.slug} · {n.product_count ?? 0} products</p>
                <p className="mt-1 break-words text-xs text-slate-600">Domains: {n.allowed_domains || 'any https host'}</p>
                {n.tracking_id && <p className="mt-1 text-xs text-slate-600">Tracking ID: {n.tracking_id}</p>}
              </div>
              <button className="grid h-10 w-10 place-items-center rounded-lg hover:bg-slate-100" onClick={() => setEdit(n)} aria-label={`Edit ${n.name}`}><Pencil className="h-4 w-4" /></button>
              <button className="grid h-10 w-10 place-items-center rounded-lg hover:bg-red-50 hover:text-red-600" onClick={() => del(n)} aria-label={`Delete ${n.name}`}><Trash2 className="h-4 w-4" /></button>
            </div>
          </AdminCard>
        ))}
      </div>
      {edit && <Editor item={edit} onDone={(s) => { setEdit(null); if (s) { clearApiCache(); reload(); } }} />}
    </>
  );
}
