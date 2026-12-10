import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate, Link } from 'react-router';
import { BarChart3, FileText, FolderTree, LayoutDashboard, LogOut, Mail, Menu, Network, Package, Settings, X, ExternalLink } from 'lucide-react';
import { api, setCsrfToken } from '../lib/api';
import { LogoMark } from '../components/Logo';
import { ToastProvider } from './ui';
import Login from './Login';

const Dashboard = lazy(() => import('./Dashboard'));
const Products = lazy(() => import('./Products'));
const ProductForm = lazy(() => import('./ProductForm'));
const Categories = lazy(() => import('./Categories'));
const Articles = lazy(() => import('./Articles'));
const ArticleForm = lazy(() => import('./ArticleForm'));
const Networks = lazy(() => import('./Networks'));
const Analytics = lazy(() => import('./Analytics'));
const SettingsPage = lazy(() => import('./SettingsPage'));
const Messages = lazy(() => import('./Messages'));

interface Me { email: string; name: string; csrf_token: string }
const AuthCtx = createContext<{ me: Me | null; setMe: (m: Me | null) => void }>({ me: null, setMe: () => {} });
export const useAuth = () => useContext(AuthCtx);

const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/articles', label: 'Articles & guides', icon: FileText },
  { to: '/admin/affiliate-networks', label: 'Affiliate networks', icon: Network },
  { to: '/admin/click-analytics', label: 'Click analytics', icon: BarChart3 },
  { to: '/admin/contact-submissions', label: 'Messages', icon: Mail },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

function Shell({ children }: { children: React.ReactNode }) {
  const { me, setMe } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [prev, setPrev] = useState(loc.pathname);
  if (prev !== loc.pathname) { setPrev(loc.pathname); setOpen(false); }
  const logout = async () => {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch { /* ignore */ }
    setCsrfToken(''); setMe(null); nav('/admin/login');
  };
  const sidebar = (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${isActive ? 'bg-ink-800 text-cyan-glow' : 'text-slate-300 hover:bg-ink-850 hover:text-white'}`}>
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" /> {label}
        </NavLink>
      ))}
    </nav>
  );
  return (
    <div className="min-h-screen bg-slate-100 lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="hidden border-r border-ink-800 bg-ink-950 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <Link to="/admin/dashboard" className="mb-6 flex items-center gap-2 px-2 text-white"><LogoMark size={30} /><span className="font-display text-sm font-bold tracking-[0.08em]">SW ADMIN</span></Link>
        {sidebar}
        <div className="mt-auto space-y-1 border-t border-ink-800 pt-4">
          <a href="/" target="_blank" rel="noopener" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-slate-300 hover:text-white"><ExternalLink className="h-4 w-4" /> View website</a>
          <p className="truncate px-3 text-xs text-slate-500">{me?.email}</p>
          <button type="button" onClick={logout} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-slate-300 hover:text-white"><LogOut className="h-4 w-4" /> Sign out</button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink-800 bg-ink-950 px-4 text-white lg:hidden">
          <button type="button" onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-xl border border-ink-800" aria-label="Open admin menu"><Menu className="h-5 w-5" /></button>
          <LogoMark size={26} /><span className="font-display text-sm font-bold tracking-[0.08em]">SW ADMIN</span>
        </header>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <button type="button" className="absolute inset-0 bg-black/60" aria-label="Close menu" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-[min(290px,85vw)] flex-col overflow-y-auto bg-ink-950 p-4">
              <button type="button" onClick={() => setOpen(false)} className="mb-4 grid h-11 w-11 place-items-center self-end rounded-xl border border-ink-800 text-white" aria-label="Close menu"><X className="h-5 w-5" /></button>
              {sidebar}
              <div className="mt-6 border-t border-ink-800 pt-4">
                <a href="/" target="_blank" rel="noopener" className="flex min-h-11 items-center gap-3 px-3 text-sm text-slate-300">View website</a>
                <button type="button" onClick={logout} className="flex min-h-11 items-center gap-3 px-3 text-sm text-slate-300">Sign out</button>
              </div>
            </div>
          </div>
        )}
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
          <Suspense fallback={<div className="skeleton h-40" />}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [me, setMeState] = useState<Me | null>(null);
  const [checked, setChecked] = useState(false);
  const loc = useLocation();
  const setMe = useCallback((m: Me | null) => { setMeState(m); setCsrfToken(m?.csrf_token ?? ''); }, []);
  useEffect(() => {
    document.title = 'Admin — SCIENTIFIC WORLD';
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
    robots.content = 'noindex, nofollow';
    api<Me>('/api/admin/me').then(setMe).catch(() => setMe(null)).finally(() => setChecked(true));
  }, [setMe]);

  if (!checked) return <div className="grid min-h-screen place-items-center bg-ink-950"><LogoMark size={56} className="animate-spin" /></div>;
  const authed = !!me;
  return (
    <AuthCtx.Provider value={{ me, setMe }}>
      <ToastProvider>
        <Routes>
          <Route path="login" element={authed ? <Navigate to={(loc.state as { from?: string })?.from || '/admin/dashboard'} replace /> : <Login />} />
          <Route path="*" element={!authed ? <Navigate to="/admin/login" replace state={{ from: loc.pathname }} /> : (
            <Shell>
              <Routes>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="products" element={<Products />} />
                <Route path="products/new" element={<ProductForm />} />
                <Route path="products/:id" element={<ProductForm />} />
                <Route path="categories" element={<Categories />} />
                <Route path="articles" element={<Articles />} />
                <Route path="articles/new" element={<ArticleForm />} />
                <Route path="articles/:id" element={<ArticleForm />} />
                <Route path="affiliate-networks" element={<Networks />} />
                <Route path="click-analytics" element={<Analytics />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="contact-submissions" element={<Messages />} />
                <Route path="*" element={<p className="text-slate-600">Page not found. <Link className="underline" to="/admin/dashboard">Go to dashboard</Link></p>} />
              </Routes>
            </Shell>
          )} />
        </Routes>
      </ToastProvider>
    </AuthCtx.Provider>
  );
}
