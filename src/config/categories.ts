/**
 * Frozen primary categories. Slugs are stable identifiers referenced by
 * prisma/seed.ts, product validation and storefront routes (/category/[slug]).
 *
 * `icon` is an icon key resolved by components/storefront/CategoryIcon.tsx.
 */
export interface PrimaryCategory {
  slug: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
  /** Products here can be delivered remotely to Ethiopian diaspora buyers. */
  diasporaFriendly: boolean;
}

export const PRIMARY_CATEGORIES = [
  {
    slug: "exams-study",
    name: "Exams & Study",
    description: "Past papers, practice packs, study guides and revision planners.",
    icon: "GraduationCap",
    sortOrder: 1,
    diasporaFriendly: true,
  },
  {
    slug: "children",
    name: "Children & Family",
    description: "Learning activities, workbooks and practical guides for parents.",
    icon: "Baby",
    sortOrder: 2,
    diasporaFriendly: true,
  },
  {
    slug: "business",
    name: "Business & Work",
    description: "Business plans, contracts, invoices, trackers and fixed-scope business support.",
    icon: "Briefcase",
    sortOrder: 3,
    diasporaFriendly: false,
  },
  {
    slug: "skills-career",
    name: "Skills & Career",
    description: "CVs, interview preparation, courses and freelancing guides.",
    icon: "TrendingUp",
    sortOrder: 4,
    diasporaFriendly: true,
  },
  {
    slug: "money",
    name: "Money Skills",
    description: "Budget planners, savings trackers and practical money education.",
    icon: "Coins",
    sortOrder: 5,
    diasporaFriendly: true,
  },
  {
    slug: "culture-faith",
    name: "Culture & Faith",
    description: "Ethiopian history, language, heritage and faith resources.",
    icon: "Landmark",
    sortOrder: 6,
    diasporaFriendly: true,
  },
  {
    slug: "digital-creative",
    name: "Digital & Creative",
    description: "Design assets, website packs, software, photo, video and audio.",
    icon: "Palette",
    sortOrder: 7,
    diasporaFriendly: true,
  },
  {
    slug: "directories",
    name: "Directories & Data",
    description: "Curated contact lists, directories and datasets that respect privacy.",
    icon: "Database",
    sortOrder: 8,
    diasporaFriendly: true,
  },
] as const satisfies readonly PrimaryCategory[];

export type CategorySlug = (typeof PRIMARY_CATEGORIES)[number]["slug"];

export const CATEGORY_SLUGS = PRIMARY_CATEGORIES.map((category) => category.slug) as [
  CategorySlug,
  ...CategorySlug[],
];

export const DEFAULT_CATEGORY_SLUG: CategorySlug = "digital-creative";

export function isCategorySlug(value: string): value is CategorySlug {
  return (CATEGORY_SLUGS as readonly string[]).includes(value);
}

export function getCategoryConfig(slug: string): PrimaryCategory | undefined {
  return PRIMARY_CATEGORIES.find((category) => category.slug === slug);
}
