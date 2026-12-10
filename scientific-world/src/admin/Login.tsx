import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { LogoMark } from '../components/Logo';
import { useAuth } from './AdminApp';

export default function Login() {
  const { setMe } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      setMe(await api('/api/admin/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed');
    } finally { setBusy(false); }
  };
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center text-white">
          <LogoMark size={56} />
          <h1 className="mt-4 text-2xl font-bold">Scientific World Admin</h1>
          <p className="mt-1 text-sm text-slate-400">Sign in to manage products and content.</p>
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6">
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <div><label htmlFor="email" className="label">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="input" /></div>
          <div><label htmlFor="password" className="label">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
          <button type="submit" disabled={busy} className="btn-primary w-full"><Lock className="h-4 w-4" /> {busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="text-center text-xs text-slate-500">Accounts are created with the <code>npm run admin:create</code> command. See ADMIN_GUIDE.md.</p>
        </form>
      </div>
    </div>
  );
}
