// Types shared by the Worker API and the React frontend.
export type Availability = 'unknown' | 'in_stock' | 'out_of_stock' | 'preorder';
export type Status = 'draft' | 'published';
export type ArticleType = 'blog' | 'guide' | 'review';

export interface Spec { key: string; value: string }

export interface ProductSummary {
  id: number;
  slug: string;
  name: string;
  short_description: string;
  image_url: string;
  image_alt: string;
  brand: string;
  merchant: string;
  category_slug: string | null;
  category_name: string | null;
  category_icon: string | null;
  subcategory_slug: string | null;
  subcategory_name: string | null;
  price_paise: number | null;
  original_price_paise: number | null;
  currency: string;
  price_verified_at: string | null;
  features: string[];
  has_affiliate_url: boolean;
  is_featured: boolean;
  is_trending: boolean;
  is_best_deal: boolean;
  is_editors_choice: boolean;
  created_at: string;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  images: string[];
  specs: Spec[];
  pros: string[];
  cons: string[];
  rating: number | null;
  rating_count: number | null;
  rating_source: string;
  availability: Availability;
  network_name: string | null;
  seo_title: string;
  seo_description: string;
  updated_at: string;
}

export interface AdminProduct {
  id: number;
  slug: string;
  name: string;
  short_description: string;
  description: string;
  image_url: string;
  image_alt: string;
  images: string[];
  brand: string;
  category_id: number | null;
  subcategory_id: number | null;
  extra_category_ids: number[];
  merchant: string;
  network_id: number | null;
  price_paise: number | null;
  original_price_paise: number | null;
  currency: string;
  price_verified_at: string | null;
  affiliate_url: string;
  specs: Spec[];
  features: string[];
  pros: string[];
  cons: string[];
  rating: number | null;
  rating_count: number | null;
  rating_source: string;
  availability: Availability;
  is_featured: boolean;
  is_trending: boolean;
  is_best_deal: boolean;
  is_editors_choice: boolean;
  status: Status;
  seo_title: string;
  seo_description: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  click_count?: number;
}

export interface Subcategory {
  id: number;
  category_id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  image_url: string;
  sort_order: number;
  is_visible: boolean;
  product_count?: number;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon: string;
  image_url: string;
  sort_order: number;
  is_visible: boolean;
  seo_title: string;
  seo_description: string;
  product_count?: number;
  subcategories: Subcategory[];
}

export interface ArticleSummary {
  id: number;
  slug: string;
  type: ArticleType;
  title: string;
  excerpt: string;
  cover_image_url: string;
  cover_image_alt: string;
  author: string;
  category_slug: string | null;
  category_name: string | null;
  tags: string[];
  published_at: string | null;
  updated_at: string;
}

export interface ArticleDetail extends ArticleSummary {
  content: string;
  seo_title: string;
  seo_description: string;
  canonical_url: string;
  products: ProductSummary[];
}

export interface AdminArticle extends ArticleDetail {
  status: Status;
  article_category_id: number | null;
  product_ids: number[];
  created_at: string;
}

export interface AffiliateNetwork {
  id: number;
  slug: string;
  name: string;
  website_url: string;
  allowed_domains: string;
  tracking_id: string;
  notes: string;
  config_json: string;
  is_enabled: boolean;
  sort_order: number;
  product_count?: number;
}

export interface HomeSectionConfig {
  id: string;
  title: string;
  subtitle: string;
  enabled: boolean;
  source: { kind: 'flag' | 'category' | 'price_max' | 'latest' | 'articles'; value: string };
  limit: number;
}

export interface HomeSectionData extends HomeSectionConfig {
  products?: ProductSummary[];
  articles?: ArticleSummary[];
  link: string;
}

export interface PublicSettings {
  site_title: string;
  site_tagline: string;
  site_description: string;
  logo_url: string;
  social_links: Record<string, string>;
  hero_title: string;
  hero_subtitle: string;
  footer_text: string;
  affiliate_disclosure: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  newsletter_url: string;
  about_text: string;
}

export interface Paged<T> { items: T[]; total: number; page: number; page_size: number }

export interface ProductFacets {
  brands: string[];
  merchants: string[];
  min_price_paise: number | null;
  max_price_paise: number | null;
}
