import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Prisma's query engine and bcryptjs must stay external to the server bundle.
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  images: {
    // Sellers provide product image URLs (https only). Tighten to a CDN allow-list before launch.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
    // Product images are external URLs; serve them directly without the optimizer
    // so the app has no native image-processing dependency.
    unoptimized: true,
  },
  experimental: {
    // Server Actions only carry small form payloads; binary uploads go through /api/upload.
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
