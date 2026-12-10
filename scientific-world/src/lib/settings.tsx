import { createContext, useContext, type ReactNode } from 'react';
import type { PublicSettings } from '../../shared/types';
import { useApi } from './useApi';

const DEFAULTS: PublicSettings = {
  site_title: 'SCIENTIFIC WORLD', site_tagline: 'Explore. Discover. Upgrade.', site_description: '', logo_url: '', social_links: {},
  hero_title: 'Explore. Discover. Upgrade.', hero_subtitle: '', footer_text: '', affiliate_disclosure:
    'Some links on this site are affiliate links. If you buy through them we may earn a commission at no extra cost to you.',
  contact_email: '', contact_phone: '', contact_address: '', newsletter_url: '', about_text: '',
};

const Ctx = createContext<PublicSettings>(DEFAULTS);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { data } = useApi<PublicSettings>('/api/settings');
  return <Ctx.Provider value={data ? { ...DEFAULTS, ...data } : DEFAULTS}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);
