import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["*.e2b.app"],
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "5000",
        pathname: "/images/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "5000",
        pathname: "/images/**",
      },
      {
        protocol: "http",
        hostname: "192.168.29.27",
        port: "5000",
        pathname: "/images/**",
      },
    ],
  },

  devIndicators: false,
};

export default nextConfig;
