import type { NextConfig } from "next";

// Applied to every response. Deliberately limited to directives that can't
// break the site or /studio: a full script/style Content-Security-Policy
// would need per-request nonces for Next's inline scripts and an allowlist of
// Sanity's domains, so it isn't attempted here.
const securityHeaders = [
  // Block other sites from framing any page (clickjacking on /admin).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  // HTTPS-only for 2 years. No includeSubDomains, so other subdomains of the
  // site's domain aren't affected.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
