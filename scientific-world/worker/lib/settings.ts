import type { Env } from '../env';
import type { HomeSectionConfig, PublicSettings } from '../../shared/types';
import { parseJson } from './mappers';

export const PUBLIC_SETTING_KEYS = [
  'site_title', 'site_tagline', 'site_description', 'logo_url', 'social_links', 'hero_title', 'hero_subtitle',
  'footer_text', 'affiliate_disclosure', 'contact_email', 'contact_phone', 'contact_address', 'newsletter_url', 'about_text',
] as const;

export const ALL_SETTING_KEYS = [...PUBLIC_SETTING_KEYS, 'site_url', 'default_og_image', 'home_sections', 'google_site_verification'] as const;

export async function getAllSettings(env: Env): Promise<Record<string, string>> {
  const { results } = await env.DB.prepare('SELECT key, value FROM site_settings').all<{ key: string; value: string }>();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}

export function toPublicSettings(all: Record<string, string>): PublicSettings {
  const out: Record<string, unknown> = {};
  for (const k of PUBLIC_SETTING_KEYS) out[k] = all[k] ?? '';
  out.social_links = parseJson<Record<string, string>>(all.social_links, {});
  return out as unknown as PublicSettings;
}

export function homeSections(all: Record<string, string>): HomeSectionConfig[] {
  return parseJson<HomeSectionConfig[]>(all.home_sections, []);
}

export function siteOrigin(req: Request, all: Record<string, string>): string {
  const configured = (all.site_url || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^/]+$/.test(configured)) return configured;
  return new URL(req.url).origin;
}
