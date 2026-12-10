import type { AdminArticle, AdminProduct, ArticleSummary, Category, ProductDetail, ProductSummary, Subcategory, AffiliateNetwork } from '../../shared/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = Record<string, any>;

export function parseJson<T>(s: unknown, def: T): T {
  if (typeof s !== 'string' || !s) return def;
  try { return JSON.parse(s) as T; } catch { return def; }
}

const b = (v: unknown) => v === 1 || v === true;

/** Columns needed for product cards. Use with `FROM products p LEFT JOIN categories c ... LEFT JOIN subcategories s ...`. */
export const PRODUCT_SUMMARY_COLS = `p.id, p.slug, p.name, p.short_description, p.image_url, p.image_alt, p.brand, p.merchant,
  p.price_paise, p.original_price_paise, p.currency, p.price_verified_at, p.features_json, p.affiliate_url,
  p.is_featured, p.is_trending, p.is_best_deal, p.is_editors_choice, p.created_at,
  c.slug AS category_slug, c.name AS category_name, c.icon AS category_icon,
  s.slug AS subcategory_slug, s.name AS subcategory_name`;

export const PRODUCT_JOINS = `LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN subcategories s ON s.id = p.subcategory_id`;

export function toProductSummary(r: Row): ProductSummary {
  return {
    id: r.id, slug: r.slug, name: r.name, short_description: r.short_description, image_url: r.image_url,
    image_alt: r.image_alt || r.name, brand: r.brand, merchant: r.merchant,
    category_slug: r.category_slug ?? null, category_name: r.category_name ?? null, category_icon: r.category_icon ?? null,
    subcategory_slug: r.subcategory_slug ?? null, subcategory_name: r.subcategory_name ?? null,
    price_paise: r.price_paise ?? null, original_price_paise: r.original_price_paise ?? null, currency: r.currency || 'INR',
    price_verified_at: r.price_verified_at ?? null,
    features: parseJson<string[]>(r.features_json, []).slice(0, 3),
    has_affiliate_url: !!r.affiliate_url,
    is_featured: b(r.is_featured), is_trending: b(r.is_trending), is_best_deal: b(r.is_best_deal), is_editors_choice: b(r.is_editors_choice),
    created_at: r.created_at,
  };
}

export function toProductDetail(r: Row): ProductDetail {
  const ratingOk = r.rating != null && r.rating_count != null && r.rating_count > 0 && !!r.rating_source;
  return {
    ...toProductSummary(r),
    features: parseJson<string[]>(r.features_json, []),
    description: r.description,
    images: parseJson<string[]>(r.images_json, []),
    specs: parseJson(r.specs_json, []),
    pros: parseJson<string[]>(r.pros_json, []),
    cons: parseJson<string[]>(r.cons_json, []),
    rating: ratingOk ? r.rating : null,
    rating_count: ratingOk ? r.rating_count : null,
    rating_source: ratingOk ? r.rating_source : '',
    availability: r.availability,
    network_name: r.network_name ?? null,
    seo_title: r.seo_title, seo_description: r.seo_description,
    updated_at: r.updated_at,
  };
}

export function toAdminProduct(r: Row, extraCategoryIds: number[] = []): AdminProduct {
  return {
    id: r.id, slug: r.slug, name: r.name, short_description: r.short_description, description: r.description,
    image_url: r.image_url, image_alt: r.image_alt, images: parseJson(r.images_json, []), brand: r.brand,
    category_id: r.category_id ?? null, subcategory_id: r.subcategory_id ?? null, extra_category_ids: extraCategoryIds,
    merchant: r.merchant, network_id: r.network_id ?? null,
    price_paise: r.price_paise ?? null, original_price_paise: r.original_price_paise ?? null, currency: r.currency,
    price_verified_at: r.price_verified_at ?? null, affiliate_url: r.affiliate_url,
    specs: parseJson(r.specs_json, []), features: parseJson(r.features_json, []), pros: parseJson(r.pros_json, []), cons: parseJson(r.cons_json, []),
    rating: r.rating ?? null, rating_count: r.rating_count ?? null, rating_source: r.rating_source, availability: r.availability,
    is_featured: b(r.is_featured), is_trending: b(r.is_trending), is_best_deal: b(r.is_best_deal), is_editors_choice: b(r.is_editors_choice),
    status: r.status, seo_title: r.seo_title, seo_description: r.seo_description, published_at: r.published_at ?? null,
    created_at: r.created_at, updated_at: r.updated_at, click_count: r.click_count ?? undefined,
  };
}

export function toSubcategory(r: Row): Subcategory {
  return {
    id: r.id, category_id: r.category_id, slug: r.slug, name: r.name, description: r.description, icon: r.icon,
    image_url: r.image_url, sort_order: r.sort_order, is_visible: b(r.is_visible),
    product_count: r.product_count ?? undefined,
  };
}

export function toCategory(r: Row, subs: Subcategory[]): Category {
  return {
    id: r.id, slug: r.slug, name: r.name, description: r.description, icon: r.icon, image_url: r.image_url,
    sort_order: r.sort_order, is_visible: b(r.is_visible), seo_title: r.seo_title, seo_description: r.seo_description,
    product_count: r.product_count ?? undefined, subcategories: subs,
  };
}

export const ARTICLE_SUMMARY_COLS = `a.id, a.slug, a.type, a.title, a.excerpt, a.cover_image_url, a.cover_image_alt, a.author, a.tags,
  a.published_at, a.updated_at, ac.slug AS category_slug, ac.name AS category_name`;
export const ARTICLE_JOINS = `LEFT JOIN article_categories ac ON ac.id = a.article_category_id`;

export function toArticleSummary(r: Row): ArticleSummary {
  return {
    id: r.id, slug: r.slug, type: r.type, title: r.title, excerpt: r.excerpt, cover_image_url: r.cover_image_url,
    cover_image_alt: r.cover_image_alt || r.title, author: r.author, category_slug: r.category_slug ?? null,
    category_name: r.category_name ?? null, tags: String(r.tags || '').split(',').map((t: string) => t.trim()).filter(Boolean),
    published_at: r.published_at ?? null, updated_at: r.updated_at,
  };
}

export function toAdminArticle(r: Row, productIds: number[]): AdminArticle {
  return {
    ...toArticleSummary(r), content: r.content, seo_title: r.seo_title, seo_description: r.seo_description,
    canonical_url: r.canonical_url, products: [], status: r.status, article_category_id: r.article_category_id ?? null,
    product_ids: productIds, created_at: r.created_at,
  };
}

export function toNetwork(r: Row): AffiliateNetwork {
  return {
    id: r.id, slug: r.slug, name: r.name, website_url: r.website_url, allowed_domains: r.allowed_domains,
    tracking_id: r.tracking_id, notes: r.notes, config_json: r.config_json, is_enabled: b(r.is_enabled),
    sort_order: r.sort_order, product_count: r.product_count ?? undefined,
  };
}

export function articlePath(type: string, slug: string): string {
  return type === 'guide' ? `/guides/${slug}` : type === 'review' ? `/reviews/${slug}` : `/blog/${slug}`;
}
