import type { Env } from '../env';
import { getAllSettings, siteOrigin } from '../lib/settings';
import { articlePath, type Row } from '../lib/mappers';
import { getPublishedArticle, getPublishedProduct } from './public';
import { markdownToText } from '../../shared/markdown';
import { withSecurityHeaders } from '../lib/http';

interface PageMeta {
  title: string;
  description: string;
  canonicalPath: string;
  status: number;
  noindex?: boolean;
  ogType?: string;
  image?: string;
  jsonLd: unknown[];
}

const STATIC_PAGES: Record<string, [string, string, boolean?]> = {
  '/categories': ['All categories', 'Browse every Scientific World category: technology, AI tools, science & space, creator equipment, gaming, fitness and more.'],
  '/products': ['All products', 'Browse and filter all products on Scientific World by category, brand, merchant and price.'],
  '/deals': ['Best deals', 'Current best deals picked by Scientific World. Prices verified on the date shown.'],
  '/trending': ['Trending products', 'Products Scientific World readers are checking out right now.'],
  '/latest': ['Latest products', 'The newest products added to Scientific World.'],
  '/editors-choice': ["Editor's choice", "Products our editors recommend after research and comparison."],
  '/guides': ['Buying guides', 'Honest buying guides for gadgets, AI tools, science products and creator equipment.'],
  '/reviews': ['Product reviews', 'In-depth product reviews from Scientific World.'],
  '/blog': ['Blog & articles', 'Articles on science, space, technology and discovery.'],
  '/about': ['About us', 'About Scientific World — a science, technology and product discovery brand for India.'],
  '/contact': ['Contact us', 'Get in touch with the Scientific World team.'],
  '/privacy-policy': ['Privacy policy', 'How Scientific World collects, uses and protects information.'],
  '/terms': ['Terms and conditions', 'Terms and conditions for using Scientific World.'],
  '/affiliate-disclosure': ['Affiliate disclosure', 'How Scientific World earns money through affiliate links.'],
  '/disclaimer': ['Disclaimer', 'Important information about prices, availability and product information on Scientific World.'],
  '/compare': ['Compare products', 'Compare up to four products side by side.', true],
  '/wishlist': ['Your wishlist', 'Products you saved on this device.', true],
  '/search': ['Search', 'Search Scientific World.', true],
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

function breadcrumb(origin: string, items: [string, string][]) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + path })),
  };
}

