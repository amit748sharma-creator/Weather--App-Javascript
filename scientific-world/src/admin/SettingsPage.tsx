import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Copy } from 'lucide-react';
import type { HomeSectionConfig } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { useApi, clearApiCache } from '../lib/useApi';
import { AdminCard, AdminHeader, Checkbox, PasswordField, Select, TextArea, TextInput, useToast } from './ui';

const SOCIALS = ['youtube', 'instagram', 'threads', 'x', 'facebook', 'linkedin', 'telegram'];

export default function SettingsPage() {
  const { data } = useApi<Record<string, string>>('/api/admin/settings');
  const toast = useToast();
  const [f, setF] = useState<Record<string, string> | null>(null);
  const [social, setSocial] = useState<Record<string, string>>({});
  const [sections, setSections] = useState<HomeSectionConfig[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  if (data && !f) {
    setF(data);
    try { setSocial(JSON.parse(data.social_links || '{}')); } catch { setSocial({}); }
    try { setSections(JSON.parse(data.home_sections || '[]')); } catch { setSections([]); }
  }
  if (!f) return <div className="skeleton h-96" />;
  const set = (k: string, v: string) => setF((s) => ({ ...s!, [k]: v }));
  const save = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setErrors({});
    try {
      const saved = await api<Record<string, string>>('/api/admin/settings', { method: 'PUT', body: { ...f, social_links: social, home_sections: sections } });
      setF(saved); clearApiCache(); toast('ok', 'Settings saved');
    } catch (err) { if (err instanceof ApiError) { setErrors(err.details ?? {}); toast('error', err.message); } }
    finally { setSaving(false); }
  };
  const t = (k: string, l: string, hint?: string, type = 'text') => <TextInput label={l} name={k} type={type} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} error={errors[k]} hint={hint} />;
  const a = (k: string, l: string, hint?: string, rows = 3) => <TextArea label={l} name={k} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value)} error={errors[k]} hint={hint} rows={rows} />;
  const updSec = (i: number, patch: Partial<HomeSectionConfig>) => setSections((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const moveSec = (i: number, d: -1 | 1) => setSections((s) => { const n = [...s]; const j = i + d; if (j < 0 || j >= n.length) return s; [n[i], n[j]] = [n[j], n[i]]; return n; });

  return (
    <form onSubmit={save} noValidate>
      <AdminHeader title="Settings" subtitle="Website content and configuration. No code editing needed." actions={<button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>} />
      <div className="space-y-4">
        <AdminCard title="Website">
          <div className="grid gap-4 sm:grid-cols-2">
            {t('site_title', 'Website title')}{t('site_tagline', 'Tagline')}
            <div className="sm:col-span-2">{a('site_description', 'Website description (SEO)', 'Shown in Google results for the home page. ~155 characters.', 2)}</div>
            {t('site_url', 'Website address', 'e.g. https://scientific-world.yourname.workers.dev — used for canonical URLs and the sitemap. Leave empty to detect automatically.', 'url')}
            {t('logo_url', 'Custom logo URL', 'Optional square image. Leave empty to use the built-in atom logo.')}
            {t('default_og_image', 'Default social share image', 'Shown when pages are shared on WhatsApp, X, etc. (1200×630 recommended).')}
            {t('google_site_verification', 'Google Search Console verification code', 'Paste the whole meta tag from the HTML-tag verification method (or just its content value).')}
          </div>
        </AdminCard>
        <AdminCard title="Homepage hero">
          <div className="grid gap-4">{t('hero_title', 'Hero title', 'The last word is highlighted in cyan.')}{a('hero_subtitle', 'Hero subtitle', undefined, 2)}</div>
        </AdminCard>
        <AdminCard title="Homepage sections">
          <p className="mb-3 text-sm text-slate-600">Turn sections on or off, rename them and change their order. Product sections only appear when they contain published products.</p>
          <ul className="space-y-2">
            {sections.map((s, i) => (
              <li key={s.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[auto_1fr_120px_auto] sm:items-center">
                <Checkbox name={`sec-${s.id}`} label="Show" checked={s.enabled} onChange={(v) => updSec(i, { enabled: v })} />
                <div className="min-w-0">
                  <label htmlFor={`st-${s.id}`} className="sr-only">Section title</label>
                  <input id={`st-${s.id}`} className="input" value={s.title} onChange={(e) => updSec(i, { title: e.target.value })} />
                  <p className="mt-1 text-xs text-slate-500">Source: {s.source.kind} = {s.source.value}</p>
                </div>
                <Select label="Items" name={`sl-${s.id}`} value={String(s.limit)} onChange={(e) => updSec(i, { limit: Number(e.target.value) })}>{[3, 4, 6, 8, 12].map((n) => <option key={n} value={n}>{n}</option>)}</Select>
                <div className="flex">
                  <button type="button" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-30" disabled={i === 0} onClick={() => moveSec(i, -1)} aria-label={`Move ${s.title} up`}><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-30" disabled={i === sections.length - 1} onClick={() => moveSec(i, 1)} aria-label={`Move ${s.title} down`}><ArrowDown className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        </AdminCard>
        <AdminCard title="Contact & social">
          <div className="grid gap-4 sm:grid-cols-2">
            {t('contact_email', 'Public contact email', undefined, 'email')}{t('contact_phone', 'Public phone (optional)')}
            <div className="sm:col-span-2">{a('contact_address', 'Address (optional)', undefined, 2)}</div>
            {SOCIALS.map((k) => <TextInput key={k} label={`${k === 'x' ? 'X (Twitter)' : k === 'linkedin' ? 'LinkedIn' : k === 'youtube' ? 'YouTube' : k[0].toUpperCase() + k.slice(1)} URL`} name={`so-${k}`} type="url" placeholder="https://…" value={social[k] ?? ''} onChange={(e) => setSocial((s) => ({ ...s, [k]: e.target.value }))} />)}
            {errors.social_links && <p className="text-sm text-red-700 sm:col-span-2">{errors.social_links}</p>}
            <div className="sm:col-span-2">{t('newsletter_url', 'Newsletter sign-up link (optional)', 'If you use a free newsletter service, paste its public sign-up page link (https://). The homepage newsletter section only appears when this is set.', 'url')}</div>
          </div>
        </AdminCard>
        <AdminCard title="Text content">
          <div className="grid gap-4">
            {a('footer_text', 'Footer text', undefined, 2)}
            {a('affiliate_disclosure', 'Affiliate disclosure', 'Shown on the affiliate disclosure page and in product sections.', 4)}
            {a('about_text', 'About us page (Markdown)', 'Leave empty to use the default About text.', 8)}
          </div>
        </AdminCard>
        <ChangePassword />
        <RecoveryCodes />
      </div>
    </form>
  );
}

function ChangePassword() {
  const toast = useToast();
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [again, setAgain] = useState('');
  const [err, setErr] = useState('');
  const submit = async () => {
    setErr('');
    if (next !== again) { setErr('New passwords do not match'); return; }
    try { await api('/api/admin/change-password', { method: 'POST', body: { current_password: cur, new_password: next } }); toast('ok', 'Password changed. Use the new password next time you sign in, and update it in your password manager.'); setCur(''); setNext(''); setAgain(''); }
    catch (e) { setErr(e instanceof ApiError ? Object.values(e.details ?? {})[0] ?? e.message : 'Failed'); }
  };
  return (
    <AdminCard title="Change password">
      <div className="grid gap-4 sm:grid-cols-3" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (cur && next) submit(); } }}>
        <PasswordField label="Current password" name="cp" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
        <PasswordField label="New password" name="np" autoComplete="new-password" minLength={12} value={next} onChange={(e) => setNext(e.target.value)} hint="At least 12 characters. Tap the eye to check what you typed." />
        <PasswordField label="Repeat new password" name="np2" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      </div>
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
      <button type="button" className="btn-outline mt-4" onClick={submit} disabled={!cur || !next}>Change password</button>
    </AdminCard>
  );
}

function RecoveryCodes() {
  const toast = useToast();
  const [status, setStatus] = useState<{ total: number; unused: number; created_at: string | null } | null>(null);
  const [cur, setCur] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api<{ total: number; unused: number; created_at: string | null }>('/api/admin/recovery-codes').then(setStatus, () => setStatus(null)); }, []);
  useEffect(load, [load]);
  const generate = async () => {
    setErr(''); setBusy(true);
    try {
      const r = await api<{ codes: string[] }>('/api/admin/recovery-codes', { method: 'POST', body: { current_password: cur } });
      setCodes(r.codes); setCur(''); load();
    } catch (e) { setErr(e instanceof ApiError ? Object.values(e.details ?? {})[0] ?? e.message : 'Failed'); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    if (!codes) return;
    try { await navigator.clipboard.writeText(codes.join('\n')); toast('ok', 'Codes copied'); } catch { toast('error', 'Could not copy. Select and copy them by hand.'); }
  };
  return (
    <AdminCard title="Recovery codes (forgot password)">
      <p className="text-sm text-slate-600">
        If you forget your password, use one of these codes on the login page (<b>Forgot password?</b>) to set a new one. Each code works once.
        Save them somewhere safe, such as your phone&apos;s password manager or a written note. Anyone with a code and your email can change your password.
      </p>
      {status && (
        <p className="mt-3 text-sm font-medium text-neutral-900">
          {status.total === 0 ? 'You have no recovery codes yet.' : `${status.unused} of ${status.total} codes unused.`}
        </p>
      )}
      {codes ? (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">Save these now. They will not be shown again, and your old codes no longer work.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm tracking-wider text-neutral-900">
            {codes.map((c) => <li key={c} className="rounded-lg bg-white px-2 py-1.5 text-center">{c}</li>)}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-outline" onClick={copy}><Copy className="h-4 w-4" /> Copy codes</button>
            <button type="button" className="btn-outline" onClick={() => setCodes(null)}>I have saved them</button>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (cur && !busy) generate(); } }}>
          <PasswordField label="Current password" name="rc-cp" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} hint="Needed to make new codes." />
          <button type="button" className="btn-outline" onClick={generate} disabled={!cur || busy}>{busy ? 'Making codes…' : status?.total ? 'Make new codes' : 'Make recovery codes'}</button>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
    </AdminCard>
  );
}
