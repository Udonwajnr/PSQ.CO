import path from "node:path";
import { fileURLToPath } from "node:url";

const isDev = process.env.NODE_ENV === "development";

/**
 * Static policy so pages can stay prerendered; a nonce would force every page
 * to render per request. Extend per integration (Cloudinary, Paystack, GA4)
 * with exact hosts in the phase that adds it. See docs/ARCHITECTURE.md.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Browsers ignore this over plain http, so local production runs are unaffected.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

// The same account isAllowedImageUrl() accepts when a product is saved.
const cloudinary = process.env.CLOUDINARY_CLOUD_NAME;

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  cacheLife: {
    // Refreshed after a minute; if the database is down, pages keep the last good copy for up to a day.
    catalogue: { stale: 300, revalidate: 60, expire: 86_400 },
    // As above, but a browser also drops its own copy sooner, because the page shows stock.
    stock: { stale: 60, revalidate: 60, expire: 86_400 },
  },
  images: {
    remotePatterns: cloudinary ? [new URL(`https://res.cloudinary.com/${cloudinary}/**`)] : [],
  },
  experimental: {
    // Two root layouts means there is no shared layout to render a 404 in.
    globalNotFound: true,
  },
  turbopack: {
    // Explicit, so a lockfile in a parent folder is never mistaken for the root.
    root: path.dirname(fileURLToPath(import.meta.url)),
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
