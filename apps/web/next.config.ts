import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@adaptive-scholar/shared"],
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
};

export default nextConfig;
