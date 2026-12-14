// Aturan akses halaman dashboard (PRD v3, 9.2 & 9.4).
// Fungsi murni tanpa I/O, dipakai oleh proxy dan diuji dengan Vitest.

import type { ProfileRole } from "@/types/database";

export const LOGIN_PATH = "/dashboard/login";
export const DASHBOARD_PATH = "/dashboard";

/** Halaman khusus owner. Pegawai yang membukanya diarahkan ke /dashboard. */
export const OWNER_PATHS = [
  "/dashboard/villa",
  "/dashboard/pengaturan",
  "/dashboard/pegawai",
  "/dashboard/riwayat",
  "/dashboard/ringkasan",
] as const;

/** Alasan login ditolak, dikirim lewat query `?error=` ke halaman login. */
export type LoginError = "nonaktif";

export type Viewer =
  | { kind: "guest" }
  | { kind: "member"; role: ProfileRole | null; isActive: boolean };

export type AccessDecision =
  | { type: "allow" }
  | { type: "redirect"; to: string; signOut?: boolean };

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isDashboardPath(pathname: string): boolean {
  return matchesPrefix(pathname, DASHBOARD_PATH);
}

export function isOwnerPath(pathname: string): boolean {
  return OWNER_PATHS.some((prefix) => matchesPrefix(pathname, prefix));
}

/**
 * Hanya terima tujuan setelah login yang berada di dalam /dashboard,
 * agar parameter `next` tidak bisa dipakai untuk mengarahkan ke situs lain.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return DASHBOARD_PATH;
  }
  const pathname = next.split(/[?#]/, 1)[0];
  if (!isDashboardPath(pathname) || matchesPrefix(pathname, LOGIN_PATH)) {
    return DASHBOARD_PATH;
  }
  return next;
}

function loginUrl(params: Record<string, string>): string {
  const query = new URLSearchParams(params).toString();
  return query ? `${LOGIN_PATH}?${query}` : LOGIN_PATH;
}

/**
 * Tentukan apa yang terjadi saat seseorang membuka `pathname`.
 * Halaman di luar /dashboard selalu boleh dibuka tanpa login (tamu tidak pernah login).
 */
export function decideAccess(
  pathname: string,
  search: string,
  viewer: Viewer,
): AccessDecision {
  if (!isDashboardPath(pathname)) return { type: "allow" };

  const active =
    viewer.kind === "member" && viewer.isActive && viewer.role !== null;

  // Akun yang login tapi nonaktif atau tanpa profil: keluarkan sesinya.
  if (viewer.kind === "member" && !active) {
    if (matchesPrefix(pathname, LOGIN_PATH)) {
      return { type: "allow" };
    }
    return {
      type: "redirect",
      to: loginUrl({ error: "nonaktif" satisfies LoginError }),
      signOut: true,
    };
  }

  if (matchesPrefix(pathname, LOGIN_PATH)) {
    return active ? { type: "redirect", to: DASHBOARD_PATH } : { type: "allow" };
  }

  if (!active) {
    const next = `${pathname}${search}`;
    return {
      type: "redirect",
      to: next === DASHBOARD_PATH ? LOGIN_PATH : loginUrl({ next }),
    };
  }

  if (isOwnerPath(pathname) && viewer.role !== "owner") {
    return { type: "redirect", to: DASHBOARD_PATH };
  }

  return { type: "allow" };
}
