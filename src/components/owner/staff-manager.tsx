"use client";

import { useActionState, useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/owner/forms";
import { MIN_PASSWORD } from "@/lib/owner/staff-form";
import { FormMessage, SubmitButton, TextField } from "./form-parts";

export type StaffCard = {
  id: string;
  fullName: string;
  email: string | null;
  role: "owner" | "staff";
  isActive: boolean;
};

type Actions = {
  createStaff: (prev: FormState, form: FormData) => Promise<FormState>;
  resetPassword: (userId: string, prev: FormState, form: FormData) => Promise<FormState>;
  setActive: (userId: string, active: boolean) => Promise<{ error?: string }>;
};

const PASSWORD_HINT = `Minimal ${MIN_PASSWORD} karakter. Berikan ke pegawai secara langsung, bukan lewat grup.`;

function AddStaffForm({ createStaff }: { createStaff: Actions["createStaff"] }) {
  const [state, formAction] = useActionState(createStaff, {});
  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <TextField name="full_name" label="Nama pegawai" state={state} autoComplete="off" maxLength={80} />
      <TextField
        name="email"
        label="Email untuk login"
        type="email"
        state={state}
        autoComplete="off"
        autoCapitalize="none"
      />
      <TextField
        name="password"
        label="Password"
        type="text"
        state={{ errors: state.errors }}
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        hint={PASSWORD_HINT}
      />
      <FormMessage state={state} />
      <SubmitButton className="sm:self-start">Tambah pegawai</SubmitButton>
    </form>
  );
}

function ResetPasswordForm({
  account,
  resetPassword,
  onClose,
}: {
  account: StaffCard;
  resetPassword: Actions["resetPassword"];
  onClose: () => void;
}) {
  const [state, formAction] = useActionState(resetPassword.bind(null, account.id), {});
  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-lg bg-muted/50 p-3" noValidate>
      <TextField
        name="password"
        label={`Password baru untuk ${account.fullName}`}
        type="text"
        state={{ errors: state.errors }}
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        hint={PASSWORD_HINT}
      />
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton>Ganti password</SubmitButton>
        <Button type="button" variant="outline" className="h-11 text-base" onClick={onClose}>
          {state.ok ? "Tutup" : "Batal"}
        </Button>
      </div>
    </form>
  );
}

/** Daftar akun + tambah pegawai, ganti password, nonaktifkan (PRD 9.2). */
export function StaffManager({ accounts, actions }: { accounts: StaffCard[]; actions: Actions }) {
  const [resetting, setResetting] = useState<string | null>(null);
  const [toggle, setToggle] = useState<StaffCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {accounts.map((account) => (
          <li key={account.id} className="flex flex-col gap-3 rounded-xl border p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold">{account.fullName}</p>
                <p className="break-all text-sm text-muted-foreground">{account.email ?? "Email tidak terbaca"}</p>
              </div>
              <span
                className={
                  account.role === "owner"
                    ? "rounded-full bg-sky-100 px-2.5 py-0.5 text-sm text-sky-900"
                    : account.isActive
                      ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-sm text-emerald-900"
                      : "rounded-full bg-zinc-200 px-2.5 py-0.5 text-sm text-zinc-800"
                }
              >
                {account.role === "owner" ? "Owner" : account.isActive ? "Aktif" : "Nonaktif"}
              </span>
            </div>

            {account.role === "staff" ? (
              resetting === account.id ? (
                <ResetPasswordForm
                  account={account}
                  resetPassword={actions.resetPassword}
                  onClose={() => setResetting(null)}
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => setResetting(account.id)}
                  >
                    Ganti password
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className={account.isActive ? "h-11 text-destructive" : "h-11"}
                    disabled={pending}
                    onClick={() => setToggle(account)}
                  >
                    {account.isActive ? "Nonaktifkan" : "Aktifkan lagi"}
                  </Button>
                </div>
              )
            ) : null}
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-3 rounded-xl border-2 border-dashed p-3" aria-labelledby="tambah-pegawai">
        <h2 id="tambah-pegawai" className="text-lg font-semibold">
          Tambah pegawai
        </h2>
        <AddStaffForm createStaff={actions.createStaff} />
      </section>

      {toggle ? (
        <ConfirmDialog
          title={toggle.isActive ? `Nonaktifkan ${toggle.fullName}?` : `Aktifkan lagi ${toggle.fullName}?`}
          danger={toggle.isActive}
          busy={pending}
          confirmLabel={toggle.isActive ? "Nonaktifkan" : "Aktifkan"}
          onCancel={() => setToggle(null)}
          onConfirm={() => {
            const target = toggle;
            setToggle(null);
            startTransition(async () => {
              const result = await actions.setActive(target.id, !target.isActive);
              setError(result.error ?? null);
            });
          }}
        >
          <p className="text-sm">
            {toggle.isActive
              ? "Pegawai langsung keluar dari dashboard dan tidak bisa login lagi. Riwayat perubahannya tetap tersimpan."
              : "Pegawai bisa login lagi dengan password terakhirnya."}
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
