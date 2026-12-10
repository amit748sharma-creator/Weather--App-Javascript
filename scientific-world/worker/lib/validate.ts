import { HttpError } from './http';
import { slugify } from '../../shared/format';

export type FieldErrors = Record<string, string>;

export class Validator {
  errors: FieldErrors = {};
  constructor(private data: Record<string, unknown>) {}

  private raw(key: string) { return this.data[key]; }
  fail(key: string, msg: string) { if (!this.errors[key]) this.errors[key] = msg; }

  str(key: string, opts: { required?: boolean; max?: number; min?: number; def?: string } = {}): string {
    const v = this.raw(key);
    if (v === undefined || v === null || v === '') {
      if (opts.required) this.fail(key, 'This field is required');
      return opts.def ?? '';
    }
    if (typeof v !== 'string' && typeof v !== 'number') { this.fail(key, 'Must be text'); return opts.def ?? ''; }
    const s = String(v).trim();
    if (opts.required && !s) this.fail(key, 'This field is required');
    if (opts.max && s.length > opts.max) this.fail(key, `Must be at most ${opts.max} characters`);
    if (opts.min && s.length < opts.min) this.fail(key, `Must be at least ${opts.min} characters`);
    return s;
  }

  slug(key: string, fallbackFrom: string): string {
    const s = this.str(key, { max: 120 });
    const out = slugify(s || fallbackFrom);
    if (!out) this.fail(key, 'A valid slug is required');
    return out;
  }

  /** https URL or site-relative path; empty allowed unless required. */
  url(key: string, opts: { required?: boolean; httpsOnly?: boolean; allowRelative?: boolean } = {}): string {
    const s = this.str(key, { required: opts.required, max: 2048 });
    if (!s) return '';
    if (opts.allowRelative && s.startsWith('/') && !s.startsWith('//')) return s;
    if (!isSafeHttpUrl(s, opts.httpsOnly ?? false)) this.fail(key, opts.httpsOnly ? 'Must be a valid https:// URL' : 'Must be a valid http(s) URL');
    return s;
  }

  email(key: string, opts: { required?: boolean } = {}): string {
    const s = this.str(key, { required: opts.required, max: 254 });
    if (s && !/^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/.test(s)) this.fail(key, 'Must be a valid email address');
    return s.toLowerCase();
  }

  int(key: string, opts: { min?: number; max?: number; nullable?: boolean; def?: number } = {}): number | null {
    const v = this.raw(key);
    if (v === undefined || v === null || v === '') {
      return opts.nullable ? null : opts.def ?? 0;
    }
    const n = typeof v === 'number' ? v : Number(String(v).trim());
    if (!Number.isInteger(n)) { this.fail(key, 'Must be a whole number'); return null; }
    if (opts.min !== undefined && n < opts.min) this.fail(key, `Must be at least ${opts.min}`);
    if (opts.max !== undefined && n > opts.max) this.fail(key, `Must be at most ${opts.max}`);
    return n;
  }

  /** Rupee amount (accepts "1,299.50") converted to integer paise. */
  rupeesToPaise(key: string): number | null {
    const v = this.raw(key);
    if (v === undefined || v === null || v === '') return null;
    const n = typeof v === 'number' ? v : Number(String(v).replace(/[₹,\s]/g, ''));
    if (!Number.isFinite(n) || n < 0 || n > 100_000_000) { this.fail(key, 'Must be a valid price in rupees'); return null; }
    return Math.round(n * 100);
  }

