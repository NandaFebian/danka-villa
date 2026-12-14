import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import type { Database } from "@/types/database";
import {
  DEACTIVATED_BAN_DURATION,
  StaffAccountError,
  createStaffAccount,
  resetStaffPassword,
  setStaffActive,
} from "./staff-accounts";

type Call = string;

function fakeAdmin(role: "owner" | "staff" | null, fail?: "update" | "ban") {
  const calls: Call[] = [];
  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: role ? { role } : null, error: null }),
        }),
      }),
      update: (values: { is_active: boolean }) => ({
        eq: async () => {
          calls.push(`profile:${values.is_active}`);
          return { error: fail === "update" ? new Error("update gagal") : null };
        },
      }),
    }),
    auth: {
      admin: {
        updateUserById: async (_id: string, attrs: { ban_duration: string }) => {
          calls.push(`ban:${attrs.ban_duration}`);
          return { error: fail === "ban" ? new Error("ban gagal") : null };
        },
      },
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, calls };
}

describe("setStaffActive", () => {
  it("menonaktifkan: is_active=false dulu, lalu ban", async () => {
    const { client, calls } = fakeAdmin("staff");
    await setStaffActive(client, "u1", false);
    expect(calls).toEqual(["profile:false", `ban:${DEACTIVATED_BAN_DURATION}`]);
  });

  it("mengaktifkan lagi: cabut ban dulu, lalu is_active=true", async () => {
    const { client, calls } = fakeAdmin("staff");
    await setStaffActive(client, "u1", true);
    expect(calls).toEqual(["ban:none", "profile:true"]);
  });

  it("menolak menonaktifkan owner", async () => {
    const { client, calls } = fakeAdmin("owner");
    await expect(setStaffActive(client, "u1", false)).rejects.toThrow(/owner/);
    expect(calls).toEqual([]);
  });

  it("menolak akun yang tidak ada", async () => {
    const { client } = fakeAdmin(null);
    await expect(setStaffActive(client, "u1", false)).rejects.toThrow(/tidak ditemukan/);
  });

  it("jika ban gagal saat menonaktifkan, akun tetap sudah nonaktif", async () => {
    const { client, calls } = fakeAdmin("staff", "ban");
    await expect(setStaffActive(client, "u1", false)).rejects.toThrow();
    expect(calls[0]).toBe("profile:false");
  });

  it("jika cabut ban gagal saat mengaktifkan, profil tetap nonaktif", async () => {
    const { client, calls } = fakeAdmin("staff", "ban");
    await expect(setStaffActive(client, "u1", true)).rejects.toThrow();
    expect(calls).toEqual(["ban:none"]);
  });
});

describe("createStaffAccount", () => {
  function fakeCreate(opts: { createError?: { code?: string; status?: number }; profileError?: boolean } = {}) {
    const calls: string[] = [];
    const client = {
      from: () => ({
        insert: async (row: { role: string; full_name: string }) => {
          calls.push(`profile:${row.role}:${row.full_name}`);
          return { error: opts.profileError ? new Error("insert gagal") : null };
        },
      }),
      auth: {
        admin: {
          createUser: async (attrs: { email: string; email_confirm: boolean }) => {
            calls.push(`user:${attrs.email}:${attrs.email_confirm}`);
            return opts.createError
              ? { data: { user: null }, error: opts.createError }
              : { data: { user: { id: "new-id" } }, error: null };
          },
          deleteUser: async (id: string) => {
            calls.push(`delete:${id}`);
            return { error: null };
          },
        },
      },
    };
    return { client: client as unknown as SupabaseClient<Database>, calls };
  }

  const input = { full_name: "Budi", email: "budi@contoh.id", password: "rahasia123" };

  it("membuat user Auth (email terkonfirmasi) lalu profil pegawai", async () => {
    const { client, calls } = fakeCreate();
    await expect(createStaffAccount(client, input)).resolves.toBe("new-id");
    expect(calls).toEqual(["user:budi@contoh.id:true", "profile:staff:Budi"]);
  });

  it("email yang sudah dipakai → pesan yang bisa ditampilkan", async () => {
    const { client } = fakeCreate({ createError: { code: "email_exists", status: 422 } });
    await expect(createStaffAccount(client, input)).rejects.toThrow(StaffAccountError);
  });

  it("profil gagal → user Auth dihapus lagi", async () => {
    const { client, calls } = fakeCreate({ profileError: true });
    await expect(createStaffAccount(client, input)).rejects.toThrow();
    expect(calls.at(-1)).toBe("delete:new-id");
  });
});

describe("resetStaffPassword", () => {
  it("mengganti password pegawai, menolak owner", async () => {
    const updates: unknown[] = [];
    const make = (role: "owner" | "staff") =>
      ({
        from: () => ({
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role }, error: null }) }) }),
        }),
        auth: {
          admin: {
            updateUserById: async (_id: string, attrs: unknown) => {
              updates.push(attrs);
              return { error: null };
            },
          },
        },
      }) as unknown as SupabaseClient<Database>;

    await resetStaffPassword(make("staff"), "u1", "baru12345");
    expect(updates).toEqual([{ password: "baru12345" }]);
    await expect(resetStaffPassword(make("owner"), "u1", "baru12345")).rejects.toThrow(StaffAccountError);
    expect(updates).toHaveLength(1);
  });
});
