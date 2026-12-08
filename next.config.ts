import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,

  // Opsi root-level untuk outputFileTracingRoot
  outputFileTracingRoot: path.join(__dirname, "./"),
  
  // Opsi konfigurasi Turbopack (opsional jika dibutuhkan)
  turbopack: {
    root: path.join(__dirname, "./"),
  },

  experimental: {
    agentUpgrade: "security",
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;