// Cek cepat di Proxy: apakah /{lang}/villa/{slug} milik villa aktif?
// Halaman detail dialirkan (streaming), jadi `notFound()` di dalamnya hanya
// menghasilkan "soft 404" (status 200 + noindex). Dengan mengecek slug sebelum
// render, villa yang tidak ada/nonaktif mendapat status HTTP 404 sungguhan
// (PRD 9.5 "Villa dinonaktifkan → halamannya 404"; SEO M6).

/** Sama dengan aturan slug di form villa owner. */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG = 80;

/** Path detail villa publik → { lang, slug }, atau null jika bukan. */
export function parseVillaDetailPath(pathname: string): { lang: string; slug: string } | null {
  const m = /^\/(id|en)\/villa\/([^/]+)\/?$/.exec(pathname);
  if (!m) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(m[2]);
  } catch {
    slug = m[2];
  }
  return { lang: m[1], slug };
}

export type VillaSlugStatus = "found" | "missing" | "unknown";

/**
 * "found" = villa aktif ada; "missing" = pasti tidak ada/nonaktif (balas 404);
 * "unknown" = tidak bisa dipastikan (env kosong, jaringan/ Supabase gagal,
 * waktu habis). Untuk "unknown" halaman tetap dirender seperti biasa dan
 * menangani sendiri pesan gagal muat / soft 404, jadi gangguan sesaat tidak
 * pernah membuat villa yang ada tampak hilang.
 */
export async function checkVillaSlug(
  slug: string,
  options: {
    supabaseUrl: string | undefined;
    anonKey: string | undefined;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<VillaSlugStatus> {
  if (slug.length > MAX_SLUG || !SLUG_RE.test(slug)) return "missing";
  const { supabaseUrl, anonKey, fetchImpl = fetch, timeoutMs = 1500 } = options;
  if (!supabaseUrl || !anonKey) return "unknown";

  const url = new URL("/rest/v1/villas", supabaseUrl);
  url.searchParams.set("select", "id");
  url.searchParams.set("slug", `eq.${slug}`);
  url.searchParams.set("is_active", "eq.true");
  url.searchParams.set("limit", "1");

  try {
    const res = await fetchImpl(url, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return "unknown";
    const rows: unknown = await res.json();
    if (!Array.isArray(rows)) return "unknown";
    return rows.length > 0 ? "found" : "missing";
  } catch {
    return "unknown";
  }
}
