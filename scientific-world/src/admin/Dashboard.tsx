import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import { useApi } from '../lib/useApi';
import { formatDate } from '../../shared/format';
import { AdminCard, AdminHeader, BarList, Stat, StatusBadge } from './ui';
import { ErrorState } from '../components/ui';

interface Stats {
  products: { total: number; published: number; drafts: number }; categories: number; clicks_total: number; clicks_30d: number;
  top_products: { id: number; name: string; slug: string; clicks: number }[]; top_categories: { name: string; slug: string; clicks: number }[];
  recent_clicks: { created_at: string; product_slug: string; name: string | null; referrer_path: string }[];
  recent_updates: { id: number; name: string; status: string; updated_at: string }[]; new_messages: number; articles: { total: number; published: number };
}

export default function Dashboard() {
  const { data, error, reload } = useApi<Stats>('/api/admin/stats');
  if (error) return <ErrorState message={error.message} onRetry={reload} />;
  if (!data) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-28" />)}</div>;
  return (
    <>
      <AdminHeader title="Dashboard" subtitle="Overview of your catalogue and affiliate clicks." actions={<Link to="/admin/products/new" className="btn-primary"><Plus className="h-4 w-4" /> Add product</Link>} />
      {data.products.total === 0 && (
        <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-slate-800">
          <p className="font-semibold">Welcome! Your catalogue is empty.</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Check your <Link to="/admin/affiliate-networks" className="underline">affiliate networks</Link> (add your tracking IDs).</li>
            <li><Link to="/admin/products/new" className="underline">Add your first real product</Link> with its affiliate link.</li>
            <li>Update <Link to="/admin/settings" className="underline">site settings</Link> — contact email, social links, homepage sections.</li>
          </ol>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Total products" value={data.products.total} sub={`${data.products.published} published · ${data.products.drafts} drafts`} />
        <Stat label="Categories" value={data.categories} />
        <Stat label="Affiliate clicks" value={data.clicks_total.toLocaleString('en-IN')} sub={`${data.clicks_30d} in the last 30 days`} />
        <Stat label="New messages" value={data.new_messages} sub={`${data.articles.published}/${data.articles.total} articles published`} />
      </div>
      <p className="mt-3 text-xs text-slate-500">Clicks are visits to retailer links — they are not sales. Enter verified earnings from your network reports in Click analytics.</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <AdminCard title="Top clicked products"><BarList rows={data.top_products.map((p) => ({ key: p.slug, label: <Link to={`/admin/products/${p.id}`} className="hover:underline">{p.name}</Link>, value: p.clicks }))} empty="No clicks recorded yet." /></AdminCard>
        <AdminCard title="Most popular categories"><BarList rows={data.top_categories.map((c) => ({ key: c.slug, label: c.name, value: c.clicks }))} empty="No clicks recorded yet." /></AdminCard>
        <AdminCard title="Recent clicks">
          {data.recent_clicks.length === 0 ? <p className="text-sm text-slate-500">No clicks yet.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {data.recent_clicks.map((c, i) => <li key={i} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{c.name ?? c.product_slug}</span><span className="shrink-0 text-slate-500">{new Date(c.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</span></li>)}
            </ul>
          )}
        </AdminCard>
        <AdminCard title="Recently updated products">
          {data.recent_updates.length === 0 ? <p className="text-sm text-slate-500">No products yet.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {data.recent_updates.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 py-2"><Link to={`/admin/products/${p.id}`} className="min-w-0 truncate hover:underline">{p.name}</Link><span className="flex shrink-0 items-center gap-2"><StatusBadge status={p.status} /><span className="hidden text-slate-500 sm:inline">{formatDate(p.updated_at)}</span></span></li>)}
            </ul>
          )}
        </AdminCard>
      </div>
    </>
  );
}
