import { Link } from 'react-router';
import { Info } from 'lucide-react';
import { useSettings } from '../lib/settings';

export function AffiliateNote({ compact = false }: { compact?: boolean }) {
  const s = useSettings();
  return (
    <p className={`flex gap-2 rounded-xl border border-blue-100 bg-blue-50 text-slate-700 ${compact ? 'p-3 text-xs' : 'p-4 text-sm'}`}>
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-electric-600" aria-hidden="true" />
      <span>
        {compact ? 'Affiliate link: we may earn a commission if you buy, at no extra cost to you. Prices can change at any time.' : s.affiliate_disclosure}{' '}
        <Link to="/affiliate-disclosure" className="font-medium text-electric-700 underline">Learn more</Link>
      </span>
    </p>
  );
}
