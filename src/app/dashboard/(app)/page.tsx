import { io } from "next/cache";
import { StaffCalendarSkeleton } from "@/components/dashboard/skeletons";

import { StaffCalendar } from "@/components/dashboard/staff-calendar";
import type { DashboardVilla } from "@/components/dashboard/villa-picker";
import { requireStaff } from "@/lib/auth/session";
import { todayIn } from "@/lib/calendar/dates";
import { VILLA_TIMEZONE } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import { VILLA_PHOTO_BUCKET } from "@/lib/villa-photos";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Layar utama pegawai (PRD 4.4, 9.6): pilih villa → kalender → tiga tombol status.
export default function DashboardHome() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Kalender villa</h1>
      <SuspenseReveal fallback={<StaffCalendarSkeleton />}>
        <CalendarLoader />
      </SuspenseReveal>
    </section>
  );
}

async function CalendarLoader() {
  await requireStaff();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("villas")
    .select("id, name, is_active, sort_order, villa_photos(storage_path, sort_order)")
    .order("sort_order")
    .order("name");

  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
        Gagal memuat daftar villa. Muat ulang halaman ini.
      </p>
    );
  }

  const villas: DashboardVilla[] = (data ?? [])
    // Villa aktif dulu; villa nonaktif tetap bisa diatur kalendernya.
    .sort((a, b) => Number(b.is_active) - Number(a.is_active))
    .map((v) => {
      const photo = [...(v.villa_photos ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
      return {
        id: v.id,
        name: v.name,
        isActive: v.is_active,
        photoUrl: photo
          ? supabase.storage.from(VILLA_PHOTO_BUCKET).getPublicUrl(photo.storage_path).data.publicUrl
          : null,
      };
    });

  // "Hari ini" di zona waktu villa, dihitung per permintaan.
  await io();
  const today = todayIn(VILLA_TIMEZONE);

  return <StaffCalendar villas={villas} today={today} />;
}
