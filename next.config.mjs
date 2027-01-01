const citemeshSfuOrigins = [...new Set(
  (process.env.CITEMESH_SFU_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      let parsed;
      try { parsed = new URL(value); } catch { throw new Error("Invalid CITEMESH_SFU_ORIGINS entry"); }
      if (parsed.protocol !== "https:" || parsed.origin !== value || parsed.pathname !== "/" ||
          parsed.search || parsed.hash || parsed.username || parsed.password) {
        throw new Error("CITEMESH_SFU_ORIGINS must contain HTTPS origins only, without paths or credentials");
      }
      return parsed.origin;
    }),
)];
const citemeshFrameSources = ["'self'", "https://www.youtube-nocookie.com", ...citemeshSfuOrigins];
const citemeshConnectSources = [
  "'self'",
  "https://vitals.vercel-insights.com",
  ...citemeshSfuOrigins,
  ...citemeshSfuOrigins.map((origin) => origin.replace(/^https:/u, "wss:")),
];
const citemeshMediaOrigins = ["self", ...citemeshSfuOrigins.map((origin) => '"' + origin + '"')].join(" ");
const citemeshPermissionsPolicy = "camera=(" + citemeshMediaOrigins + "), microphone=(" + citemeshMediaOrigins + "), geolocation=()";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/api/admin/db-migrations": [
      "./migrations/**/*.sql",
      "./scripts/db-migrate.mjs",
      "./scripts/db-preflight.mjs",
      "./scripts/db-migration-contract.mjs",
    ],
  },
  async redirects() {
    return [
      { source: '/temas', destination: '/investigacion', permanent: true },
      { source: '/investigacion/temas', destination: '/investigacion', permanent: true },
      { source: '/modulos', destination: '/proyectos', permanent: true },
      { source: '/mapa-hcu', destination: '/hcu', permanent: true },
      { source: '/publicaciones', destination: '/investigacion/publicaciones', permanent: true },
      { source: '/propuestas', destination: '/portal/propuestas/nueva', permanent: false },
      { source: '/portal/acceso', destination: '/sign-in', permanent: true },
      { source: '/api/research/topics', destination: '/api/v1/research/topics', permanent: true },
      { source: '/api/research/projects', destination: '/api/v1/research/projects', permanent: true },
    ]
  },
  async headers() {
    return [
      {
        source: '/build-evidence.json',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
          { key: 'Origin-Agent-Cluster', value: '?1' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Download-Options', value: 'noopen' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
          { key: 'Permissions-Policy', value: citemeshPermissionsPolicy },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'; img-src 'self' data: https:; frame-src " + citemeshFrameSources.join(" ") + "; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src " + citemeshConnectSources.join(" ") },
        ],
      },
    ]
  },
}

export default nextConfig
