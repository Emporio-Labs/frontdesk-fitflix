/** @type {import('next').NextConfig} */
// AN-06: PostHog shared dashboards may be framed. The configured dashboard's
// origin plus PostHog's cloud app hosts (US / EU).
const posthogFrameOrigins = new Set(['https://us.posthog.com', 'https://eu.posthog.com', 'https://app.posthog.com'])
try {
  const raw = process.env.NEXT_PUBLIC_POSTHOG_DASHBOARD_URL?.trim()
  if (raw) {
    const u = new URL(raw)
    if (u.protocol === 'https:') posthogFrameOrigins.add(u.origin)
  }
} catch {
  // a bad URL is reported on the page itself; don't break the build
}
const POSTHOG_FRAME_SRC = [...posthogFrameOrigins].join(' ')

const nextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/favicon.ico',
        destination: '/icon-light-32x32.png',
      },
    ]
  },
  async headers() {
    return [
      {
        // Allow camera ONLY on the attendance page (needed for QR scanner)
        source: '/admin/attendance',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https: http://localhost:3000 http://127.0.0.1:3000",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' http://localhost:3000 https:",
              "media-src 'self' blob:",
              "frame-ancestors 'none'",
              // AN-06: the PostHog shared dashboard on /admin/analytics/posthog.
              `frame-src 'self' ${POSTHOG_FRAME_SRC}`,
            ].join('; '),
          },
        ],
      },
      {
        // Block camera on all other routes
        source: '/((?!admin/attendance).*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            // Adjust connect-src and img-src as external API domains are confirmed
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com", // unsafe-eval needed for Next.js dev; tighten in prod
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              // http://localhost:3000 & 127.0.0.1:3000: local backend serves /uploads when S3 isn't configured.
              "img-src 'self' data: blob: https: http://localhost:3000 http://127.0.0.1:3000",
              "font-src 'self' data: https://fonts.gstatic.com",
              // wss: required for ZEGOCLOUD real-time signalling (accesshub/weblogger sockets on *.coolbcloud.com / coolzcloud.com / coolgcloud.com). https: does NOT cover the wss: scheme.
              "connect-src 'self' http://localhost:3000 ws://localhost:3000 https: wss: https://*.zego.im wss://*.zego.im https://*.coolzcloud.com wss://*.coolzcloud.com https://*.coolbcloud.com wss://*.coolbcloud.com https://*.coolgcloud.com wss://*.coolgcloud.com",
              "frame-ancestors 'none'",
              // AN-06: the PostHog shared dashboard on /admin/analytics/posthog.
              `frame-src 'self' ${POSTHOG_FRAME_SRC}`,
            ].join('; '),
          },
        ],
      },
    ]
  },
  webpack: (config) => {
    config.output = {
      ...config.output,
      hashFunction: 'sha256',
    };
    return config;
  },
}

export default nextConfig
