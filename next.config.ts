import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // The redesign used to live at /test; it is now the main site. Query strings are preserved.
    return [
      { source: "/test", destination: "/", permanent: true },
      { source: "/test/:path*", destination: "/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
