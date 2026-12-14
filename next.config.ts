import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gói server tối giản vào .next/standalone để image Docker nhỏ (xem Dockerfile).
  output: "standalone",
};

export default nextConfig;
