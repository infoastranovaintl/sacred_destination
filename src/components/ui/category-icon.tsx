"use client";

import {
  Binoculars,
  Buildings,
  Compass,
  Crown,
  Heart,
  PersonSimpleHike,
  UsersThree,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

const ICONS: Record<string, Icon> = {
  couples: Heart,
  family: UsersThree,
  solo: Binoculars,
  adventure: Compass,
  cultural: Buildings,
  luxury: Crown,
  trekking: PersonSimpleHike,
};

export function CategoryIcon({ category, className = "size-[18px]" }: { category: string; className?: string }) {
  const Component = ICONS[category.toLowerCase()] ?? Compass;
  return <Component className={className} weight="duotone" aria-hidden="true" />;
}