  num(key: string, opts: { min?: number; max?: number } = {}): number | null {
    const v = this.raw(key);
    if (v === undefined || v === null || v === '') return null;
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) { this.fail(key, 'Must be a number'); return null; }
    if (opts.min !== undefined && n < opts.min) this.fail(key, `Must be at least ${opts.min}`);
    if (opts.max !== undefined && n > opts.max) this.fail(key, `Must be at most ${opts.max}`);
    return n;
  }

  bool(key: string): boolean {
    const v = this.raw(key);
    return v === true || v === 1 || v === '1' || v === 'true' || v === 'yes' || v === 'on';
  }

  oneOf<T extends string>(key: string, values: readonly T[], def: T): T {
    const v = this.raw(key);
    if (v === undefined || v === null || v === '') return def;
    if (!values.includes(v as T)) { this.fail(key, `Must be one of: ${values.join(', ')}`); return def; }
    return v as T;
  }

  date(key: string): string | null {
    const s = this.str(key, { max: 40 });
    if (!s) return null;
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) { this.fail(key, 'Must be a valid date'); return null; }
    return d.toISOString();
  }

  stringList(key: string, opts: { maxItems?: number; maxLen?: number } = {}): string[] {
    const v = this.raw(key);
    if (v === undefined || v === null || v === '') return [];
    const arr = Array.isArray(v) ? v : String(v).split('\n');
    const out = arr.map((x) => String(x).trim()).filter(Boolean);
    if (out.length > (opts.maxItems ?? 50)) this.fail(key, `At most ${opts.maxItems ?? 50} items`);
    if (out.some((x) => x.length > (opts.maxLen ?? 500))) this.fail(key, `Each item must be at most ${opts.maxLen ?? 500} characters`);
    return out.slice(0, opts.maxItems ?? 50);
  }

  urlList(key: string, maxItems = 12): string[] {
    const list = this.stringList(key, { maxItems, maxLen: 2048 });
    for (const u of list) if (!isSafeHttpUrl(u, false) && !(u.startsWith('/') && !u.startsWith('//'))) this.fail(key, `Invalid image URL: ${u.slice(0, 80)}`);
    return list;
  }

  /** Accepts [{key,value}] or "Key: Value" lines. */
  specs(key: string): { key: string; value: string }[] {
    const v = this.raw(key);
    if (v === undefined || v === null || v === '') return [];
    let pairs: { key: string; value: string }[];
    if (Array.isArray(v)) {
      pairs = v.map((x) => ({ key: String((x as { key?: unknown })?.key ?? '').trim(), value: String((x as { value?: unknown })?.value ?? '').trim() }));
    } else {
      pairs = String(v).split('\n').map((line) => {
        const i = line.indexOf(':');
        return i === -1 ? { key: line.trim(), value: '' } : { key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() };
      });
    }
    pairs = pairs.filter((p) => p.key && p.value);
    if (pairs.length > 80) this.fail(key, 'At most 80 specifications');
    if (pairs.some((p) => p.key.length > 100 || p.value.length > 500)) this.fail(key, 'Specification too long');
    return pairs.slice(0, 80);
  }

  idList(key: string): number[] {
    const v = this.raw(key);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 50);
  }

  assert() {
    if (Object.keys(this.errors).length) throw new HttpError(422, 'Please fix the highlighted fields', this.errors);
  }
}

export function isSafeHttpUrl(s: string, httpsOnly: boolean): boolean {
  let u: URL;
  try { u = new URL(s); } catch { return false; }
  if (httpsOnly ? u.protocol !== 'https:' : !['http:', 'https:'].includes(u.protocol)) return false;
  if (u.username || u.password) return false;
  if (!u.hostname.includes('.')) return false;
  return true;
}

export function hostMatches(host: string, allowed: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  const list = allowed.split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (list.length === 0) return true;
  return list.some((d) => h === d || h.endsWith('.' + d));
}

/**
 * Validates an affiliate destination. Must be https, must not point back to this site,
 * and must match the network's allowed domains when configured.
 */
export function checkAffiliateUrl(url: string, siteHost: string | null, allowedDomains: string): string | null {
  if (!isSafeHttpUrl(url, true)) return 'Affiliate URL must be a valid https:// link';
  const host = new URL(url).hostname.toLowerCase();
  if (siteHost && (host === siteHost.toLowerCase())) return 'Affiliate URL cannot point to this website';
  if (!hostMatches(host, allowedDomains)) return `Affiliate URL host "${host}" is not in this network's allowed domains (${allowedDomains})`;
  return null;
}

export function likeEscape(s: string): string {
  return s.replace(/[\\%_]/g, (c) => '\\' + c);
}
