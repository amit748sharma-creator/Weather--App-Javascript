import { Send, Link as LinkIcon } from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { useSettings } from '../lib/settings';

// Simple line icons drawn to match Lucide's 24px / 2px-stroke style.
function glyph(children: ReactNode) {
  return function Glyph({ className }: { className?: string }) {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>{children}</svg>;
  };
}
const Youtube = glyph(<><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" /></>);
const Instagram = glyph(<><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></>);
// Threads-style "@" mark drawn as a simple line icon.
const Threads = glyph(<><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" /></>);
const LinkedIn = glyph(<><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 11v5M8 8h.01M12 16v-5M12 13a2 2 0 0 1 4 0v3" /></>);
const XIcon = glyph(<path d="M4 4l16 16M20 4 4 20" />);
const Facebook = glyph(<path d="M15 3h-2a4 4 0 0 0-4 4v3H7v4h2v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2z" />);

const META: Record<string, { label: string; Icon: ComponentType<{ className?: string }> }> = {
  youtube: { label: 'YouTube', Icon: Youtube },
  instagram: { label: 'Instagram', Icon: Instagram },
  threads: { label: 'Threads', Icon: Threads },
  x: { label: 'X', Icon: XIcon },
  facebook: { label: 'Facebook', Icon: Facebook },
  linkedin: { label: 'LinkedIn', Icon: LinkedIn },
  telegram: { label: 'Telegram', Icon: Send },
};

/** Social profile links from Admin → Settings. Renders nothing until at least one https URL is set. */
export function SocialLinks({ className = '' }: { className?: string }) {
  const s = useSettings();
  const socials = Object.entries(s.social_links || {}).filter(([, u]) => typeof u === 'string' && u.startsWith('https://'));
  if (!socials.length) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`} aria-label="Follow Scientific World">
      {socials.map(([key, url]) => {
        const m = META[key] ?? { label: key, Icon: LinkIcon };
        return (
          <li key={key}>
            <a href={url} target="_blank" rel="noopener noreferrer me" aria-label={`Scientific World on ${m.label}`}
              className="chip gap-1.5 border-ink-700 py-1.5 text-slate-300 hover:border-cyan-glow hover:text-white">
              <m.Icon className="h-4 w-4" aria-hidden="true" />{m.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
