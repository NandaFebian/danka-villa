import { Skeleton, SkeletonRegion } from "@/components/ui/skeleton";

// Placeholder dashboard selama data dimuat; bentuknya mengikuti halaman asli.

const LABEL = "Memuat…";

/** Header dashboard (nama, akun, tombol keluar, menu) + isi halaman. */
export function ShellSkeleton() {
  return (
    <SkeletonRegion label={LABEL}>
      <div className="border-b bg-card">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-6 w-32" />
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-16 rounded-md" />
            </div>
          </div>
          <div className="flex gap-1">
            {[72, 56, 80, 64, 60, 72].map((w, i) => (
              <Skeleton key={i} className="h-8 rounded-md" style={{ width: w }} />
            ))}
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-5xl px-4 py-6">
        <PageSkeleton />
      </div>
    </SkeletonRegion>
  );
}

/** Halaman umum: judul + beberapa kartu. Dipakai saat hak akses diperiksa. */
export function PageSkeleton() {
  return (
    <SkeletonRegion label={LABEL} className="flex flex-col gap-4">
      <Skeleton className="h-7 w-48" />
      <CardRows count={3} />
    </SkeletonRegion>
  );
}

function CardRows({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-xl border p-3">
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      ))}
    </div>
  );
}

/** Kalender pegawai: pilihan villa + kalender satu bulan. */
export function StaffCalendarSkeleton() {
  return (
    <SkeletonRegion label={LABEL} className="flex flex-col gap-5">
      <div className="-mx-4 flex gap-3 overflow-hidden px-4 pb-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex w-36 shrink-0 flex-col overflow-hidden rounded-xl border-2">
            <Skeleton className="aspect-[4/3] w-full rounded-none" />
            <div className="px-2 py-2">
              <Skeleton className="h-4 w-3/4" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="size-12 rounded-md" />
        <Skeleton className="h-6 w-36" />
        <Skeleton className="size-12 rounded-md" />
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} className="h-12 rounded-md" />
        ))}
      </div>
    </SkeletonRegion>
  );
}

/** Daftar villa owner: kartu dengan foto kecil. */
export function VillaListSkeleton() {
  return (
    <SkeletonRegion label={LABEL} className="grid gap-3 sm:grid-cols-2">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3 rounded-xl border p-3">
          <Skeleton className="size-20 shrink-0 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2 py-1">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** Ubah villa: judul, foto, form data, tarif musiman. */
export function EditVillaSkeleton() {
  return (
    <SkeletonRegion label={LABEL} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex flex-col gap-3 rounded-xl border p-4">
        <Skeleton className="h-5 w-24" />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="aspect-square rounded-lg" />
          ))}
        </div>
      </div>
      <FormSkeleton fields={6} />
      <div className="flex flex-col gap-3 rounded-xl border p-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </SkeletonRegion>
  );
}

/** Form berlabel: label + kolom isian + tombol simpan. */
export function FormSkeleton({ fields }: { fields: number }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border p-4">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-11 w-full rounded-md" />
        </div>
      ))}
      <Skeleton className="h-11 w-40 rounded-md" />
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <SkeletonRegion label={LABEL}>
      <div className="flex flex-col gap-4 rounded-xl border p-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full rounded-md" />
          </div>
        ))}
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-28 w-full rounded-md" />
          </div>
        ))}
        <Skeleton className="h-11 w-40 rounded-md" />
      </div>
    </SkeletonRegion>
  );
}

/** Akun pegawai: tombol tambah + daftar akun. */
export function StaffListSkeleton() {
  return (
    <SkeletonRegion label={LABEL} className="flex flex-col gap-4">
      <Skeleton className="h-11 w-40 rounded-md" />
      <CardRows count={3} />
    </SkeletonRegion>
  );
}

/** Ringkasan: navigasi bulan, total, kartu per villa. */
export function SummarySkeleton() {
  return (
    <SkeletonRegion label={LABEL} className="flex flex-col gap-4">
      <MonthNavSkeleton />
      <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4">
        <Skeleton className="h-5 w-24" />
        <BigNumbers />
        <Skeleton className="h-4 w-full max-w-sm" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-3 rounded-xl border p-4">
            <Skeleton className="h-5 w-32" />
            <BigNumbers />
            <Skeleton className="h-4 w-full" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

function BigNumbers() {
  return (
    <div className="flex gap-6">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton className="h-8 w-12" />
          <Skeleton className="h-4 w-28" />
        </div>
      ))}
    </div>
  );
}

function MonthNavSkeleton() {
  return (
    <div className="flex items-center justify-between">
      <Skeleton className="size-11 rounded-md" />
      <Skeleton className="h-6 w-36" />
      <Skeleton className="size-11 rounded-md" />
    </div>
  );
}

/** Riwayat: filter, navigasi bulan, daftar perubahan. */
export function HistorySkeleton() {
  return (
    <SkeletonRegion label={LABEL} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border p-3">
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-11 w-full rounded-md" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-44 rounded-md" />
        </div>
        <Skeleton className="h-11 w-28 rounded-md" />
      </div>
      <MonthNavSkeleton />
      <CardRows count={4} />
    </SkeletonRegion>
  );
}
