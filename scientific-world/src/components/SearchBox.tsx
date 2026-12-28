import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from 'react';
import { useNavigate } from 'react-router';
import { FolderOpen, Search, Sparkles } from 'lucide-react';
import { api, qs } from '../lib/api';

interface Suggestions {
  products: { slug: string; name: string; image_url: string; brand: string; category_name: string | null }[];
  categories: { name: string; url: string }[];
  did_you_mean: string | null;
}

type Item = { key: string; to: string; label: string; kind: 'search' | 'fix' | 'cat' | 'product'; sub?: string; image?: string };

interface Props {
  id: string;
  placeholder: string;
  inputClassName: string;
  /** Classes for the dropdown's position and width. */
  panelClassName?: string;
  showIcon?: boolean;
  iconClassName?: string;
  initialValue?: string;
  inputRef?: Ref<HTMLInputElement>;
  children?: React.ReactNode;
  formClassName?: string;
  onDone?: () => void;
}

const searchUrl = (term: string) => `/search?q=${encodeURIComponent(term)}`;

/** Search input with live suggestions: products, categories and "did you mean". */
export function SearchBox({ id, placeholder, inputClassName, panelClassName = 'left-0 right-0', showIcon = true, iconClassName, initialValue = '', inputRef, children, formClassName, onDone }: Props) {
  const [q, setQ] = useState(initialValue);
  const [data, setData] = useState<Suggestions | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const nav = useNavigate();
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api<Suggestions>(`/api/suggest${qs({ q: term })}`, { signal: ctrl.signal })
        .then((d) => { setData(d); setActive(-1); })
        .catch(() => { /* suggestions are optional */ });
    }, 160);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [term]);

  useEffect(() => {
    const close = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const items: Item[] = [];
  if (term.length >= 2 && data) {
    if (data.did_you_mean) items.push({ key: 'fix', to: searchUrl(data.did_you_mean), label: data.did_you_mean, kind: 'fix' });
    for (const p of data.products) items.push({ key: 'p' + p.slug, to: `/products/${p.slug}`, label: p.name, kind: 'product', sub: [p.brand, p.category_name].filter(Boolean).join(' · '), image: p.image_url });
    for (const c of data.categories) items.push({ key: 'c' + c.url, to: c.url, label: c.name, kind: 'cat' });
  }
  if (term) items.push({ key: 'search', to: searchUrl(term), label: term, kind: 'search' });
  const show = open && term.length >= 2 && items.length > 0;

  const go = (to: string) => { setOpen(false); setActive(-1); nav(to); onDone?.(); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (show && active >= 0 && items[active]) return go(items[active].to);
    if (term) go(searchUrl(term));
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % Math.max(1, items.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
    else if (e.key === 'Escape') { setOpen(false); setActive(-1); }
  };

  return (
    <form onSubmit={submit} role="search" className={formClassName}>
      <label htmlFor={id} className="sr-only">Search products</label>
      <div ref={wrap} className="relative flex-1">
        {showIcon && <Search className={iconClassName ?? 'pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400'} aria-hidden="true" />}
        <input
          ref={inputRef} id={id} type="search" value={q} placeholder={placeholder} autoComplete="off" autoCorrect="off" spellCheck={false}
          role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
          className={inputClassName}
        />
        {show && (
          <ul id={listId} role="listbox" aria-label="Search suggestions"
            className={`absolute top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1.5 text-left shadow-xl ${panelClassName}`}>
            {items.map((it, i) => (
              <li key={it.key} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                onPointerDown={(e) => e.preventDefault()} onClick={() => go(it.to)} onMouseEnter={() => setActive(i)}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm ${i === active ? 'bg-neutral-100' : ''}`}>
                {it.kind === 'product' && (it.image
                  ? <img src={it.image} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md border border-neutral-200 bg-white object-contain" />
                  : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-neutral-100"><Search className="h-4 w-4 text-neutral-400" aria-hidden="true" /></span>)}
                {it.kind === 'cat' && <FolderOpen className="h-4 w-4 shrink-0 text-electric-600" aria-hidden="true" />}
                {it.kind === 'fix' && <Sparkles className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />}
                {it.kind === 'search' && <Search className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />}
                <span className="min-w-0 flex-1">
                  {it.kind === 'fix' && <span className="text-neutral-500">Did you mean </span>}
                  {it.kind === 'search' && <span className="text-neutral-500">Search for </span>}
                  <span className={`${it.kind === 'product' ? 'line-clamp-2 font-medium text-neutral-900' : 'font-medium text-neutral-900'}`}>
                    {it.kind === 'search' || it.kind === 'fix' ? `“${it.label}”` : it.label}
                  </span>
                  {it.kind === 'cat' && <span className="text-neutral-500"> · Category</span>}
                  {it.sub && <span className="block truncate text-xs text-neutral-500">{it.sub}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {children}
    </form>
  );
}
