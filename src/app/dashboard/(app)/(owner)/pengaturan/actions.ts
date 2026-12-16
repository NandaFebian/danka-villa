"use server";

import { revalidatePath, updateTag } from "next/cache";

import { requireOwner } from "@/lib/auth/session";
import { formValues, type FormState } from "@/lib/owner/forms";
import { parseSettingsForm } from "@/lib/owner/settings-form";
import { SETTINGS_TAG } from "@/lib/public-data";
import { createClient } from "@/lib/supabase/server";

// Simpan pengaturan website (PRD 9.2 /dashboard/pengaturan). Satu baris, id = 1.
export async function saveSettings(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  const values = formValues(form);
  const parsed = parseSettingsForm(values);
  if (!parsed.ok) return { ...parsed, message: "Periksa lagi isian yang ditandai." };

  const supabase = await createClient();
  const { error } = await supabase.from("settings").upsert({ id: 1, ...parsed.value }, { onConflict: "id" });
  if (error) return { message: "Gagal menyimpan, coba lagi.", values };

  // Banner "pengaturan belum diisi" di dashboard & tombol WA di website ikut berubah.
  updateTag(SETTINGS_TAG);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: "Pengaturan tersimpan. Pesan WhatsApp di website memakai template ini mulai sekarang.",
    values: { ...values, ...parsed.value },
  };
}
