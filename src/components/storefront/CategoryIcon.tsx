import {
  IconBriefcase,
  IconBuildingBank,
  IconCalendarCheck,
  IconCamera,
  IconCode,
  IconCoins,
  IconDatabase,
  IconFileText,
  IconHorseToy,
  IconPackages,
  IconPalette,
  IconSchool,
  IconSparkles,
  IconSpeakerphone,
  IconTrendingUp,
  IconWorld,
  type TablerIcon,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";

const ICONS: Record<string, TablerIcon> = {
  FileText: IconFileText,
  Palette: IconPalette,
  Globe: IconWorld,
  Code2: IconCode,
  Megaphone: IconSpeakerphone,
  Briefcase: IconBriefcase,
  GraduationCap: IconSchool,
  Camera: IconCamera,
  Sparkles: IconSparkles,
  CalendarCheck: IconCalendarCheck,
  Boxes: IconPackages,
  Baby: IconHorseToy,
  Coins: IconCoins,
  Database: IconDatabase,
  Landmark: IconBuildingBank,
  TrendingUp: IconTrendingUp,
};

export interface CategoryIconProps {
  /** Icon name stored on Category.icon / PRIMARY_CATEGORIES (a key of ICONS above). */
  name: string | null | undefined;
  className?: string;
}

/** Renders the Tabler icon configured for a category (falls back to Boxes). */
export function CategoryIcon({ name, className }: CategoryIconProps) {
  const Icon = (name && ICONS[name]) || IconPackages;
  return <Icon className={cn("size-5", className)} aria-hidden="true" />;
}

export default CategoryIcon;
