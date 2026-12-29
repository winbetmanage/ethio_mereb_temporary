import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Noto_Serif_Ethiopic } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/shadcn/sonner";
import { FlashToast } from "@/components/shared/FlashToast";
import { MARKETPLACE_RULES } from "@/config/marketplace";

const body = Figtree({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
/** Amharic letters. Only downloaded on pages that show some. Keep it variable: Google serves fixed weights from addresses next/font cannot read. */
const ethiopic = Noto_Serif_Ethiopic({
  subsets: ["ethiopic"],
  variable: "--font-ethiopic",
  display: "swap",
  preload: false,
});

const brand = MARKETPLACE_RULES.brand;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: {
    default: `${brand.name} — ${brand.tagline}`,
    template: `%s · ${brand.name}`,
  },
  description: `${brand.tagline} ${brand.supportLine} Buy Ethiopian digital products and fixed-scope service packs with manual payment verification and escrow protection.`,
  applicationName: brand.name,
  keywords: [
    "Ethiopia",
    "digital products",
    "freelance services",
    "escrow",
    "Telebirr",
    "CBE Birr",
    "marketplace",
  ],
  openGraph: {
    type: "website",
    siteName: brand.name,
    title: `${brand.name} — ${brand.tagline}`,
    description: `${brand.tagline} ${brand.supportLine}`,
  },
  twitter: {
    card: "summary_large_image",
    title: `${brand.name} — ${brand.tagline}`,
    description: `${brand.tagline} ${brand.supportLine}`,
  },
  icons: {
    icon: "/images/icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: brand.colors.primary,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${ethiopic.variable}`}>
      <body className="min-h-screen bg-surface font-sans text-ink antialiased">
        {children}
        <Toaster />
        <FlashToast />
      </body>
    </html>
  );
}
