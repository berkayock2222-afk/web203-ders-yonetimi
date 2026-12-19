import type { NextConfig } from "next";

// Bütün sayfalar oturuma (çereze) bağlı ve her istekte sunucuda üretilir;
// bu yüzden Cache Components / Partial Prefetching kapalı tutulur.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
