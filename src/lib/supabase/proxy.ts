import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { decideAccess, type Viewer } from "@/lib/auth/access";
import type { Database } from "@/types/database";
import { supabaseAnonKey, supabaseUrl } from "./env";

/**
 * Dijalankan oleh `src/proxy.ts` untuk setiap halaman /dashboard:
 * memperbarui sesi Supabase (cookie), lalu menerapkan aturan akses di
 * `lib/auth/access.ts`. Halaman publik tidak melewati fungsi ini.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  // getUser() memeriksa token ke server Auth (bukan sekadar membaca cookie),
  // jadi akun yang di-ban atau sesi yang dicabut tidak lolos.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let viewer: Viewer = { kind: "guest" };
  if (user) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      // Jangan keluarkan pengguna hanya karena gangguan sementara.
      return new NextResponse("Gagal memeriksa akun. Coba muat ulang halaman.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    viewer = {
      kind: "member",
      role: profile?.role ?? null,
      isActive: profile?.is_active ?? false,
    };
  }

  const decision = decideAccess(
    request.nextUrl.pathname,
    request.nextUrl.search,
    viewer,
  );
  if (decision.type === "allow") return response;

  if (decision.signOut) {
    await supabase.auth.signOut({ scope: "local" });
  }

  const redirect = NextResponse.redirect(new URL(decision.to, request.url));
  // Bawa cookie sesi yang baru diperbarui/dihapus ke respons redirect.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  const cacheControl = response.headers.get("cache-control");
  if (cacheControl) redirect.headers.set("cache-control", cacheControl);
  return redirect;
}
