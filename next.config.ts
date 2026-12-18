import type { NextConfig } from "next";

// Foto villa disajikan dari Supabase Storage (bucket publik `villa-photos`).
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const storagePattern = supabaseUrl
  ? new URL("/storage/v1/object/public/**", supabaseUrl)
  : null;
const isLocalSupabase =
  !!supabaseUrl && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(supabaseUrl).hostname);

// URL situs WordPress lama di domain yang sama (bahasa Inggris), dialihkan
// permanen (308) ke halaman baru supaya link & peringkat pencarian tidak hilang.
// Versi dengan garis miring di akhir ("/about/") lebih dulu dibuang oleh
// redirect bawaan Next (`trailingSlash: false`), lalu cocok dengan aturan ini.
// Anchor paket (#slug) = `slug` di content/packages.json.
const LEGACY_REDIRECTS = [
  { source: "/romantic-villa", destination: "/en/villa/villa-danka" },
  { source: "/family-villa", destination: "/en/villa/villa-dankalih" },
  { source: "/about", destination: "/en" },
  { source: "/contact", destination: "/en#lokasi" },
  { source: "/honeymoon-package", destination: "/en/paket#honeymoon" },
  { source: "/intimate-package", destination: "/en/paket#intimate" },
  { source: "/one-night-lovecation-package", destination: "/en/paket#lovecation" },
  { source: "/romantic-dinner-package", destination: "/en/paket#romantic-dinner" },
  { source: "/chse", destination: "/en" },
  // Halaman contoh bawaan tema lama (bukan konten villa).
  { source: "/services", destination: "/en" },
  { source: "/projects", destination: "/en" },
  { source: "/testimonials", destination: "/en" },
].map((r) => ({ ...r, permanent: true }));

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Halaman 404 untuk URL yang tidak cocok dengan route mana pun. Dibutuhkan
    // karena ada dua root layout: `app/[lang]` (publik) dan `app/dashboard`.
    globalNotFound: true,
  },
  images: {
    remotePatterns: storagePattern ? [storagePattern] : [],
    // Supabase lokal (127.0.0.1) hanya untuk pengembangan.
    dangerouslyAllowLocalIP: isLocalSupabase,
  },
  async headers() {
    // Header keamanan dasar untuk semua halaman (M6).
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  async redirects() {
    // "/" mengarah ke bahasa default (PRD 9.2). Sementara (307) agar bebas diubah.
    return [{ source: "/", destination: "/id", permanent: false }, ...LEGACY_REDIRECTS];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
