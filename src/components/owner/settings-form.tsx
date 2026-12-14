"use client";

import { useActionState, useState } from "react";

import type { Lang } from "@/lib/i18n/config";
import type { FormState } from "@/lib/owner/forms";
import { placeholderWarning, previewMessage } from "@/lib/owner/settings-form";
import { TEMPLATE_PLACEHOLDERS } from "@/lib/whatsapp";
import { FormMessage, SubmitButton, TextAreaField, TextField } from "./form-parts";

const TEMPLATE_FIELDS: { name: "template_id" | "template_en"; lang: Lang; label: string }[] = [
  { name: "template_id", lang: "id", label: "Template pesan (Indonesia)" },
  { name: "template_en", lang: "en", label: "Template pesan (Inggris)" },
];

/** Form pengaturan dengan pratinjau pesan WhatsApp langsung (PRD 9.2). */
export function SettingsForm({
  action,
  defaults,
  siteUrl,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  defaults: Record<string, string>;
  siteUrl: string;
}) {
  const [state, formAction] = useActionState(action, {});
  // Disalin untuk pratinjau; input tetap tidak terkendali agar reset form aman.
  const [draft, setDraft] = useState<Record<string, string>>(defaults);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-6"
      noValidate
      onChange={(event) => {
        const target = event.target as unknown as HTMLInputElement | HTMLTextAreaElement;
        if (target.name) setDraft((d) => ({ ...d, [target.name]: target.value }));
      }}
    >
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">Website & WhatsApp</legend>
        <TextField name="site_name" label="Nama website" state={state} defaults={defaults} maxLength={80} />
        <TextField
          name="whatsapp_number"
          label="Nomor WhatsApp tujuan booking"
          state={state}
          defaults={defaults}
          inputMode="tel"
          autoComplete="off"
          hint="Contoh: 0812 3456 7890. Disimpan dalam format 62…"
        />
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-lg font-semibold">Template pesan booking</legend>
        <div className="rounded-lg bg-muted/60 p-3 text-sm">
          <p className="mb-2">Kata dalam kurung kurawal diganti otomatis:</p>
          <ul className="flex flex-wrap gap-1.5">
            {TEMPLATE_PLACEHOLDERS.map((p) => (
              <li key={p}>
                <code className="rounded bg-background px-1.5 py-0.5">{`{${p}}`}</code>
              </li>
            ))}
          </ul>
        </div>

        {TEMPLATE_FIELDS.map((field) => {
          const template = draft[field.name] ?? "";
          const warning = placeholderWarning(template);
          return (
            <div key={field.name} className="flex flex-col gap-3">
              <TextAreaField
                name={field.name}
                label={field.label}
                state={state}
                defaults={defaults}
                rows={8}
                maxLength={2000}
              />
              {warning ? (
                <p className="text-sm text-amber-700 dark:text-amber-300" role="status">
                  {warning}
                </p>
              ) : null}
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">
                  Pratinjau ({field.lang === "id" ? "Indonesia" : "Inggris"})
                </p>
                <p
                  className="whitespace-pre-wrap break-words rounded-xl rounded-tl-none bg-emerald-50 p-3 text-sm text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50"
                  aria-live="polite"
                >
                  {template.trim()
                    ? previewMessage(template, field.lang, draft.site_name ?? "", siteUrl)
                    : "Template masih kosong."}
                </p>
              </div>
            </div>
          );
        })}
        <p className="text-sm text-muted-foreground">
          Contoh memakai Villa Contoh, 19–21 Desember 2026, 4 tamu.
        </p>
      </fieldset>

      <FormMessage state={state} />
      <SubmitButton className="h-12 sm:self-start sm:px-8">Simpan pengaturan</SubmitButton>
    </form>
  );
}
