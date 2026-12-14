import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth/session";
import { logout } from "../login/actions";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

const OWNER_LINKS = [
  { href: "/dashboard/villa", label: "Villa" },
  { href: "/dashboard/pengaturan", label: "Pengaturan" },
  { href: "/dashboard/pegawai", label: "Pegawai" },
  { href: "/dashboard/riwayat", label: "Riwayat" },
  { href: "/dashboard/ringkasan", label: "Ringkasan" },
] as const;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <Suspense
        fallback={<p className="p-6 text-sm text-muted-foreground">Memuat…</p>}
      >
        <StaffShell>{children}</StaffShell>
      </Suspense>
    </div>
  );
}

async function StaffShell({ children }: { children: ReactNode }) {
  // Proxy sudah menyaring; ini pemeriksaan kedua di server.
  const user = await requireStaff();
  const isOwner = user.role === "owner";

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link href="/dashboard" className="text-lg font-semibold">
              Dashboard
            </Link>
            <div className="flex min-w-0 items-center gap-3">
              <span className="truncate text-sm text-muted-foreground">
                {user.fullName} · {isOwner ? "Owner" : "Pegawai"}
              </span>
              <form action={logout}>
                <Button type="submit" variant="outline" size="sm">
                  Keluar
                </Button>
              </form>
            </div>
          </div>
          {isOwner ? (
            <nav className="flex flex-wrap gap-2 text-sm">
              <Link href="/dashboard" className="rounded-md px-2 py-1 hover:bg-accent">
                Kalender
              </Link>
              {OWNER_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-md px-2 py-1 hover:bg-accent"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
