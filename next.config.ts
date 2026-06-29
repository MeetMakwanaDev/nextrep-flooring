import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

const scriptSrc = [
  "script-src 'self' 'unsafe-inline'",
  !isProduction ? "'unsafe-eval'" : "",
]
  .filter(Boolean)
  .join(" ");

const connectSrc = [
  "connect-src 'self' https: wss:",
  !isProduction ? "ws:" : "",
]
  .filter(Boolean)
  .join(" ");

const securityHeaders = [
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "img-src 'self' data: blob: https:",
      "style-src 'self' 'unsafe-inline'",
      scriptSrc,
      "font-src 'self' data:",
      connectSrc,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      isProduction ? "upgrade-insecure-requests" : "",
    ]
      .filter(Boolean)
      .join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1"],
  outputFileTracingIncludes: {
    "/api/office-documents/subcontractor-agreement": [
      "./private/office-documents/subcontractor-agreement-final.pdf",
    ],
  },
  async redirects() {
    // Compatibility aliases keep prior bookmarks pointed at the launch workspaces.
    return [
      {
        source: "/open-balances",
        destination: "/financials",
        permanent: true,
      },
      {
        source: "/work-tomorrow",
        destination: "/dispatch",
        permanent: true,
      },
      {
        source: "/installer-ops",
        destination: "/installers",
        permanent: true,
      },
      {
        source: "/awaiting-material",
        destination: "/jobs?view=awaiting-material",
        permanent: true,
      },
      {
        source: "/customer-to-call",
        destination: "/jobs?view=needs-contact",
        permanent: true,
      },
      {
        source: "/jobs-to-close-out",
        destination: "/jobs?view=closeout",
        permanent: true,
      },
      {
        source: "/work-orders",
        destination: "/dispatch",
        permanent: true,
      },
      {
        source: "/work-orders/:id",
        destination: "/jobs/:id",
        permanent: true,
      },
      {
        source: "/jobs/:id/edit",
        destination: "/jobs/:id",
        permanent: true,
      },
      {
        source: "/estimates",
        destination: "/sales",
        permanent: true,
      },
      {
        source: "/estimates/:path*",
        destination: "/sales",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/login",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0" },
          { key: "Pragma", value: "no-cache" },
        ],
      },
    ];
  },
};

export default nextConfig;
