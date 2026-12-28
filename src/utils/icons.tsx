import type { CSSProperties } from 'react';
import {
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Circle,
  Coffee,
  Dumbbell,
  Ellipsis,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Music,
  PawPrint,
  PiggyBank,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  Smartphone,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  bus: Bus,
  'shopping-bag': ShoppingBag,
  receipt: Receipt,
  'gamepad-2': Gamepad2,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  'more-horizontal': Ellipsis,
  wallet: Wallet,
  gift: Gift,
  'piggy-bank': PiggyBank,
  coffee: Coffee,
  house: House,
  plane: Plane,
  shirt: Shirt,
  car: Car,
  smartphone: Smartphone,
  dumbbell: Dumbbell,
  'book-open': BookOpen,
  'paw-print': PawPrint,
  briefcase: Briefcase,
  music: Music,
  zap: Zap,
  circle: Circle,
};

/** Pilihan ikon untuk kategori kustom */
export const ICON_OPTIONS = [
  'coffee',
  'house',
  'car',
  'shirt',
  'smartphone',
  'dumbbell',
  'book-open',
  'paw-print',
  'plane',
  'briefcase',
  'music',
  'zap',
  'shopping-bag',
  'gift',
  'wallet',
  'circle',
] as const;

/** Palet warna kategori — saturasi diturunkan agar tidak bersaing dengan aksen biru */
export const COLOR_OPTIONS = [
  '#7FB2E5',
  '#6CC48E',
  '#E5A84B',
  '#EE7B72',
  '#B08DD9',
  '#D97793',
  '#6E9BD6',
  '#D9C26A',
  '#8B87C9',
  '#98989D',
] as const;

interface CategoryIconProps {
  name: string;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}

export function CategoryIcon({ name, className, style, strokeWidth = 2 }: CategoryIconProps) {
  const Icon = ICON_MAP[name] ?? Circle;
  return <Icon className={className} style={style} strokeWidth={strokeWidth} aria-hidden="true" />;
}
