import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Car,
  Coins,
  CreditCard,
  Gamepad2,
  HeartPulse,
  Home,
  Landmark,
  Receipt,
  ShoppingBag,
  Smartphone,
  Tag,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Briefcase,
  Car,
  Coins,
  CreditCard,
  Gamepad2,
  HeartPulse,
  Home,
  Landmark,
  Receipt,
  ShoppingBag,
  Smartphone,
  Tag,
  Utensils,
  Wallet,
};

export function getCategoryIcon(name?: string | null): LucideIcon {
  if (!name) return Tag;
  return ICON_MAP[name] ?? Tag;
}

export function getWalletIcon(type: string): LucideIcon {
  switch (type) {
    case 'bank':
      return Landmark;
    case 'ewallet':
      return Smartphone;
    case 'cash':
      return Wallet;
    default:
      return CreditCard;
  }
}

export const CATEGORY_ICON_OPTIONS = [
  'Utensils',
  'Car',
  'ShoppingBag',
  'Receipt',
  'HeartPulse',
  'Gamepad2',
  'Home',
  'Briefcase',
  'Coins',
  'Tag',
];