async function resolveMeta(env: Env, path: string, origin: string, s: Record<string, string>): Promise<PageMeta> {
  const site = s.site_title || 'SCIENTIFIC WORLD';
  const desc = s.site_description || '';
  const base = { status: 200, jsonLd: [] as unknown[] };
  const p = path.replace(/\/+$/, '') || '/';

  if (p === '/') return { ...base, title: `${site} — ${s.site_tagline || 'Explore. Discover. Upgrade.'}`, description: desc, canonicalPath: '/' };
  if (p.startsWith('/admin')) return { ...base, title: `Admin — ${site}`, description: '', canonicalPath: p, noindex: true };
  if (STATIC_PAGES[p]) {
    const [t, d, noindex] = STATIC_PAGES[p];
    return { ...base, title: `${t} — ${site}`, description: d, canonicalPath: p, noindex };
  }

  let m = /^\/categories\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?$/.exec(p);
  if (m) {
    const cat = await env.DB.prepare('SELECT * FROM categories WHERE slug = ? AND is_visible = 1').bind(m[1]).first<Row>();
    if (cat && m[2]) {
      const sub = await env.DB.prepare('SELECT * FROM subcategories WHERE category_id = ? AND slug = ? AND is_visible = 1').bind(cat.id, m[2]).first<Row>();
      if (sub) return {
        ...base, title: `${sub.name} — ${cat.name} — ${site}`, canonicalPath: p,
        description: sub.description || `Discover ${sub.name.toLowerCase()} in ${cat.name} on Scientific World, with honest comparisons and prices in ₹.`,
        jsonLd: [breadcrumb(origin, [['Home', '/'], ['Categories', '/categories'], [cat.name, `/categories/${cat.slug}`], [sub.name, p]])],
      };
    } else if (cat) {
      return {
        ...base, title: `${cat.seo_title || cat.name} — ${site}`, description: cat.seo_description || cat.description, canonicalPath: p,
        image: cat.image_url || undefined,
        jsonLd: [breadcrumb(origin, [['Home', '/'], ['Categories', '/categories'], [cat.name, p]])],
      };
    }
    return notFoundMeta(site);
  }

  m = /^\/products\/([a-z0-9-]+)$/.exec(p);
  if (m) {
    const r = await getPublishedProduct(env, m[1]);
    if (!r) return notFoundMeta(site);
    const ld: unknown[] = [breadcrumb(origin, [['Home', '/'], ...(r.category_slug ? [[r.category_name, `/categories/${r.category_slug}`] as [string, string]] : []), [r.name, p]])];
    // Product structured data only when we have an accurate, verified price.
    if (r.price_paise != null && r.price_verified_at) {
      const offer: Record<string, unknown> = { '@type': 'Offer', price: (r.price_paise / 100).toFixed(2), priceCurrency: r.currency || 'INR', url: origin + p };
      if (r.availability === 'in_stock') offer.availability = 'https://schema.org/InStock';
      if (r.availability === 'out_of_stock') offer.availability = 'https://schema.org/OutOfStock';
      if (r.availability === 'preorder') offer.availability = 'https://schema.org/PreOrder';
      const prod: Record<string, unknown> = { '@context': 'https://schema.org', '@type': 'Product', name: r.name, description: r.short_description || undefined, offers: offer };
      if (r.image_url) prod.image = r.image_url;
      if (r.brand) prod.brand = { '@type': 'Brand', name: r.brand };
      ld.push(prod);
    }
    return {
      ...base, title: `${r.seo_title || r.name} — ${site}`, canonicalPath: p, ogType: 'product',
      description: clip(r.seo_description || r.short_description || markdownToText(r.description) || desc, 160),
      image: r.image_url || undefined, jsonLd: ld,
    };
  }

  m = /^\/(blog|guides|reviews)\/([a-z0-9-]+)$/.exec(p);
  if (m) {
    const type = m[1] === 'guides' ? 'guide' : m[1] === 'reviews' ? 'review' : 'blog';
    const r = await getPublishedArticle(env, m[2]);
    if (!r || r.type !== type) return notFoundMeta(site);
    const canonical = r.canonical_url && /^https?:\/\//.test(r.canonical_url) ? r.canonical_url : null;
    const section = m[1] === 'guides' ? 'Buying guides' : m[1] === 'reviews' ? 'Reviews' : 'Blog';
    return {
      ...base, title: `${r.seo_title || r.title} — ${site}`, canonicalPath: canonical ?? articlePath(r.type, r.slug), ogType: 'article',
      description: clip(r.seo_description || r.excerpt || markdownToText(r.content), 160), image: r.cover_image_url || undefined,
      jsonLd: [
        {
          '@context': 'https://schema.org', '@type': 'Article', headline: r.title, description: r.excerpt || undefined,
          image: r.cover_image_url || undefined, datePublished: r.published_at || undefined, dateModified: r.updated_at,
          author: { '@type': r.author && r.author !== site ? 'Person' : 'Organization', name: r.author || site },
          publisher: { '@type': 'Organization', name: site, logo: { '@type': 'ImageObject', url: origin + '/brand/logo-256.webp' } },
          mainEntityOfPage: origin + p,
        },
        breadcrumb(origin, [['Home', '/'], [section, `/${m[1]}`], [r.title, p]]),
      ],
    };
  }

  return notFoundMeta(site);
}

function notFoundMeta(site: string): PageMeta {
  return { title: `Page not found — ${site}`, description: 'The page you were looking for does not exist.', canonicalPath: '', status: 404, noindex: true, jsonLd: [] };
}

