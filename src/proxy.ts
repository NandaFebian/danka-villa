import { NextResponse, type NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";
import { checkVillaSlug, parseVillaDetailPath } from "@/lib/villa-route-check";

// Next.js 16: "middleware" sekarang bernama "proxy".
//
// - /dashboard: sesi & hak akses (M2).
// - /{id|en}/villa/{slug}: hanya cek apakah villa aktif ada, supaya villa yang
//   tidak ada/nonaktif dijawab HTTP 404 (M6). Tidak membaca sesi atau cookie:
//   tamu tetap tidak pernah login atau diarahkan ke login.
/** Path tanpa route mana pun (lihat `next.config.ts`: globalNotFound). */
const NOT_FOUND_PATH = "/_villa-tidak-ditemukan/404";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/dashboard")) return updateSession(request);

  const detail = parseVillaDetailPath(pathname);
  if (detail) {
    const status = await checkVillaSlug(detail.slug, {
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    });
    if (status === "missing") {
      // Tulis ulang ke path yang tidak punya route: Next.js merender
      // `app/global-not-found.tsx` dengan status 404 (URL di browser tetap).
      const target = request.nextUrl.clone();
      target.pathname = NOT_FOUND_PATH;
      target.search = "";
      return NextResponse.rewrite(target);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/:lang(id|en)/villa/:slug"],
};
