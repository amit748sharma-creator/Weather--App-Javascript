import { useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, Lock } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { LogoMark } from '../components/Logo';
import { useAuth } from './AdminApp';

export default function Login() {
  const { setMe } = useAuth();
  const [mode, setMode] = useState<'login' | 'recover'>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(''); setNotice('');
    try {
      setMe(await api('/api/admin/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally { setBusy(false); }
  };

  const recover = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(''); setNotice('');
    if (f.get('new_password') !== f.get('new_password2')) { setError('The two new passwords do not match.'); return; }
    setBusy(true);
    try {
      const r = await api<{ codes_left: number }>('/api/admin/recover', {
        method: 'POST',
        body: { email: f.get('email'), code: f.get('code'), new_password: f.get('new_password') },
      });
      setMode('login');
      setNotice(`Password changed. Sign in with your new password. ${r.codes_left} recovery code${r.codes_left === 1 ? '' : 's'} left${r.codes_left <= 3 ? ' — make new ones in Settings.' : '.'}`);
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.details ?? {})[0] ?? err.message : 'Could not reset the password');
    } finally { setBusy(false); }
  };

  const switchTo = (m: 'login' | 'recover') => { setMode(m); setError(''); setNotice(''); };

  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <LogoMark size={56} />
          <h1 className="mt-4 text-2xl font-bold">{mode === 'login' ? 'Scientific World Admin' : 'Reset your password'}</h1>
          <p className="mt-1 text-sm text-slate-400">{mode === 'login' ? 'Sign in to manage products and content.' : 'Use one of the recovery codes you saved from Settings.'}</p>
        </div>
        {mode === 'login' ? (
          <form key="login" onSubmit={submit} className="card space-y-4 p-6">
            {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div><label htmlFor="email" className="label">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="input" /></div>
            <div><label htmlFor="password" className="label">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
            <button type="submit" disabled={busy} className="btn-primary w-full"><Lock className="h-4 w-4" /> {busy ? 'Signing in…' : 'Sign in'}</button>
            <button type="button" onClick={() => switchTo('recover')} className="block w-full text-center text-sm font-medium text-electric-700 hover:underline">Forgot password?</button>
          </form>
        ) : (
          <form key="recover" onSubmit={recover} className="card space-y-4 p-6">
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div><label htmlFor="r-email" className="label">Email</label><input id="r-email" name="email" type="email" required autoComplete="username" className="input" /></div>
            <div>
              <label htmlFor="r-code" className="label">Recovery code</label>
              <input id="r-code" name="code" required autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX" className="input font-mono tracking-wider" />
              <p className="mt-1 text-xs text-slate-500">Each code works once.</p>
            </div>
            <div><label htmlFor="r-np" className="label">New password</label><input id="r-np" name="new_password" type="password" required minLength={12} autoComplete="new-password" className="input" /><p className="mt-1 text-xs text-slate-500">At least 12 characters.</p></div>
            <div><label htmlFor="r-np2" className="label">Repeat new password</label><input id="r-np2" name="new_password2" type="password" required minLength={12} autoComplete="new-password" className="input" /></div>
            <button type="submit" disabled={busy} className="btn-primary w-full"><KeyRound className="h-4 w-4" /> {busy ? 'Saving…' : 'Set new password'}</button>
            <p className="text-xs text-slate-500">No recovery codes? The site owner can reset the password with the <code>npm run admin:create</code> command (see ADMIN_GUIDE.md).</p>
            <button type="button" onClick={() => switchTo('login')} className="mx-auto flex items-center gap-1 text-sm font-medium text-electric-700 hover:underline"><ArrowLeft className="h-4 w-4" /> Back to sign in</button>
          </form>
        )}
      </div>
    </div>
  );
}
