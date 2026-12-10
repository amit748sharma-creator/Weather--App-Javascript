import { useState } from 'react';
import { Mail, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { AdminCard, AdminHeader, StatusBadge, confirmDanger } from './ui';
import { ErrorState } from '../components/ui';

interface Msg { id: number; name: string; email: string; subject: string; message: string; status: string; created_at: string }

export default function Messages() {
  const [filter, setFilter] = useState('');
  const { data, error, reload } = useApi<Msg[]>(`/api/admin/contact${filter ? `?status=${filter}` : ''}`);
  const act = async (m: Msg, status: string) => { await api(`/api/admin/contact/${m.id}`, { method: 'PUT', body: { status } }); clearApiCache(); reload(); };
  const del = async (m: Msg) => { if (confirmDanger('Delete this message permanently?')) { await api(`/api/admin/contact/${m.id}`, { method: 'DELETE' }); clearApiCache(); reload(); } };
  return (
    <>
      <AdminHeader title="Contact messages" subtitle="Messages from the contact form are stored here. No email is sent automatically." />
      <div className="mb-4 flex flex-wrap gap-2">
        {[['', 'Inbox'], ['new', 'New'], ['read', 'Read'], ['archived', 'Archived']].map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} className={`chip min-h-9 ${filter === v ? 'border-electric-600 bg-electric-700 text-white' : 'border-slate-300 bg-white'}`}>{l}</button>)}
      </div>
      {error && <ErrorState message={error.message} onRetry={reload} />}
      {data?.length === 0 && <div className="card p-10 text-center text-slate-500">No messages.</div>}
      <div className="space-y-3">
        {data?.map((m) => (
          <AdminCard key={m.id}>
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{m.subject || '(no subject)'} <StatusBadge status={m.status} /></p>
                <p className="text-sm text-slate-600">{m.name} · <a className="text-electric-700 underline" href={`mailto:${m.email}`}>{m.email}</a> · {new Date(m.created_at).toLocaleString('en-IN')}</p>
              </div>
              <a className="btn-outline" href={`mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'Your message to Scientific World'))}`}><Mail className="h-4 w-4" /> Reply</a>
            </div>
            <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{m.message}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {m.status !== 'read' && <button className="btn-outline" onClick={() => act(m, 'read')}>Mark read</button>}
              {m.status !== 'archived' && <button className="btn-outline" onClick={() => act(m, 'archived')}>Archive</button>}
              <button className="btn text-red-700 hover:bg-red-50" onClick={() => del(m)}><Trash2 className="h-4 w-4" /> Delete</button>
            </div>
          </AdminCard>
        ))}
      </div>
    </>
  );
}
