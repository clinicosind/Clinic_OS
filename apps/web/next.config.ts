import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@saarthi/core"],
  // The policy assistant is "coming soon". Its file stays in public/; remove this to open it again.
  async redirects() {
    return [{ source: "/policy-assistant.html", destination: "/roadmap", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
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
