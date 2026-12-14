"use server";

import { revalidatePath } from "next/cache";

import { requireOwner } from "@/lib/auth/session";
import {
  StaffAccountError,
  createStaffAccount,
  resetStaffPassword,
  setStaffActive,
} from "@/lib/auth/staff-accounts";
import { formValues, type FormState } from "@/lib/owner/forms";
import { NO_ADMIN_KEY, parseNewStaffForm, passwordError } from "@/lib/owner/staff-form";
import { createAdminClient } from "@/lib/supabase/admin";

// Akun pegawai (PRD 9.2 /dashboard/pegawai). Butuh service role key (9.4),
// jadi selalu didahului requireOwner() dan hanya berjalan di server.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILED = "Gagal menyimpan, coba lagi.";

function adminOrNull() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

function messageFor(error: unknown): string {
  if (error instanceof StaffAccountError) return error.message;
  console.error("Akun pegawai gagal diubah", error);
  return FAILED;
}

export async function createStaff(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  const parsed = parseNewStaffForm(formValues(form));
  if (!parsed.ok) return { ...parsed, message: "Periksa lagi isian yang ditandai." };

  const admin = adminOrNull();
  if (!admin) return { message: NO_ADMIN_KEY };
  try {
    await createStaffAccount(admin, parsed.value);
  } catch (error) {
    const { password: _omit, ...values } = formValues(form);
    void _omit;
    return { message: messageFor(error), values };
  }
  revalidatePath("/dashboard/pegawai");
  return {
    ok: true,
    message: `Akun ${parsed.value.full_name} dibuat. Beri tahu email dan password-nya secara langsung.`,
  };
}

export async function resetPassword(userId: string, _prev: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  if (!UUID_RE.test(userId)) return { message: FAILED };
  const password = String(form.get("password") ?? "");
  const error = passwordError(password);
  if (error) return { errors: { password: error }, message: "Periksa lagi password baru." };

  const admin = adminOrNull();
  if (!admin) return { message: NO_ADMIN_KEY };
  try {
    await resetStaffPassword(admin, userId, password);
  } catch (err) {
    return { message: messageFor(err) };
  }
  return { ok: true, message: "Password diganti. Beri tahu pegawai password barunya." };
}

export async function setActive(userId: string, active: boolean): Promise<{ error?: string }> {
  await requireOwner();
  if (!UUID_RE.test(userId)) return { error: FAILED };
  const admin = adminOrNull();
  if (!admin) return { error: NO_ADMIN_KEY };
  try {
    await setStaffActive(admin, userId, active);
  } catch (err) {
    return { error: messageFor(err) };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}
