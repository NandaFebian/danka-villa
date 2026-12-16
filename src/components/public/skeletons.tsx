import { Skeleton, SkeletonRegion } from "@/components/ui/skeleton";

// Placeholder halaman publik selama data villa dimuat. Bentuk dan ukurannya
// mengikuti komponen asli supaya halaman tidak bergeser saat data datang.

/** Sama dengan VillaCard: foto 4:3, nama, kapasitas, harga. */
export function VillaCardSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="aspect-[4/3] w-full rounded-xl" />
      <div className="flex flex-col gap-2.5 py-0.5">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="mt-1 h-5 w-3/5" />
      </div>
    </div>
  );
}

export function VillaGridSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <SkeletonRegion label={label} className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <VillaCardSkeleton key={i} />
      ))}
    </SkeletonRegion>
  );
}

/** Daftar villa: kotak filter + kartu. */
export function VillaResultsSkeleton({ label }: { label: string }) {
  return (
    <SkeletonRegion label={label} className="mt-8 flex flex-col gap-8">
      <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-12 w-full rounded-md" />
          </div>
        ))}
        <Skeleton className="h-12 w-full rounded-md sm:w-40" />
      </div>
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <VillaCardSkeleton key={i} />
        ))}
      </div>
    </SkeletonRegion>
  );
}

/** Detail villa: judul, galeri, kalender + kotak booking. */
export function VillaDetailSkeleton({ label }: { label: string }) {
  return (
    <SkeletonRegion label={label} className="flex flex-col gap-10">
      <Skeleton className="h-4 w-24" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-2/3 sm:h-12 sm:w-1/2" />
        <Skeleton className="h-5 w-3/4 sm:w-96" />
      </div>
      <div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2">
        <Skeleton className="aspect-[4/3] w-full rounded-xl sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:h-full sm:min-h-80" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="hidden aspect-[4/3] w-full rounded-xl sm:block" />
        ))}
      </div>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-6 w-48" />
          <div className="flex items-center justify-between">
            <Skeleton className="size-11" />
            <Skeleton className="h-5 w-32" />
            <Skeleton className="size-11" />
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 35 }, (_, i) => (
              <Skeleton key={i} className="h-11 sm:h-12" />
            ))}
          </div>
        </div>
        <div className="flex w-full flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 lg:w-96">
          <Skeleton className="h-6 w-24" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
          </div>
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-14 w-full rounded-lg" />
        </div>
      </div>
    </SkeletonRegion>
  );
}
