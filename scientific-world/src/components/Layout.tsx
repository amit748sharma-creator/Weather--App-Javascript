import { Outlet, useLocation, Link } from 'react-router';
import { Suspense, useEffect } from 'react';
import { GitCompareArrows, X } from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { compare, useIds } from '../lib/store';

function CompareBar() {
  const ids = useIds('sw_compare');
  const loc = useLocation();
  if (ids.length === 0 || loc.pathname === '/compare') return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-800 bg-ink-950/95 px-4 py-3 backdrop-blur" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <GitCompareArrows className="hidden h-5 w-5 text-cyan-glow min-[380px]:block" aria-hidden="true" />
        <p className="flex-1 text-sm text-slate-200"><strong className="text-white">{ids.length}</strong> of 4 selected</p>
        <button type="button" onClick={() => compare.clear()} className="btn px-3 text-slate-300 hover:text-white" aria-label="Clear comparison"><X className="h-4 w-4" /> <span className="hidden sm:inline">Clear</span></button>
        <Link to="/compare" className="btn-cyan">Compare now</Link>
      </div>
    </div>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main" className="flex-1 pb-20">
        <Suspense fallback={<div className="container-sw py-16" aria-busy="true"><div className="skeleton mx-auto h-8 w-48" /></div>}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <CompareBar />
    </div>
  );
}
