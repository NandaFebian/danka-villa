"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { requireOwner } from "@/lib/auth/session";
import { formValues, type FormState } from "@/lib/owner/forms";
import { MAX_ALT, MAX_PHOTOS_PER_VILLA } from "@/lib/owner/photos";
import { parseRateForm } from "@/lib/owner/rate-form";
import { parseVillaForm } from "@/lib/owner/villa-form";
import { VILLAS_TAG } from "@/lib/public-data";
import { createClient } from "@/lib/supabase/server";
import { VILLA_PHOTO_BUCKET } from "@/lib/villa-photos";

// Server Action menu owner: villa, foto, tarif musiman (PRD 9.2 /dashboard/villa).
// Semua memakai sesi owner (RLS 9.4); database tetap menolak selain owner.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILED = "Gagal menyimpan, coba lagi.";

function refreshOwnerPages() {
  updateTag(VILLAS_TAG);
  revalidatePath("/dashboard", "layout");
}

function villaSaveError(error: { code?: string }, values: Record<string, string>): FormState {
  if (error.code === "23505") {
    return {
      errors: { slug: "Alamat halaman ini sudah dipakai villa lain." },
      values,
      message: "Periksa lagi isian yang ditandai.",
    };
  }
  return { message: FAILED, values };
}

