import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
const nextConfig: NextConfig = {
  trailingSlash: true,
  devIndicators: false,
  ...(dev
    ? {
        rewrites: async () => [
          { source: "/api/:path*", destination: "http://127.0.0.1:8788/api/:path*" },
        ],
      }
    : { output: "export" }),
};

export default nextConfig;
