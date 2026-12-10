// Formatting helpers shared by frontend and Worker.
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatPaise(paise: number | null | undefined): string | null {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return null;
  return inr.format(paise / 100);
}

/** Discount is only computed when both prices are known and the price was verified. */
export function discountPercent(price: number | null, original: number | null, verifiedAt: string | null): number | null {
  if (price == null || original == null || !verifiedAt) return null;
  if (original <= 0 || price <= 0 || original <= price) return null;
  const pct = Math.round(((original - price) / original) * 100);
  return pct >= 1 && pct <= 95 ? pct : null;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function readingTime(text: string): number {
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200));
}
