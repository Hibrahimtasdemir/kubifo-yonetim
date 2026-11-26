
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const supabaseOrigin = supabaseUrl
  ? new URL(supabaseUrl).origin
  : null;

const supabaseRealtimeOrigin = supabaseOrigin?.replace(
  /^https:/,
  "wss:",
);

const connectSources = [
  "'self'",
  ...(supabaseOrigin ? [supabaseOrigin] : []),
  ...(supabaseRealtimeOrigin ? [supabaseRealtimeOrigin] : []),
  ...(process.env.NODE_ENV === "development"
    ? [
        "ws://localhost:3000",
        "ws://127.0.0.1:3000",
      ]
    : []),
];

const imageSources = [
  "'self'",
  "data:",
  "blob:",
  ...(supabaseOrigin ? [supabaseOrigin] : []),
];

const cspReportOnly = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "script-src 'self'",
  "style-src 'self'",
  `connect-src ${connectSources.join(" ")}`,
  `img-src ${imageSources.join(" ")}`,
  "font-src 'self' data:",
  "frame-src https://www.youtube-nocookie.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const securityHeaders = [
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Content-Security-Policy-Report-Only",
    value: cspReportOnly,
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
