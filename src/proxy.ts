import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16: "middleware" sekarang bernama "proxy".
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Hanya dashboard. Halaman publik tidak pernah diperiksa (tamu tidak login).
export const config = {
  matcher: ["/dashboard/:path*"],
};
