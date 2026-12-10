import { Link } from 'react-router';
import { ChevronRight, Home, PackageSearch } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatPaise, discountPercent, formatDate } from '../../shared/format';

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 overflow-x-auto">
      <ol className="flex min-w-0 items-center gap-1 whitespace-nowrap text-sm text-slate-500">
        <li><Link to="/" className="flex items-center hover:text-electric-700" aria-label="Home"><Home className="h-4 w-4" /></Link></li>
        {items.map((it, i) => (
          <li key={i} className="flex min-w-0 items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {it.to ? <Link to={it.to} className="hover:text-electric-700">{it.label}</Link> : <span aria-current="page" className="truncate font-medium text-slate-700">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, subtitle, children, dark = false }: { title: string; subtitle?: string; children?: ReactNode; dark?: boolean }) {
  return (
    <div className={dark ? 'border-b border-ink-800 bg-ink-950 text-white' : 'border-b border-slate-200 bg-white'}>
      <div className="container-sw py-8 sm:py-10">
        {children}
        <h1 className={`text-3xl font-bold sm:text-4xl ${dark ? 'text-white' : 'text-slate-900'}`}>{title}</h1>
        {subtitle && <p className={`mt-2 max-w-3xl text-base ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{subtitle}</p>}
      </div>
    </div>
  );
}

export function SectionHeader({ title, subtitle, link, linkLabel = 'View all', dark = false }: { title: string; subtitle?: string; link?: string; linkLabel?: string; dark?: boolean }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className={`text-2xl font-semibold sm:text-[26px] ${dark ? 'text-white' : 'text-slate-900'}`}>{title}</h2>
        {subtitle && <p className={`mt-1 text-[15px] ${dark ? 'text-slate-400' : 'text-slate-600'}`}>{subtitle}</p>}
      </div>
      {link && <Link to={link} className={`text-sm font-semibold ${dark ? 'text-cyan-glow hover:text-cyan-300' : 'text-electric-700 hover:text-electric-600'}`}>{linkLabel} →</Link>}
    </div>
  );
}

export function EmptyState({ title, message, action, icon }: { title: string; message?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-electric-600">{icon ?? <PackageSearch className="h-7 w-7" aria-hidden="true" />}</div>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      {message && <p className="mt-1 max-w-md text-sm text-slate-600">{message}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center border-red-200 bg-red-50 px-6 py-10 text-center">
      <p className="font-semibold text-red-800">Something went wrong</p>
      <p className="mt-1 text-sm text-red-700">{message}</p>
      {onRetry && <button type="button" className="btn-outline mt-4" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Price({ price, original, verifiedAt, size = 'md' }: { price: number | null; original: number | null; verifiedAt: string | null; size?: 'md' | 'lg' }) {
  const p = formatPaise(price);
  if (!p) return <span className={`${size === 'lg' ? 'text-lg' : 'text-sm'} font-semibold text-slate-600`}>Check latest price</span>;
  const pct = discountPercent(price, original, verifiedAt);
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`${size === 'lg' ? 'text-3xl' : 'text-xl'} font-bold text-slate-900`}>{p}</span>
      {pct !== null && <span className="text-sm text-slate-500 line-through">{formatPaise(original)}</span>}
      {pct !== null && <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-emerald-700">{pct}% off</span>}
      {verifiedAt && <span className="w-full text-xs text-slate-500">Price checked {formatDate(verifiedAt)}</span>}
    </span>
  );
}

export function Pagination({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3">
      <button type="button" className="btn-outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="text-sm text-slate-600">Page {page} of {pages}</span>
      <button type="button" className="btn-outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="skeleton aspect-[4/3] rounded-none" />
          <div className="space-y-3 p-4"><div className="skeleton h-3 w-1/3" /><div className="skeleton h-4 w-4/5" /><div className="skeleton h-6 w-1/3" /></div>
        </div>
      ))}
    </div>
  );
}
