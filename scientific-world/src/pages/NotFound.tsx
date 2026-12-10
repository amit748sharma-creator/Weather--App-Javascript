import { Link } from 'react-router';
import { useMeta } from '../lib/meta';
import { LogoMark } from '../components/Logo';

export default function NotFound() {
  useMeta('Page not found');
  return (
    <div className="container-sw flex flex-col items-center py-20 text-center">
      <LogoMark size={72} className="animate-[spin_20s_linear_infinite]" />
      <p className="mt-6 font-display text-6xl font-bold text-slate-900">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-slate-900">This page drifted out of orbit</h1>
      <p className="mt-2 max-w-md text-slate-600">The page you are looking for doesn’t exist or has been moved.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">Go home</Link>
        <Link to="/categories" className="btn-outline">Browse categories</Link>
        <Link to="/search" className="btn-outline">Search</Link>
      </div>
    </div>
  );
}
