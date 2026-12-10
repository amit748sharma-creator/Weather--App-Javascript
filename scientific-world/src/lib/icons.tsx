import {
  Atom, BookOpen, Box, Brain, Camera, Car, Cpu, Dumbbell, Gamepad2, Gift, Glasses, Headphones, House, Laptop, LayoutGrid, Lightbulb,
  Microscope, Mic, Monitor, Music, Package, Palette, PawPrint, Plane, Rocket, Shirt, ShoppingBag, Smartphone, Sparkles, Tent, Telescope,
  Tv, Watch, Wifi, Wrench, FlaskConical, type LucideIcon,
} from 'lucide-react';

/** Icons the admin can pick for categories. Kept small so the bundle stays light. */
export const ICONS: Record<string, LucideIcon> = {
  atom: Atom, 'book-open': BookOpen, box: Box, brain: Brain, camera: Camera, car: Car, cpu: Cpu, dumbbell: Dumbbell,
  'gamepad-2': Gamepad2, gift: Gift, glasses: Glasses, headphones: Headphones, house: House, laptop: Laptop, 'layout-grid': LayoutGrid,
  lightbulb: Lightbulb, microscope: Microscope, mic: Mic, monitor: Monitor, music: Music, package: Package, palette: Palette,
  'paw-print': PawPrint, plane: Plane, rocket: Rocket, shirt: Shirt, 'shopping-bag': ShoppingBag, smartphone: Smartphone,
  sparkles: Sparkles, tent: Tent, telescope: Telescope, tv: Tv, watch: Watch, wifi: Wifi, wrench: Wrench, flask: FlaskConical,
};

export function CategoryIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Package;
  return <Icon className={className} aria-hidden="true" />;
}
