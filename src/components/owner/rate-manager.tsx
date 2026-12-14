"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { Button } from "@/components/ui/button";
import { formatShortDate } from "@/lib/calendar/labels";
import { formatRupiah } from "@/lib/i18n/format";
import type { FormState } from "@/lib/owner/forms";
import type { RateRow } from "@/lib/owner/rate-form";
import { FormMessage, SubmitButton, TextField } from "./form-parts";

export type RateView = RateRow & { overlapsWith: string[] };

type SaveRate = (rateId: string | null, prev: FormState, form: FormData) => Promise<FormState>;

function rateDefaults(rate?: RateRow): Record<string, string> {
  if (!rate) return {};
  return {
    label: rate.label ?? "",
    start_date: rate.start_date,
    end_date: rate.end_date,
    price: String(rate.price),
    min_nights: rate.min_nights === null ? "" : String(rate.min_nights),
  };
}

function RateForm({
  rate,
  saveRate,
  onDone,
}: {
  rate?: RateRow;
  saveRate: SaveRate;
  onDone?: () => void;
}) {
  const [state, formAction] = useActionState(async (prev: FormState, form: FormData) => {
    const result = await saveRate(rate?.id ?? null, prev, form);
    if (result.ok && rate) onDone?.();
    return result;
  }, {});
  const defaults = rateDefaults(rate);

  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <TextField name="label" label="Nama tarif" state={state} defaults={defaults} placeholder="mis. Libur Natal" maxLength={80} />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="start_date" label="Malam pertama" type="date" state={state} defaults={defaults} />
        <TextField name="end_date" label="Malam terakhir" type="date" state={state} defaults={defaults} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField name="price" label="Harga per malam (Rp)" inputMode="numeric" state={state} defaults={defaults} />
        <TextField name="min_nights" label="Minimal menginap" inputMode="numeric" state={state} defaults={defaults} placeholder="Opsional" />
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton>{rate ? "Simpan tarif" : "Tambah tarif"}</SubmitButton>
        {onDone ? (
          <Button type="button" variant="outline" className="h-11 text-base" onClick={onDone}>
            Batal
          </Button>
        ) : null}
      </div>
    </form>
  );
}

/** Daftar tarif musiman villa + tambah/ubah/hapus (PRD 9.2, 9.5). */
export function RateManager({
  rates,
  saveRate,
  deleteRate,
}: {
  rates: RateView[];
  saveRate: SaveRate;
  deleteRate: (rateId: string) => Promise<{ error?: string }>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<RateView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <section className="flex flex-col gap-4" aria-labelledby="tarif-musiman">
      <h2 id="tarif-musiman" className="text-lg font-semibold">
        Tarif musiman
      </h2>
      <p className="text-sm text-muted-foreground">
        Harga khusus untuk rentang malam tertentu (libur nasional, musim ramai). Tarif musiman menggantikan
        harga biasa & weekend. Jika dua tarif bertumpuk, yang malam pertamanya paling akhir yang dipakai.
      </p>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {rates.length === 0 ? (
        <p className="text-muted-foreground">Belum ada tarif musiman.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rates.map((rate) => (
            <li key={rate.id} className="rounded-xl border p-3">
              {editing === rate.id ? (
                <RateForm rate={rate} saveRate={saveRate} onDone={() => setEditing(null)} />
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold">{rate.label || "Tarif musiman"}</p>
                    <p className="font-semibold">{formatRupiah(rate.price)}/malam</p>
                  </div>
                  <p className="text-sm">
                    {formatShortDate(rate.start_date, true)} – {formatShortDate(rate.end_date, true)}
                    {rate.min_nights ? ` · minimal ${rate.min_nights} malam` : ""}
                  </p>
                  {rate.overlapsWith.length > 0 ? (
                    <p className="text-sm text-amber-700 dark:text-amber-300">
                      Bertumpuk dengan {rate.overlapsWith.join(", ")}.
                    </p>
                  ) : null}
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" className="h-11" onClick={() => setEditing(rate.id)}>
                      Ubah
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 text-destructive"
                      disabled={pending}
                      onClick={() => setToDelete(rate)}
                    >
                      <Trash2 aria-hidden /> Hapus
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="rounded-xl border-2 border-dashed p-3">
        <h3 className="mb-3 font-semibold">Tambah tarif musiman</h3>
        <RateForm saveRate={saveRate} />
      </div>

      {toDelete ? (
        <ConfirmDialog
          title={`Hapus tarif ${toDelete.label || "musiman"}?`}
          danger
          busy={pending}
          confirmLabel="Hapus"
          onCancel={() => setToDelete(null)}
          onConfirm={() => {
            const target = toDelete;
            setToDelete(null);
            startTransition(async () => {
              const result = await deleteRate(target.id);
              setError(result.error ?? null);
            });
          }}
        >
          <p className="text-sm">Malam di rentang ini kembali memakai harga biasa/weekend.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
