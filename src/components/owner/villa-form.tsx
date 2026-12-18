"use client";

import { useActionState, useId } from "react";

import type { FormState } from "@/lib/owner/forms";
import { FormMessage, SubmitButton, TextAreaField, TextField } from "./form-parts";

/** Form data villa (tambah & ubah). `action` = createVilla atau updateVilla(id). */
export function VillaForm({
  action,
  defaults,
  submitLabel,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  defaults: Record<string, string>;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const activeId = useId();
  const values = state.values ?? defaults;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">Data villa</legend>
        <TextField name="name" label="Nama villa" state={state} defaults={defaults} required maxLength={120} />
        <TextField
          name="slug"
          label="Alamat halaman"
          state={state}
          defaults={defaults}
          inputMode="url"
          autoCapitalize="none"
          maxLength={80}
          hint="Bagian akhir link villa, mis. villa-kenanga → /villa/villa-kenanga. Kosongkan untuk dibuat dari nama. Mengubahnya membuat link lama tidak berlaku."
        />
        <div className="grid grid-cols-3 gap-3">
          <TextField name="capacity" label="Kapasitas tamu" state={state} defaults={defaults} inputMode="numeric" />
          <TextField name="bedrooms" label="Kamar tidur" state={state} defaults={defaults} inputMode="numeric" />
          <TextField name="bathrooms" label="Kamar mandi" state={state} defaults={defaults} inputMode="numeric" />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">Harga</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            name="base_price"
            label="Harga biasa per malam (Rp)"
            state={state}
            defaults={defaults}
            inputMode="numeric"
            placeholder="1.500.000"
          />
          <TextField
            name="weekend_price"
            label="Harga weekend per malam (Rp)"
            state={state}
            defaults={defaults}
            inputMode="numeric"
            placeholder="Kosongkan jika sama"
            hint="Untuk malam yang dimulai hari Jumat dan Sabtu."
          />
        </div>
        <TextField
          name="min_nights"
          label="Minimal menginap (malam)"
          state={state}
          defaults={defaults}
          inputMode="numeric"
          className="max-w-48"
        />
        <p className="text-sm text-muted-foreground">
          Harga musiman (libur Natal, Lebaran, dsb.) diatur di bagian Tarif musiman.
        </p>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">Deskripsi & fasilitas</legend>
        <TextAreaField name="description_id" label="Deskripsi (Indonesia)" state={state} defaults={defaults} maxLength={5000} />
        <TextAreaField name="description_en" label="Deskripsi (Inggris)" state={state} defaults={defaults} maxLength={5000} />
        <TextAreaField
          name="amenities"
          label="Fasilitas (Indonesia)"
          state={state}
          defaults={defaults}
          hint="Satu fasilitas per baris, mis. Kolam renang pribadi."
        />
        <TextAreaField
          name="amenities_en"
          label="Fasilitas (Inggris)"
          state={state}
          defaults={defaults}
          hint="Satu per baris, urutan sama dengan daftar Indonesia, mis. Private pool. Kosongkan untuk memakai daftar Indonesia."
        />
        <TextAreaField name="rules_id" label="Aturan villa (Indonesia)" state={state} defaults={defaults} maxLength={5000} />
        <TextAreaField name="rules_en" label="Aturan villa (Inggris)" state={state} defaults={defaults} maxLength={5000} />
        <TextField
          name="maps_url"
          label="Link Google Maps (opsional)"
          state={state}
          defaults={defaults}
          inputMode="url"
          autoCapitalize="none"
          placeholder="https://maps.app.goo.gl/…"
        />
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">Tampil di website</legend>
        <label
          htmlFor={activeId}
          className="flex min-h-14 items-center gap-3 rounded-xl border-2 px-4 py-3 text-base font-medium"
        >
          <input
            id={activeId}
            type="checkbox"
            name="is_active"
            defaultChecked={values.is_active === "on"}
            // key: centang ikut isian terakhir setelah form di-reset React.
            key={values.is_active ?? "off"}
            className="size-6 accent-emerald-600"
          />
          Tampilkan villa ini di website
        </label>
        <TextField
          name="sort_order"
          label="Urutan tampil"
          state={state}
          defaults={defaults}
          inputMode="numeric"
          className="max-w-48"
          hint="Angka kecil tampil lebih dulu."
        />
      </fieldset>

      <FormMessage state={state} />
      <SubmitButton className="h-12 sm:self-start sm:px-8">{submitLabel}</SubmitButton>
    </form>
  );
}
