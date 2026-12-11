import { createContext, useCallback, useContext, useState, type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';

// ---------- toasts
type Toast = { id: number; kind: 'ok' | 'error'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`flex items-start gap-2 rounded-xl border p-3 text-sm shadow-lg ${t.kind === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900'}`}>
            {t.kind === 'ok' ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <AlertTriangle className="h-5 w-5 shrink-0" />}
            <span className="flex-1">{t.text}</span>
            <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------- form fields
export function Field({ label, error, hint, children, id }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

type Common = { label: string; name: string; error?: string; hint?: ReactNode };
export function TextInput({ label, name, error, hint, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return <Field label={label} error={error} hint={hint} id={`f-${name}`}><input id={`f-${name}`} name={name} className="input" aria-invalid={!!error} {...rest} /></Field>;
}
export function PasswordField({ label, name, error, hint, ...rest }: Common & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return <Field label={label} error={error} hint={hint} id={`f-${name}`}><PasswordInput id={`f-${name}`} name={name} aria-invalid={!!error} {...rest} /></Field>;
}
export function TextArea({ label, name, error, hint, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <Field label={label} error={error} hint={hint} id={`f-${name}`}><textarea id={`f-${name}`} name={name} className="input min-h-24 font-[inherit]" aria-invalid={!!error} {...rest} /></Field>;
}
export function Select({ label, name, error, hint, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  return <Field label={label} error={error} hint={hint} id={`f-${name}`}><select id={`f-${name}`} name={name} className="input" aria-invalid={!!error} {...rest}>{children}</select></Field>;
}
export function Checkbox({ label, checked, onChange, name }: { label: string; checked: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <label htmlFor={`f-${name}`} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800">
      <input id={`f-${name}`} type="checkbox" className="h-4 w-4 accent-electric-600" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

export function AdminCard({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card min-w-0 p-4 sm:p-6">
      {(title || actions) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2">{title && <h2 className="font-sans text-lg font-semibold text-slate-900">{title}</h2>}{actions}</div>}
      {children}
    </section>
  );
}

export function AdminHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls = status === 'published' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : status === 'new' ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-slate-200 bg-slate-100 text-slate-700';
  return <span className={`chip capitalize ${cls}`}>{status}</span>;
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

/** Horizontal bar list — used for simple, accessible analytics. */
export function BarList({ rows, empty = 'No data yet' }: { rows: { label: ReactNode; value: number; key: string }[]; empty?: string }) {
  if (!rows.length) return <p className="text-sm text-slate-500">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex justify-between gap-3 text-sm"><span className="min-w-0 truncate text-slate-800">{r.label}</span><span className="font-semibold tabular-nums text-slate-900">{r.value.toLocaleString('en-IN')}</span></div>
          <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-electric-600" style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function confirmDanger(message: string) { return window.confirm(message); }
