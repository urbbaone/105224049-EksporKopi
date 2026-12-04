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
};

export default nextConfig;