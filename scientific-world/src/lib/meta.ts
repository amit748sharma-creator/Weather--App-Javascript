import { useEffect } from 'react';

/** Keeps the document title/description in sync during client-side navigation.
 *  (The Worker injects full SEO tags on the first page load.) */
export function useMeta(title: string, description?: string) {
  useEffect(() => {
    const site = 'SCIENTIFIC WORLD';
    document.title = title ? `${title} — ${site}` : `${site} — Explore. Discover. Upgrade.`;
    if (description !== undefined) {
      let m = document.querySelector<HTMLMetaElement>('meta[name="description"]');
      if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m); }
      m.content = description;
    }
  }, [title, description]);
}
