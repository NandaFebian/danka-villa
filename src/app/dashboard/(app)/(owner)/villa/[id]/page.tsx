import Link from "next/link";
import { notFound } from "next/navigation";
import { EditVillaSkeleton } from "@/components/dashboard/skeletons";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

import { PhotoManager } from "@/components/owner/photo-manager";
import { RateManager } from "@/components/owner/rate-manager";
import { VillaForm } from "@/components/owner/villa-form";
import { requireOwner } from "@/lib/auth/session";
import { overlappingRates, type RateRow } from "@/lib/owner/rate-form";
import { villaToValues } from "@/lib/owner/villa-form";
import { createClient } from "@/lib/supabase/server";
import { VILLA_PHOTO_BUCKET } from "@/lib/villa-photos";
import {
  deletePhoto,
  deleteRate,
  movePhoto,
  registerPhoto,
  saveRate,
  updatePhotoAlt,
  updateVilla,
} from "../actions";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Ubah villa: data & harga, foto, tarif musiman (PRD 9.2 /dashboard/villa).
export default function EditVillaPage({ params, searchParams }: PageProps<"/dashboard/villa/[id]">) {
  return (
    <section className="flex flex-col gap-4">
      <Link href="/dashboard/villa" className="text-sm underline underline-offset-4">
        ← Kembali ke daftar villa
      </Link>
      <SuspenseReveal fallback={<EditVillaSkeleton />}>
        <EditVilla params={params} searchParams={searchParams} />
      </SuspenseReveal>
    </section>
  );
}

async function EditVilla({
  params,
  searchParams,
}: Pick<PageProps<"/dashboard/villa/[id]">, "params" | "searchParams">) {
  await requireOwner();
  const { id } = await params;
  const { baru } = await searchParams;
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const [villaResult, photosResult, ratesResult] = await Promise.all([
    supabase.from("villas").select("*").eq("id", id).maybeSingle(),
    supabase.from("villa_photos").select("id, storage_path, alt, sort_order").eq("villa_id", id).order("sort_order").order("id"),
    supabase
      .from("seasonal_rates")
      .select("id, label, start_date, end_date, price, min_nights")
      .eq("villa_id", id)
      .order("start_date"),
  ]);

  if (villaResult.error || photosResult.error || ratesResult.error) {
    return (
      <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
        Gagal memuat data villa. Muat ulang halaman ini.
      </p>
    );
  }
  const villa = villaResult.data;
  if (!villa) notFound();

  const photos = (photosResult.data ?? []).map((p) => ({
    id: p.id,
    alt: p.alt,
    url: supabase.storage.from(VILLA_PHOTO_BUCKET).getPublicUrl(p.storage_path).data.publicUrl,
  }));
  const rateRows: RateRow[] = ratesResult.data ?? [];
  const rates = rateRows.map((rate) => ({
    ...rate,
    overlapsWith: overlappingRates(rate, rateRows).map((o) => o.label || "tarif tanpa nama"),
  }));

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{villa.name}</h1>
        <p className="text-sm text-muted-foreground">
          {villa.is_active ? (
            <>
              Tampil di website:{" "}
              <Link href={`/id/villa/${villa.slug}`} className="underline underline-offset-4" target="_blank">
                /id/villa/{villa.slug}
              </Link>
            </>
          ) : (
            "Belum tampil di website."
          )}
        </p>
      </div>

      {baru === "1" ? (
        <p role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-emerald-900">
          Villa tersimpan. Unggah foto di bawah, lalu centang &ldquo;Tampilkan villa ini di website&rdquo; dan simpan
          agar villa muncul di website.
        </p>
      ) : null}

      <div className="rounded-xl border p-4">
        <PhotoManager
          villaId={villa.id}
          photos={photos}
          actions={{ registerPhoto, updatePhotoAlt, movePhoto, deletePhoto }}
        />
      </div>

      <section className="flex flex-col gap-4 rounded-xl border p-4" aria-label="Data villa">
        <VillaForm
          action={updateVilla.bind(null, villa.id)}
          defaults={villaToValues(villa)}
          submitLabel="Simpan perubahan"
        />
      </section>

      <div className="rounded-xl border p-4">
        <RateManager rates={rates} saveRate={saveRate.bind(null, villa.id)} deleteRate={deleteRate.bind(null, villa.id)} />
      </div>
    </>
  );
}
