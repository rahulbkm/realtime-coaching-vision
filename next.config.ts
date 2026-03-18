import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/realtime-coaching-vision",
  images: { unoptimized: true },
};

export default nextConfig;
