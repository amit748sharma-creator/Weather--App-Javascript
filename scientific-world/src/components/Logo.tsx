export function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="18" cy="18" rx="15" ry="6" stroke="#3B82F6" strokeWidth="1.8" />
      <ellipse cx="18" cy="18" rx="15" ry="6" stroke="#22D3EE" strokeWidth="1.8" transform="rotate(60 18 18)" />
      <ellipse cx="18" cy="18" rx="15" ry="6" stroke="#60A5FA" strokeWidth="1.8" transform="rotate(120 18 18)" />
      <circle cx="18" cy="18" r="3.4" fill="#22D3EE" />
    </svg>
  );
}

export function Logo({ compact = false, logoUrl }: { compact?: boolean; logoUrl?: string }) {
  return (
    <span className="flex items-center gap-2.5 text-white">
      {logoUrl ? <img src={logoUrl} alt="" width={36} height={36} className="h-9 w-9 rounded-lg object-contain" /> : <LogoMark />}
      <span className="flex flex-col leading-none">
        <span className="font-display text-[15px] font-bold tracking-[0.08em] sm:text-lg">SCIENTIFIC WORLD</span>
        {!compact && <span className="mt-1 hidden text-[11px] tracking-wide text-slate-400 sm:block">Explore. Discover. Upgrade.</span>}
      </span>
    </span>
  );
}
