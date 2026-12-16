import type { Metadata } from "next";
import Link from "next/link";
import { ShellSkeleton } from "@/components/dashboard/skeletons";
import { type ReactNode } from "react";

import { NavLink } from "@/components/dashboard/nav-link";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isValidWhatsappNumber } from "@/lib/whatsapp";
import { logout } from "../login/actions";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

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
      <SuspenseReveal
        fallback={<ShellSkeleton />}
      >
        <StaffShell>{children}</StaffShell>
      </SuspenseReveal>
    </div>
  );
}

async function StaffShell({ children }: { children: ReactNode }) {
  // Proxy sudah menyaring; ini pemeriksaan kedua di server.
  const user = await requireStaff();
  const isOwner = user.role === "owner";

  return (
    <>
      <header className="border-b bg-card">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link href="/dashboard" className="text-lg font-extrabold tracking-[-0.02em]">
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
            <nav aria-label="Menu owner" className="flex flex-wrap gap-1 text-sm">
              <NavLink href="/dashboard">Kalender</NavLink>
              {OWNER_LINKS.map((link) => (
                <NavLink key={link.href} href={link.href}>
                  {link.label}
                </NavLink>
              ))}
            </nav>
          ) : null}
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {isOwner ? <SettingsWarning /> : null}
        {children}
      </main>
    </>
  );
}

/** Peringatan owner jika nomor WhatsApp belum diisi (PRD 9.5). */
async function SettingsWarning() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .select("whatsapp_number")
    .eq("id", 1)
    .maybeSingle();
  if (error || isValidWhatsappNumber(data?.whatsapp_number)) return null;
  return (
    <p role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
      Nomor WhatsApp belum diisi, jadi tombol booking di website belum berfungsi.{" "}
      <Link href="/dashboard/pengaturan" className="font-medium underline underline-offset-4">
        Isi di Pengaturan
      </Link>
    </p>
  );
}
