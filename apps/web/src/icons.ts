import {
  Citrus, Truck, Car, Martini, Music2, CarFront, Hotel, Dices,
  Watch, Building2, Castle, Ship, Plane,
  Tent, Backpack, Briefcase, Glasses, Gem, Crown, Palmtree,
  type LucideIcon,
} from 'lucide-react';

export const BUSINESS_ICONS: Record<string, LucideIcon> = {
  lemonade: Citrus,
  foodtruck: Truck,
  wash: Car,
  bar: Martini,
  club: Music2,
  dealer: CarFront,
  hotel: Hotel,
  casino: Dices,
};

export const LUXURY_ICONS: Record<string, LucideIcon> = {
  watch: Watch,
  car: CarFront,
  penthouse: Building2,
  mansion: Castle,
  yacht: Ship,
  jet: Plane,
};

export const TIER_ICONS: Record<string, LucideIcon> = {
  'Sin techo': Tent,
  'Buscavidas': Backpack,
  'Emprendedor': Briefcase,
  'Magnate': Glasses,
  'Millonario': Gem,
  'Multimillonario': Palmtree,
  'Leyenda de Vice': Crown,
};
