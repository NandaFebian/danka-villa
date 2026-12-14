import Link from "next/link";

import { VillaForm } from "@/components/owner/villa-form";
import { createVilla } from "../actions";

// Tambah villa (PRD 4.4). Villa baru belum tampil sampai owner mencentang
// "Tampilkan villa ini di website", agar foto bisa diunggah dulu.
const NEW_VILLA_DEFAULTS: Record<string, string> = {
  capacity: "2",
  bedrooms: "1",
  bathrooms: "1",
  min_nights: "1",
  sort_order: "0",
};

export default function NewVillaPage() {
  return (
    <section className="flex flex-col gap-4">
      <Link href="/dashboard/villa" className="text-sm underline underline-offset-4">
        ← Kembali ke daftar villa
      </Link>
      <h1 className="text-xl font-semibold">Tambah villa</h1>
      <p className="text-muted-foreground">
        Setelah disimpan, Anda bisa mengunggah foto dan mengatur tarif musiman.
      </p>
      <VillaForm action={createVilla} defaults={NEW_VILLA_DEFAULTS} submitLabel="Simpan villa" />
    </section>
  );
}