/** Serves the SPA shell with page-specific SEO tags injected server-side. */
export async function renderPage(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const shellReq = new Request(new URL('/index.html', url.origin).toString(), { headers: req.headers });
  const shell = await env.ASSETS.fetch(shellReq);
  if (!shell.ok) return shell;

  let settings: Record<string, string> = {};
  let meta: PageMeta;
  try {
    settings = await getAllSettings(env);
    const origin = siteOrigin(req, settings);
    meta = await resolveMeta(env, url.pathname, origin, settings);
  } catch (e) {
    console.error('meta resolution failed', e);
    meta = { title: 'SCIENTIFIC WORLD', description: '', canonicalPath: url.pathname, status: 200, jsonLd: [] };
  }
  const origin = siteOrigin(req, settings);
  const site = settings.site_title || 'SCIENTIFIC WORLD';
  const image = meta.image ? (meta.image.startsWith('/') ? origin + meta.image : meta.image) : origin + (settings.default_og_image || '/og-image.png');
  const canonical = meta.canonicalPath ? (meta.canonicalPath.startsWith('http') ? meta.canonicalPath : origin + meta.canonicalPath) : '';

  const org = {
    '@context': 'https://schema.org', '@type': 'Organization', name: site, url: origin, logo: origin + '/brand/logo-256.webp',
    sameAs: Object.values(JSON.parse(settings.social_links || '{}') as Record<string, string>).filter((u) => /^https:\/\//.test(u)),
  };
  const tags = [
    `<meta name="description" content="${esc(meta.description)}">`,
    meta.noindex ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow, max-image-preview:large">',
    canonical ? `<link rel="canonical" href="${esc(canonical)}">` : '',
    `<meta property="og:site_name" content="${esc(site)}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`,
    `<meta property="og:description" content="${esc(meta.description)}">`,
    `<meta property="og:type" content="${meta.ogType || 'website'}">`,
    canonical ? `<meta property="og:url" content="${esc(canonical)}">` : '',
    `<meta property="og:image" content="${esc(image)}">`,
    '<meta property="og:locale" content="en_IN">',
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(meta.title)}">`,
    `<meta name="twitter:description" content="${esc(meta.description)}">`,
    `<meta name="twitter:image" content="${esc(image)}">`,
    settings.google_site_verification ? `<meta name="google-site-verification" content="${esc(settings.google_site_verification)}">` : '',
    ...[org, ...meta.jsonLd].map((ld) => `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`),
  ].filter(Boolean).join('\n    ');

  const rewritten = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(meta.title); } })
    .on('head', { element(el) { el.append(tags, { html: true }); } })
    .transform(shell);

  const res = new Response(rewritten.body, { status: meta.status, headers: rewritten.headers });
  res.headers.set('Content-Type', 'text/html; charset=utf-8');
  res.headers.set('Cache-Control', url.pathname.startsWith('/admin') ? 'no-store' : 'public, max-age=0, must-revalidate');
  if (meta.noindex) res.headers.set('X-Robots-Tag', 'noindex');
  return withSecurityHeaders(res, true);
}

export async function sitemap(req: Request, env: Env): Promise<Response> {
  const settings = await getAllSettings(env);
  const origin = siteOrigin(req, settings);
  const [cats, subs, prods, arts] = await env.DB.batch([
    env.DB.prepare('SELECT slug, updated_at FROM categories WHERE is_visible = 1 ORDER BY sort_order'),
    env.DB.prepare(`SELECT c.slug AS cslug, s.slug FROM subcategories s JOIN categories c ON c.id = s.category_id
      WHERE s.is_visible = 1 AND c.is_visible = 1 AND EXISTS (SELECT 1 FROM products p WHERE p.subcategory_id = s.id AND p.status = 'published')`),
    env.DB.prepare("SELECT slug, updated_at FROM products WHERE status = 'published' ORDER BY updated_at DESC LIMIT 45000"),
    env.DB.prepare("SELECT slug, type, updated_at FROM articles WHERE status = 'published' ORDER BY updated_at DESC"),
  ]);
  const urls: [string, string?][] = [['/'], ...['/categories', '/products', '/deals', '/trending', '/latest', '/editors-choice', '/guides', '/reviews', '/blog', '/about', '/contact', '/privacy-policy', '/terms', '/affiliate-disclosure', '/disclaimer'].map((p) => [p] as [string])];
  for (const r of cats.results as Row[]) urls.push([`/categories/${r.slug}`, r.updated_at]);
  for (const r of subs.results as Row[]) urls.push([`/categories/${r.cslug}/${r.slug}`]);
  for (const r of prods.results as Row[]) urls.push([`/products/${r.slug}`, r.updated_at]);
  for (const r of arts.results as Row[]) urls.push([articlePath(r.type, r.slug), r.updated_at]);
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(([p, lm]) => `  <url><loc>${esc(origin + p)}</loc>${lm ? `<lastmod>${lm.slice(0, 10)}</lastmod>` : ''}</url>`)
    .join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

export async function robots(req: Request, env: Env): Promise<Response> {
  const origin = siteOrigin(req, await getAllSettings(env));
  const body = `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /go/\nDisallow: /search\nDisallow: /wishlist\nDisallow: /compare\n\nSitemap: ${origin}/sitemap.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
