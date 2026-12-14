import { describe, expect, it } from "vitest";

import { decideAccess, isOwnerPath, safeNextPath, type Viewer } from "./access";

const guest: Viewer = { kind: "guest" };
const staff: Viewer = { kind: "member", role: "staff", isActive: true };
const owner: Viewer = { kind: "member", role: "owner", isActive: true };
const inactiveStaff: Viewer = { kind: "member", role: "staff", isActive: false };
const noProfile: Viewer = { kind: "member", role: null, isActive: false };

const ownerPages = [
  "/dashboard/villa",
  "/dashboard/pengaturan",
  "/dashboard/pegawai",
  "/dashboard/riwayat",
  "/dashboard/ringkasan",
];

describe("decideAccess", () => {
  it("halaman publik tidak pernah butuh login", () => {
    for (const path of ["/", "/id", "/en/villa/villa-kenanga", "/faq", "/dashboardku"]) {
      expect(decideAccess(path, "", guest)).toEqual({ type: "allow" });
      expect(decideAccess(path, "", inactiveStaff)).toEqual({ type: "allow" });
    }
  });

  it("tamu yang membuka dashboard diarahkan ke login", () => {
    expect(decideAccess("/dashboard", "", guest)).toEqual({
      type: "redirect",
      to: "/dashboard/login",
    });
    expect(decideAccess("/dashboard/villa", "?id=1", guest)).toEqual({
      type: "redirect",
      to: "/dashboard/login?next=%2Fdashboard%2Fvilla%3Fid%3D1",
    });
  });

  it("tamu boleh membuka halaman login", () => {
    expect(decideAccess("/dashboard/login", "", guest)).toEqual({ type: "allow" });
  });

  it("pegawai bisa membuka layar utama dashboard", () => {
    expect(decideAccess("/dashboard", "", staff)).toEqual({ type: "allow" });
  });

  it.each(ownerPages)("pegawai yang membuka %s diarahkan ke /dashboard", (path) => {
    expect(decideAccess(path, "", staff)).toEqual({ type: "redirect", to: "/dashboard" });
    expect(decideAccess(`${path}/sub`, "", staff)).toEqual({
      type: "redirect",
      to: "/dashboard",
    });
  });

  it.each(ownerPages)("owner bisa membuka %s", (path) => {
    expect(decideAccess(path, "", owner)).toEqual({ type: "allow" });
  });

  it("pengguna yang sudah login tidak perlu melihat halaman login lagi", () => {
    expect(decideAccess("/dashboard/login", "", staff)).toEqual({
      type: "redirect",
      to: "/dashboard",
    });
  });

  it("akun nonaktif dikeluarkan dan diberi pesan", () => {
    for (const viewer of [inactiveStaff, noProfile]) {
      expect(decideAccess("/dashboard", "", viewer)).toEqual({
        type: "redirect",
        to: "/dashboard/login?error=nonaktif",
        signOut: true,
      });
      expect(decideAccess("/dashboard/pengaturan", "", viewer)).toMatchObject({
        signOut: true,
      });
      expect(decideAccess("/dashboard/login", "", viewer)).toEqual({ type: "allow" });
    }
  });

  it("owner nonaktif juga ditolak", () => {
    const inactiveOwner: Viewer = { kind: "member", role: "owner", isActive: false };
    expect(decideAccess("/dashboard/villa", "", inactiveOwner)).toMatchObject({
      type: "redirect",
      signOut: true,
    });
  });
});

describe("isOwnerPath", () => {
  it("tidak salah mengenali awalan yang mirip", () => {
    expect(isOwnerPath("/dashboard/villa")).toBe(true);
    expect(isOwnerPath("/dashboard/villa/baru")).toBe(true);
    expect(isOwnerPath("/dashboard/villas")).toBe(false);
    expect(isOwnerPath("/dashboard")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("menerima tujuan di dalam dashboard", () => {
    expect(safeNextPath("/dashboard/villa?x=1")).toBe("/dashboard/villa?x=1");
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
  });

  it("menolak tujuan di luar dashboard atau ke situs lain", () => {
    for (const next of [
      null,
      undefined,
      "",
      "https://contoh.jahat",
      "//contoh.jahat/dashboard",
      "/\\contoh.jahat",
      "/id",
      "/dashboardx",
      "/dashboard/login",
      "dashboard",
    ]) {
      expect(safeNextPath(next)).toBe("/dashboard");
    }
  });
});
