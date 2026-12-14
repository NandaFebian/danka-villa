import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import type { Database } from "@/types/database";
import { DEACTIVATED_BAN_DURATION, setStaffActive } from "./staff-accounts";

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