export async function createVilla(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = parseVillaForm(formValues(form));
  if (!parsed.ok) return { ...parsed, message: "Periksa lagi isian yang ditandai." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("villas").insert(parsed.value).select("id").single();
  if (error || !data) return villaSaveError(error ?? {}, formValues(form));

  refreshOwnerPages();
  redirect(`/dashboard/villa/${data.id}?baru=1`);
}

export async function updateVilla(villaId: string, _prev: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  if (!UUID_RE.test(villaId)) return { message: FAILED };
  const values = formValues(form);
  const parsed = parseVillaForm(values);
  if (!parsed.ok) return { ...parsed, message: "Periksa lagi isian yang ditandai." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("villas")
    .update(parsed.value)
    .eq("id", villaId)
    .select("id");
  if (error) return villaSaveError(error, values);
  if (!data || data.length === 0) return { message: "Villa tidak ditemukan.", values };

  refreshOwnerPages();
  return {
    ok: true,
    message: parsed.value.is_active ? "Tersimpan. Villa tampil di website." : "Tersimpan. Villa belum tampil di website.",
    values,
  };
}

// ---------------------------------------------------------------------------
// Tarif musiman
// ---------------------------------------------------------------------------

export async function saveRate(
  villaId: string,
  rateId: string | null,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  await requireOwner();
  if (!UUID_RE.test(villaId) || (rateId !== null && !UUID_RE.test(rateId))) return { message: FAILED };
  const values = formValues(form);
  const parsed = parseRateForm(values);
  if (!parsed.ok) return { ...parsed, message: "Periksa lagi isian yang ditandai." };

  const supabase = await createClient();
  const { error } = rateId
    ? await supabase.from("seasonal_rates").update(parsed.value).eq("id", rateId).eq("villa_id", villaId)
    : await supabase.from("seasonal_rates").insert({ ...parsed.value, villa_id: villaId });
  if (error) return { message: FAILED, values };

  refreshOwnerPages();
  // Form tambah dikosongkan lagi setelah berhasil.
  return rateId ? { ok: true, message: "Tarif tersimpan.", values } : { ok: true, message: "Tarif ditambahkan." };
}

export async function deleteRate(villaId: string, rateId: string): Promise<{ error?: string }> {
  await requireOwner();
  if (!UUID_RE.test(villaId) || !UUID_RE.test(rateId)) return { error: FAILED };
  const supabase = await createClient();
  const { error } = await supabase.from("seasonal_rates").delete().eq("id", rateId).eq("villa_id", villaId);
  if (error) return { error: "Gagal menghapus, coba lagi." };
  refreshOwnerPages();
  return {};
}

// ---------------------------------------------------------------------------
// Foto. File diunggah langsung dari browser ke Storage (sudah dikompres);
// Server Action hanya mencatat, mengurutkan, dan menghapus.
// ---------------------------------------------------------------------------

export async function registerPhoto(villaId: string, storagePath: string): Promise<{ error?: string }> {
  await requireOwner();
  if (!UUID_RE.test(villaId)) return { error: FAILED };
  // Hanya path yang dibuat PhotoManager: {villa_id}/{uuid}.webp|jpg
  const expected = new RegExp(`^${villaId}/[0-9a-f-]{36}\\.(webp|jpg)$`, "i");
  if (!expected.test(storagePath)) return { error: FAILED };

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("villa_photos")
    .select("sort_order")
    .eq("villa_id", villaId)
    .order("sort_order", { ascending: false });
  if (readError) return { error: FAILED };
  if ((existing?.length ?? 0) >= MAX_PHOTOS_PER_VILLA) {
    return { error: `Maksimal ${MAX_PHOTOS_PER_VILLA} foto per villa.` };
  }

  const nextOrder = existing && existing.length > 0 ? existing[0].sort_order + 1 : 0;
  const { error } = await supabase
    .from("villa_photos")
    .insert({ villa_id: villaId, storage_path: storagePath, sort_order: nextOrder });
  if (error) return { error: FAILED };

  refreshOwnerPages();
  return {};
}

export async function updatePhotoAlt(photoId: string, alt: string): Promise<{ error?: string }> {
  await requireOwner();
  if (!UUID_RE.test(photoId)) return { error: FAILED };
  const value = alt.trim().slice(0, MAX_ALT);
  const supabase = await createClient();
  const { error } = await supabase
    .from("villa_photos")
    .update({ alt: value === "" ? null : value })
    .eq("id", photoId);
  if (error) return { error: FAILED };
  refreshOwnerPages();
  return {};
}

export async function movePhoto(photoId: string, direction: "up" | "down"): Promise<{ error?: string }> {
  await requireOwner();
  if (!UUID_RE.test(photoId)) return { error: FAILED };
  const supabase = await createClient();

  const { data: photo } = await supabase.from("villa_photos").select("villa_id").eq("id", photoId).maybeSingle();
  if (!photo) return { error: "Foto tidak ditemukan." };
  const { data: photos, error } = await supabase
    .from("villa_photos")
    .select("id, sort_order")
    .eq("villa_id", photo.villa_id)
    .order("sort_order")
    .order("id");
  if (error || !photos) return { error: FAILED };

  const order = photos.map((p) => p.id);
  const from = order.indexOf(photoId);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= order.length) return {};
  [order[from], order[to]] = [order[to], order[from]];

  // Tulis ulang urutan 0..n untuk foto yang posisinya berubah.
  const changes = order
    .map((id, index) => ({ id, index }))
    .filter(({ id, index }) => photos.find((p) => p.id === id)?.sort_order !== index);
  for (const { id, index } of changes) {
    const { error: updateError } = await supabase.from("villa_photos").update({ sort_order: index }).eq("id", id);
    if (updateError) return { error: FAILED };
  }

  refreshOwnerPages();
  return {};
}

export async function deletePhoto(photoId: string): Promise<{ error?: string }> {
  await requireOwner();
  if (!UUID_RE.test(photoId)) return { error: FAILED };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("villa_photos")
    .delete()
    .eq("id", photoId)
    .select("storage_path");
  if (error) return { error: "Gagal menghapus, coba lagi." };

  // File di Storage dihapus setelah barisnya; jika gagal, hanya tersisa file
  // yatim yang tidak tampil di mana pun.
  const paths = (data ?? []).map((p) => p.storage_path);
  if (paths.length > 0) await supabase.storage.from(VILLA_PHOTO_BUCKET).remove(paths);

  refreshOwnerPages();
  return {};
}
