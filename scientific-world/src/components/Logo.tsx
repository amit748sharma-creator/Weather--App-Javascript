/** Round brand photo used as the logo (public/brand). */
export function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return <img src={size > 48 ? '/brand/logo-256.webp' : '/brand/logo-96.webp'} alt="" width={size} height={size} className={`shrink-0 rounded-full ${className}`} />;
}

export function Logo({ compact = false, logoUrl }: { compact?: boolean; logoUrl?: string }) {
  return (
    <span className="flex items-center gap-2.5 text-white">
      {logoUrl ? <img src={logoUrl} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <LogoMark size={40} />}
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-semibold uppercase tracking-[0.06em] sm:text-xl">Scientific World</span>
        {!compact && <span className="mt-1 hidden text-[11px] tracking-wide text-neutral-400 sm:block">Explore. Discover. Upgrade.</span>}
      </span>
    </span>
  );
}
