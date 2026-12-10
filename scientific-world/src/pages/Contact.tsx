import { useState, type FormEvent } from 'react';
import { Mail, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useMeta } from '../lib/meta';
import { useSettings } from '../lib/settings';
import { Breadcrumbs, PageHeader } from '../components/ui';

export default function Contact() {
  useMeta('Contact us', 'Get in touch with the Scientific World team.');
  const s = useSettings();
  const [startedAt] = useState(() => Date.now());
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setStatus('sending'); setErrors({}); setMessage('');
    try {
      const r = await api<{ message: string }>('/api/contact', { method: 'POST', body: { ...f, started_at: startedAt } });
      setStatus('done'); setMessage(r.message);
    } catch (err) {
      setStatus('idle');
      if (err instanceof ApiError) { setMessage(err.message); setErrors(err.details ?? {}); } else setMessage('Something went wrong.');
    }
  };
  const field = (name: string, label: string, el: React.ReactNode) => (
    <div>
      <label htmlFor={`c-${name}`} className="label">{label}</label>
      {el}
      {errors[name] && <p id={`c-${name}-err`} className="mt-1 text-sm text-red-700">{errors[name]}</p>}
    </div>
  );
  return (
    <>
      <PageHeader title="Contact us" subtitle="Questions, corrections, or partnership enquiries — we read every message."><Breadcrumbs items={[{ label: 'Contact' }]} /></PageHeader>
      <div className="container-sw grid gap-8 py-10 lg:grid-cols-[1fr_340px]">
        <div className="card p-5 sm:p-8">
          {status === 'done' ? (
            <div role="status" className="flex flex-col items-center py-10 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-600" aria-hidden="true" />
              <h2 className="mt-3 text-2xl font-semibold">Message received</h2>
              <p className="mt-2 max-w-md text-slate-600">{message}</p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              {message && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{message}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                {field('name', 'Your name', <input id="c-name" name="name" required minLength={2} maxLength={100} autoComplete="name" className="input" aria-invalid={!!errors.name} />)}
                {field('email', 'Email address', <input id="c-email" name="email" type="email" required maxLength={254} autoComplete="email" className="input" aria-invalid={!!errors.email} />)}
              </div>
              {field('subject', 'Subject (optional)', <input id="c-subject" name="subject" maxLength={150} className="input" />)}
              {field('message', 'Message', <textarea id="c-message" name="message" required minLength={10} maxLength={5000} rows={6} className="input" aria-invalid={!!errors.message} />)}
              {/* Honeypot field for bots — hidden from people and screen readers */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="c-website">Website</label>
                <input id="c-website" name="website" tabIndex={-1} autoComplete="off" />
              </div>
              <p className="text-xs text-slate-500">We store your message securely so our team can read and reply to it. See our <a href="/privacy-policy" className="underline">privacy policy</a>.</p>
              <button type="submit" disabled={status === 'sending'} className="btn-primary w-full sm:w-auto">{status === 'sending' ? 'Sending…' : 'Send message'}</button>
            </form>
          )}
        </div>
        <aside className="space-y-3">
          {s.contact_email && <p className="card flex gap-3 p-4 text-sm"><Mail className="h-5 w-5 text-electric-600" aria-hidden="true" /><a href={`mailto:${s.contact_email}`} className="break-all text-electric-700 underline">{s.contact_email}</a></p>}
          {s.contact_phone && <p className="card flex gap-3 p-4 text-sm"><Phone className="h-5 w-5 text-electric-600" aria-hidden="true" />{s.contact_phone}</p>}
          {s.contact_address && <p className="card flex gap-3 whitespace-pre-line p-4 text-sm"><MapPin className="h-5 w-5 shrink-0 text-electric-600" aria-hidden="true" />{s.contact_address}</p>}
          <div className="card p-4 text-sm text-slate-600">For price corrections, please include the product link and where you saw a different price.</div>
        </aside>
      </div>
    </>
  );
}
