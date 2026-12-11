import type { LucideIcon } from 'lucide-react';
import {
  Atom, Bike, Bot, BookOpen, BrainCircuit, Camera, Car, Cpu, Dumbbell, Gamepad2, Gift, Glasses, GraduationCap,
  Headphones, Headset, HeartPulse, Home, Lamp, Lightbulb, Mic, Orbit, Package, PenTool, Plane, Plug, Rocket, Shirt,
  Smartphone, Sparkles, Telescope, Timer, Trophy, Video, Wand2, Watch,
} from 'lucide-react';
import { CategoryIcon } from '../lib/icons';

type Art = { from: string; to: string; icons: [LucideIcon, LucideIcon, LucideIcon, LucideIcon] };

/** Our own illustrations for each top-level category (no third-party images). */
const ART: Record<string, Art> = {
  technology: { from: '#2563eb', to: '#0ea5e9', icons: [Smartphone, Headphones, Watch, Cpu] },
  'ai-tools': { from: '#7c3aed', to: '#db2777', icons: [BrainCircuit, Sparkles, Bot, Wand2] },
  'science-space': { from: '#0f172a', to: '#4338ca', icons: [Telescope, Orbit, Rocket, Atom] },
  'creator-equipment': { from: '#e11d48', to: '#f97316', icons: [Mic, Camera, Video, Lightbulb] },
  gaming: { from: '#9333ea', to: '#2563eb', icons: [Gamepad2, Headset, Trophy, Sparkles] },
  fitness: { from: '#059669', to: '#84cc16', icons: [Dumbbell, HeartPulse, Bike, Timer] },
  'home-lifestyle': { from: '#d97706', to: '#f59e0b', icons: [Home, Lamp, Plug, Lightbulb] },
  'books-education': { from: '#0d9488', to: '#0284c7', icons: [BookOpen, GraduationCap, PenTool, Lightbulb] },
  'fashion-personal-care': { from: '#be185d', to: '#f472b6', icons: [Shirt, Watch, Glasses, Sparkles] },
  other: { from: '#475569', to: '#64748b', icons: [Gift, Plane, Car, Package] },
};

export function CategoryArt({ slug, icon, imageUrl, className = '' }: { slug: string; icon?: string | null; imageUrl?: string | null; className?: string }) {
  if (imageUrl) {
    return <img src={imageUrl} alt="" loading="lazy" className={`aspect-[4/3] w-full rounded-xl object-cover ${className}`} />;
  }
  const art = ART[slug];
  if (!art) {
    return (
      <div className={`grid aspect-[4/3] w-full place-items-center rounded-xl bg-neutral-100 text-neutral-500 ${className}`} aria-hidden="true">
        <CategoryIcon name={icon} className="h-10 w-10" />
      </div>
    );
  }
  const [Main, A, B, C] = art.icons;
  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden rounded-xl text-white ${className}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${art.from}, ${art.to})` }}
      aria-hidden="true"
    >
      <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/15" />
      <span className="absolute -bottom-8 -left-4 h-20 w-20 rounded-full bg-white/10" />
      <A className="absolute left-[12%] top-[16%] h-[18%] w-[18%] rotate-[-12deg] opacity-70" strokeWidth={1.75} />
      <B className="absolute right-[12%] top-[20%] h-[16%] w-[16%] rotate-[10deg] opacity-60" strokeWidth={1.75} />
      <C className="absolute bottom-[14%] right-[18%] h-[15%] w-[15%] rotate-[-6deg] opacity-60" strokeWidth={1.75} />
      <span className="absolute left-1/2 top-1/2 grid h-[46%] aspect-square -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-white/20 shadow-lg ring-1 ring-white/30 backdrop-blur-sm transition duration-300 group-hover:scale-105">
        <Main className="h-1/2 w-1/2" strokeWidth={1.75} />
      </span>
    </div>
  );
}
