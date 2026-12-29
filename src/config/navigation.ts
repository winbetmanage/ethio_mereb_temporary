import type { UserRole } from "@/types";
import {
  IconBook,
  IconBuildingStore,
  IconChartBar,
  IconCirclePlus,
  IconClipboardList,
  IconCoin,
  IconDownload,
  IconFileText,
  IconFlag,
  IconHeart,
  IconHelpCircle,
  IconHome,
  IconHourglass,
  IconLayoutDashboard,
  IconPackage,
  IconPackages,
  IconReceipt,
  IconReceiptRefund,
  IconScale,
  IconSearch,
  IconSettings,
  IconShieldCheck,
  IconShoppingCart,
  IconUser,
  IconUsers,
  IconWallet,
  type TablerIcon,
} from "@tabler/icons-react";

export interface NavItem {
  label: string;
  href: string;
  icon: TablerIcon;
  /** Match the path exactly (used for dashboard index links). */
  exact?: boolean;
  description?: string;
  /** Other pages that belong to this item. */
  alsoFor?: string[];
  /** Locked until an admin approves the seller. */
  needsApproval?: boolean;
}

export interface FooterNavGroup {
  heading: string;
  links: { label: string; href: string }[];
}

/** Landing page per role after login (isomorphic — safe in Client Components). */
export const ROLE_HOME: Record<UserRole, string> = {
  BUYER: "/account",
  SELLER: "/seller-dashboard",
  ADMIN: "/admin",
};

/** Storefront top navigation (desktop). */
export const STOREFRONT_HEADER_NAV: NavItem[] = [
  { label: "Browse", href: "/catalog", icon: IconSearch },
  { label: "Categories", href: "/#categories", icon: IconPackages },
  { label: "Diaspora", href: "/diaspora", icon: IconFlag },
  { label: "Seller Guide", href: "/seller-guide", icon: IconBook },
  { label: "Help", href: "/help", icon: IconHelpCircle },
];

/** Storefront footer link groups. */
export const STOREFRONT_FOOTER_NAV: FooterNavGroup[] = [
  {
    heading: "Marketplace",
    links: [
      { label: "Browse catalog", href: "/catalog" },
      { label: "Categories", href: "/catalog" },
      { label: "Diaspora picks", href: "/diaspora" },
      { label: "Campaigns", href: "/campaigns" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    heading: "Sell on Ethiomereb",
    links: [
      { label: "Become a seller", href: "/become-seller" },
      { label: "Seller guide", href: "/seller-guide" },
      { label: "Seller terms", href: "/legal/seller-terms" },
      { label: "Payouts & fees", href: "/pricing" },
    ],
  },
  {
    heading: "Trust & Support",
    links: [
      { label: "Help & FAQ", href: "/help" },
      { label: "Contact us", href: "/contact" },
      { label: "Privacy policy", href: "/legal/privacy" },
      { label: "Terms of service", href: "/legal/terms" },
      { label: "Refund policy", href: "/legal/refund" },
    ],
  },
];

/** Mobile bottom navigation on the storefront. */
export const MOBILE_BOTTOM_NAV: NavItem[] = [
  { label: "Home", href: "/", icon: IconHome, exact: true },
  { label: "Browse", href: "/catalog", icon: IconSearch },
  { label: "Cart", href: "/cart", icon: IconShoppingCart },
  { label: "Orders", href: "/orders", icon: IconPackage },
  { label: "Account", href: "/account", icon: IconUser },
];

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Remembers whether a dashboard sidebar is collapsed. */
export const SIDEBAR_COOKIE = "dashboard_sidebar_open";

/** Customer dashboard navigation. */
export const BUYER_NAV_GROUPS: NavGroup[] = [
  {
    label: "My purchases",
    items: [
      { label: "Home", href: "/account", icon: IconHome, exact: true },
      { label: "My orders", href: "/orders", icon: IconPackage },
      { label: "My files", href: "/downloads", icon: IconDownload },
    ],
  },
  {
    label: "Shopping",
    items: [
      { label: "Find products", href: "/catalog", icon: IconSearch },
      { label: "Cart", href: "/cart", icon: IconShoppingCart, alsoFor: ["/checkout"] },
      { label: "Saved", href: "/wishlist", icon: IconHeart },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "My details", href: "/profile", icon: IconUser },
      { label: "Help", href: "/help", icon: IconHelpCircle },
    ],
  },
];

/** Seller dashboard navigation, grouped by the kind of work. */
export const SELLER_NAV_GROUPS: NavGroup[] = [
  {
    label: "Dashboard",
    items: [
      { label: "Overview", href: "/seller-dashboard", icon: IconLayoutDashboard, exact: true },
      { label: "Analytics", href: "/seller-dashboard/analytics", icon: IconChartBar },
    ],
  },
  {
    label: "Products",
    items: [
      { label: "My products", href: "/seller-dashboard/products", icon: IconPackages },
      { label: "Add product", href: "/seller-dashboard/products/new", icon: IconCirclePlus, needsApproval: true },
    ],
  },
  {
    label: "Sales",
    items: [
      { label: "Orders & delivery", href: "/seller-dashboard/orders", icon: IconClipboardList },
      { label: "Escrow", href: "/seller-dashboard/escrow", icon: IconHourglass },
      { label: "Payouts", href: "/seller-dashboard/payouts", icon: IconWallet },
    ],
  },
  {
    label: "Store",
    items: [
      { label: "Store details", href: "/seller-dashboard/store", icon: IconBuildingStore },
      { label: "Verification", href: "/seller-dashboard/verification", icon: IconShieldCheck },
    ],
  },
];

/** Admin dashboard navigation, grouped by the kind of work. */
export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: "Dashboard",
    items: [
      { label: "Overview", href: "/admin", icon: IconLayoutDashboard, exact: true },
      { label: "Analytics", href: "/admin/analytics", icon: IconChartBar },
    ],
  },
  {
    label: "Needs review",
    items: [
      { label: "Payments", href: "/admin/payments", icon: IconReceipt },
      { label: "Products", href: "/admin/products", icon: IconPackages },
      { label: "Sellers & KYC", href: "/admin/sellers", icon: IconShieldCheck },
      { label: "Refund requests", href: "/admin/disputes", icon: IconReceiptRefund },
      { label: "Reports", href: "/admin/reports", icon: IconFlag },
    ],
  },
  {
    label: "Money",
    items: [
      { label: "Orders & Escrow", href: "/admin/orders", icon: IconScale },
      { label: "Payouts", href: "/admin/payouts", icon: IconCoin },
    ],
  },
  {
    label: "Setup",
    items: [{ label: "Settings", href: "/admin/settings", icon: IconSettings }],
  },
  {
    label: "Records",
    items: [
      { label: "Users", href: "/admin/users", icon: IconUsers },
      { label: "Audit Logs", href: "/admin/audit-logs", icon: IconFileText },
    ],
  },
];

/** The nav item for the current page: the longest link that contains it. */
export function findActiveNavItem(pathname: string, groups: NavGroup[]): NavItem | undefined {
  const items = groups.flatMap((group) => group.items);
  const owner = items.find((item) => item.alsoFor?.includes(pathname));
  if (owner) return owner;
  return items
    .filter((item) => pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

/** Seller sidebar shortcut back to the public storefront. */
export const SELLER_STOREFRONT_LINK: NavItem = { label: "View storefront", href: "/", icon: IconBuildingStore };
