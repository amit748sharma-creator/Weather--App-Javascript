import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import type { AffiliateNetwork } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { formatPaise, formatDate } from '../../shared/format';
import { AdminCard, AdminHeader, BarList, Select, Stat, TextInput, confirmDanger, useToast } from './ui';
import { ErrorState } from '../components/ui';

interface A {
  days: number; daily: { day: string; clicks: number }[]; top_products: { id: number | null; name: string | null; slug: string; clicks: number }[];
  top_categories: { name: string; clicks: number }[]; by_network: { name: string; clicks: number }[]; top_referrers: { path: string; clicks: number }[];
  totals: { today: number; week: number; month: number; total: number }; recent: { created_at: string; product_slug: string; name: string | null; network: string | null; referrer_path: string }[];
}
interface Earning { id: number; network_name: string | null; period_start: string; period_end: string; amount_paise: number; notes: string }

function Daily({ rows, days }: { rows: A['daily']; days: number }) {
  const map = new Map(rows.map((r) => [r.day, r.clicks]));
  const series = Array.from({ length: days }, (_, i) => { const d = new Date(Date.now() - (days - 1 - i) * 86400_000).toISOString().slice(0, 10); return { d, v: map.get(d) ?? 0 }; });
  const max = Math.max(1, ...series.map((s) => s.v));
  return (
    <div>
      <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`Daily clicks for the last ${days} days. Peak ${max}.`}>
        {series.map((s) => <div key={s.d} title={`${s.d}: ${s.v} clicks`} className="flex-1 rounded-t bg-electric-600/85 hover:bg-cyan-glow" style={{ height: `${Math.max(s.v ? 4 : 1, (s.v / max) * 100)}%`, opacity: s.v ? 1 : 0.25 }} />)}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-500"><span>{formatDate(series[0].d)}</span><span>Peak: {max}</span><span>{formatDate(series[series.length - 1].d)}</span></div>
    </div>
  );
}

export default function Analytics() {
  const [days, setDays] = useState(30);
  const { data, error, reload } = useApi<A>(`/api/admin/analytics?days=${days}`);
  const { data: earnings, reload: reloadE } = useApi<Earning[]>('/api/admin/earnings');
  const { data: nets } = useApi<AffiliateNetwork[]>('/api/admin/networks');
  const toast = useToast();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const addEarning = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    try { await api('/api/admin/earnings', { method: 'POST', body: { ...f, network_id: f.network_id || null } }); toast('ok', 'Earnings entry added'); form.reset(); setErrs({}); clearApiCache(); reloadE(); }
    catch (err) { if (err instanceof ApiError) { setErrs(err.details ?? {}); toast('error', err.message); } }
  };
  const total = earnings?.reduce((a, e) => a + e.amount_paise, 0) ?? 0;
  return (
    <>
      <AdminHeader title="Click analytics" subtitle="First-party, privacy-conscious click counts. Clicks are not sales." actions={
        <><label htmlFor="days" className="sr-only">Period</label><select id="days" className="input w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 365 days</option></select></>
      } />
      {error && <ErrorState message={error.message} onRetry={reload} />}
      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Today" value={data.totals.today} /><Stat label="Last 7 days" value={data.totals.week} /><Stat label="Last 30 days" value={data.totals.month} /><Stat label="All time" value={data.totals.total.toLocaleString('en-IN')} />
          </div>
          <AdminCard title={`Daily clicks — last ${days} days`}><Daily rows={data.daily} days={Math.min(days, 90)} /></AdminCard>
          <div className="grid gap-4 lg:grid-cols-2">
            <AdminCard title="Most clicked products"><BarList rows={data.top_products.map((p) => ({ key: p.slug, label: p.name ?? `${p.slug} (deleted)`, value: p.clicks }))} /></AdminCard>
            <AdminCard title="Most popular categories"><BarList rows={data.top_categories.map((c) => ({ key: c.name, label: c.name, value: c.clicks }))} /></AdminCard>
            <AdminCard title="Clicks by affiliate network"><BarList rows={data.by_network.map((c) => ({ key: c.name, label: c.name, value: c.clicks }))} /></AdminCard>
            <AdminCard title="Pages that send the most clicks"><BarList rows={data.top_referrers.map((c) => ({ key: c.path, label: c.path, value: c.clicks }))} /></AdminCard>
          </div>
          <AdminCard title="Recent clicks">
            <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-2">Time</th><th>Product</th><th>Network</th><th>From page</th></tr></thead>
              <tbody>{data.recent.map((r, i) => <tr key={i} className="border-t border-slate-100"><td className="py-2 pr-3 whitespace-nowrap">{new Date(r.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</td><td className="pr-3">{r.name ?? r.product_slug}</td><td className="pr-3">{r.network ?? '—'}</td><td>{r.referrer_path || '—'}</td></tr>)}
                {data.recent.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No clicks yet.</td></tr>}</tbody></table></div>
          </AdminCard>
        </div>
      )}
      <div className="mt-8">
        <AdminCard title="Verified earnings (entered by you)">
          <p className="mb-4 text-sm text-slate-600">Scientific World cannot see your sales or commissions. Copy the figures from your affiliate network’s own reports here to keep a record. Total recorded: <strong>{formatPaise(total) ?? '₹0'}</strong></p>
          <form onSubmit={addEarning} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <Select label="Network" name="network_id"><option value="">—</option>{nets?.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</Select>
            <TextInput label="From" name="period_start" type="date" required error={errs.period_start} />
            <TextInput label="To" name="period_end" type="date" required error={errs.period_end} />
            <TextInput label="Amount (₹)" name="amount" inputMode="decimal" required error={errs.amount} />
            <button className="btn-primary">Add entry</button>
            <div className="sm:col-span-2 lg:col-span-5"><TextInput label="Notes" name="notes" placeholder="e.g. Amazon Associates monthly report" /></div>
          </form>
          {earnings && earnings.length > 0 && (
            <ul className="mt-4 divide-y divide-slate-100 text-sm">
              {earnings.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="flex-1">{formatDate(e.period_start)} – {formatDate(e.period_end)} · {e.network_name ?? 'No network'}{e.notes ? ` · ${e.notes}` : ''}</span>
                  <strong>{formatPaise(e.amount_paise)}</strong>
                  <button className="grid h-9 w-9 place-items-center rounded-lg hover:bg-red-50 hover:text-red-600" aria-label="Delete entry" onClick={async () => { if (confirmDanger('Delete this entry?')) { await api(`/api/admin/earnings/${e.id}`, { method: 'DELETE' }); clearApiCache(); reloadE(); } }}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </>
  );
}
