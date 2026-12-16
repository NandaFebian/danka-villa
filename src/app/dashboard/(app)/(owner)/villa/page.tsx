import { Plus } from "lucide-react";
import Link from "next/link";
import { VillaListSkeleton } from "@/components/dashboard/skeletons";

import { buttonVariants } from "@/components/ui/button";
import { requireOwner } from "@/lib/auth/session";
import { formatRupiah } from "@/lib/i18n/format";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { VILLA_PHOTO_BUCKET } from "@/lib/villa-photos";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Daftar villa untuk owner (PRD 9.2 /dashboard/villa). Kartu, bukan tabel (9.6).
export default function VillaListPage() {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Kelola villa</h1>
        <Link href="/dashboard/villa/baru" className={cn(buttonVariants(), "h-11 text-base")}>
          <Plus aria-hidden /> Tambah villa
        </Link>
      </div>
      <SuspenseReveal fallback={<VillaListSkeleton />}>
        <VillaList />
      </SuspenseReveal>
    </section>
  );
}

async function VillaList() {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("villas")
    .select("id, name, slug, is_active, base_price, sort_order, villa_photos(storage_path, sort_order)")
    .order("sort_order")
    .order("name");

  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
        Gagal memuat daftar villa. Muat ulang halaman ini.
      </p>
    );
  }
  if (!data || data.length === 0) {
    return <p className="text-muted-foreground">Belum ada villa. Tekan Tambah villa untuk mulai.</p>;
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {data.map((villa) => {
        const photos = [...(villa.villa_photos ?? [])].sort((a, b) => a.sort_order - b.sort_order);
        const cover = photos[0]
          ? supabase.storage.from(VILLA_PHOTO_BUCKET).getPublicUrl(photos[0].storage_path).data.publicUrl
          : null;
        return (
          <li key={villa.id}>
            <Link
              href={`/dashboard/villa/${villa.id}`}
              className="flex gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/50 focus-visible:outline-2"
            >
              <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover} alt="" className="size-full object-cover" />
                ) : null}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="truncate font-semibold">{villa.name}</p>
                <p className="text-sm">{formatRupiah(villa.base_price)}/malam</p>
                <p className="text-sm text-muted-foreground">
                  {villa.is_active ? "Tampil di website" : "Tidak tampil di website"} · {photos.length} foto
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
