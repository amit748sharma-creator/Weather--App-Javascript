import { Link, useSearchParams } from 'react-router';
import { Plus } from 'lucide-react';
import { useApi } from '../lib/useApi';
import { formatDate } from '../../shared/format';
import { AdminHeader, StatusBadge } from './ui';
import { ErrorState } from '../components/ui';

interface Row { id: number; slug: string; type: string; title: string; status: string; published_at: string | null; updated_at: string; category_name: string | null; path: string }

export default function Articles() {
  const [sp, setSp] = useSearchParams();
  const type = sp.get('type') || '';
  const { data, error, reload } = useApi<Row[]>(`/api/admin/articles${type ? `?type=${type}` : ''}`);
  return (
    <>
      <AdminHeader title="Articles & buying guides" subtitle="Blog posts, buying guides and reviews. Draft templates are ready for you to fill in." actions={<Link to="/admin/articles/new" className="btn-primary"><Plus className="h-4 w-4" /> New article</Link>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {[['', 'All'], ['guide', 'Buying guides'], ['review', 'Reviews'], ['blog', 'Blog']].map(([v, l]) => (
          <button key={v} type="button" onClick={() => setSp(v ? { type: v } : {})} aria-pressed={type === v} className={`chip min-h-9 ${type === v ? 'border-electric-600 bg-electric-700 text-white' : 'border-slate-300 bg-white'}`}>{l}</button>
        ))}
      </div>
      {error && <ErrorState message={error.message} onRetry={reload} />}
      {data && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="p-3">Title</th><th className="p-3">Type</th><th className="p-3">Category</th><th className="p-3">Updated</th><th className="p-3">Status</th></tr></thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-500">No articles yet.</td></tr>}
              {data.map((a) => (
                <tr key={a.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-3"><Link to={`/admin/articles/${a.id}`} className="font-semibold hover:text-electric-700">{a.title}</Link><p className="text-xs text-slate-500">{a.path}</p></td>
                  <td className="p-3 capitalize">{a.type}</td><td className="p-3">{a.category_name ?? '—'}</td><td className="p-3">{formatDate(a.updated_at)}</td><td className="p-3"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
