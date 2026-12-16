import { StaffListSkeleton } from "@/components/dashboard/skeletons";

import { StaffManager } from "@/components/owner/staff-manager";
import { requireOwner } from "@/lib/auth/session";
import { listStaffAccounts } from "@/lib/auth/staff-accounts";
import { NO_ADMIN_KEY } from "@/lib/owner/staff-form";
import { createAdminClient } from "@/lib/supabase/admin";
import { createStaff, resetPassword, setActive } from "./actions";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Akun pegawai (PRD 9.2 /dashboard/pegawai): tambah, ganti password, nonaktifkan.
export default function StaffPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Pegawai</h1>
      <p className="text-muted-foreground">
        Pegawai login dengan email dan password yang Anda buat di sini. Pegawai hanya bisa mengubah kalender.
      </p>
      <SuspenseReveal fallback={<StaffListSkeleton />}>
        <StaffLoader />
      </SuspenseReveal>
    </section>
  );
}

async function StaffLoader() {
  await requireOwner();
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return (
      <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900">
        {NO_ADMIN_KEY}
      </p>
    );
  }

  let accounts;
  try {
    accounts = await listStaffAccounts(admin);
  } catch (error) {
    console.error("Daftar pegawai gagal dimuat", error);
    return (
      <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
        Gagal memuat daftar pegawai. Muat ulang halaman ini.
      </p>
    );
  }

  return (
    <StaffManager
      accounts={accounts.map(({ id, fullName, email, role, isActive }) => ({ id, fullName, email, role, isActive }))}
      actions={{ createStaff, resetPassword, setActive }}
    />
  );
}
