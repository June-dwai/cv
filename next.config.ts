import type { NextConfig } from "next";

const privateSetting = /^(DATABASE_URL(?:_UNPOOLED)?|POSTGRES_.*|PG(?:HOST(?:_UNPOOLED)?|USER|PASSWORD|DATABASE)|BLOB_READ_WRITE_TOKEN|ADMIN_PASSWORD|SESSION_SECRET)$/;
if (process.env.VERCEL_ENV === "preview" && Object.keys(process.env).some((key) => privateSetting.test(key) && Boolean(process.env[key]))) {
  throw new Error("Preview builds require an environment without database, Blob, or administrator credentials.");
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none';",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
