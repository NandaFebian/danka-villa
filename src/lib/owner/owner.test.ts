import { describe, expect, it } from "vitest";

import { formValues, parseInteger, parseRupiah } from "./forms";
import { dateRuns, formatDateRuns, groupHistory, type LogRow } from "./history";
import { fitWithin, nextQuality, photoStoragePath } from "./photos";
import { overlappingRates, parseRateForm, type RateRow } from "./rate-form";
import {
  DEFAULT_TEMPLATES,
  normalizeWhatsappNumber,
  parseSettingsForm,
  placeholderWarning,
  previewMessage,
} from "./settings-form";
import { parseNewStaffForm, passwordError } from "./staff-form";
import { toMonthSummary, type SummaryRow } from "./summary";
import { formatDateTime, monthBoundsIso, parseMonthParam, zonedMidnightIso } from "./time";
import { safeHttpUrlOrNull } from "./urls";
import { parseAmenities, parseVillaForm, slugify, villaToValues } from "./villa-form";

describe("angka di form", () => {
  it("rupiah boleh pakai Rp, titik, spasi", () => {
    expect(parseRupiah("Rp 1.500.000")).toBe(1_500_000);
    expect(parseRupiah("1500000")).toBe(1_500_000);
    expect(parseRupiah("")).toBeNull();
    expect(parseRupiah("1,5 juta")).toBeNaN();
    expect(parseRupiah("-100")).toBeNaN();
  });

  it("bilangan bulat", () => {
    expect(parseInteger("4")).toBe(4);
    expect(parseInteger(" ")).toBeNull();
    expect(parseInteger("2.5")).toBeNaN();
  });

  it("formValues mengabaikan field internal React ($ACTION_…)", () => {
    const form = new FormData();
    form.set("name", "Villa A");
    form.set("$ACTION_ID_abc", "x");
    expect(formValues(form)).toEqual({ name: "Villa A" });
  });
});

describe("form villa", () => {
  const valid = {
    name: "Villa Kenanga Indah",
    slug: "",
    capacity: "6",
    bedrooms: "3",
    bathrooms: "2",
    base_price: "Rp 1.500.000",
    weekend_price: "",
    min_nights: "2",
    amenities: "Kolam renang\nWiFi, Dapur\nwifi",
    maps_url: "https://maps.app.goo.gl/abc",
    is_active: "on",
  };

  it("slug dibuat dari nama, tanpa aksen", () => {
    expect(slugify("Villa Kenanga Indah!")).toBe("villa-kenanga-indah");
    expect(slugify("  Café   Ubud ")).toBe("cafe-ubud");
  });

  it("fasilitas per baris/koma, tanpa duplikat", () => {
    expect(parseAmenities("Kolam renang\nWiFi, Dapur\nwifi\n\n")).toEqual(["Kolam renang", "WiFi", "Dapur"]);
  });

  it("isian lengkap → data villa siap disimpan", () => {
    const result = parseVillaForm(valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      slug: "villa-kenanga-indah",
      capacity: 6,
      base_price: 1_500_000,
      weekend_price: null,
      min_nights: 2,
      amenities: ["Kolam renang", "WiFi", "Dapur"],
      amenities_en: null,
      is_active: true,
      sort_order: 0,
      description_id: null,
    });
  });

  it("fasilitas Inggris dibaca terpisah dengan batas yang sama", () => {
    const result = parseVillaForm({ ...valid, amenities_en: "Private pool\nWiFi, Kitchen" });
    expect(result.ok && result.value.amenities_en).toEqual(["Private pool", "WiFi", "Kitchen"]);

    const tooLong = parseVillaForm({ ...valid, amenities_en: "x".repeat(81) });
    expect(tooLong.ok).toBe(false);
    if (tooLong.ok) return;
    expect(Object.keys(tooLong.errors)).toEqual(["amenities_en"]);
  });

  it("tanpa centang → tidak tampil di website", () => {
    const { is_active: _omit, ...rest } = valid;
    void _omit;
    const result = parseVillaForm(rest);
    expect(result.ok && result.value.is_active).toBe(false);
  });

  it("menandai isian yang salah dalam Bahasa Indonesia", () => {
    const result = parseVillaForm({
      ...valid,
      name: "",
      slug: "Villa A",
      capacity: "0",
      base_price: "",
      min_nights: "abc",
      maps_url: "javascript:alert(1)",
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(
      ["base_price", "capacity", "maps_url", "min_nights", "name", "slug"].sort(),
    );
    expect(result.errors.capacity).toMatch(/minimal 1/);
    // Isian dikembalikan agar form tidak kosong.
    expect(result.values.slug).toBe("Villa A");
  });

  it("villaToValues → parseVillaForm menghasilkan data yang sama", () => {
    const first = parseVillaForm(valid);
    if (!first.ok) throw new Error("tidak valid");
    const again = parseVillaForm(villaToValues(first.value));
    expect(again).toEqual(first);
  });

  it("hanya link http(s) tanpa kredensial", () => {
    expect(safeHttpUrlOrNull("https://maps.google.com/?q=1")).toBe("https://maps.google.com/?q=1");
    expect(safeHttpUrlOrNull("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrlOrNull("https://user:pw@evil.test")).toBeNull();
    expect(safeHttpUrlOrNull("bukan link")).toBeNull();
  });
});

describe("tarif musiman", () => {
  it("rentang & harga valid", () => {
    expect(
      parseRateForm({ label: "Natal", start_date: "2026-12-24", end_date: "2027-01-01", price: "2.500.000", min_nights: "2" }),
    ).toEqual({
      ok: true,
      value: { label: "Natal", start_date: "2026-12-24", end_date: "2027-01-01", price: 2_500_000, min_nights: 2 },
    });
  });

  it("malam terakhir sebelum malam pertama ditolak", () => {
    const result = parseRateForm({ start_date: "2026-12-24", end_date: "2026-12-20", price: "1" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.end_date).toMatch(/sebelum/);
  });

  it("menandai tarif yang bertumpuk", () => {
    const rates: RateRow[] = [
      { id: "a", label: "Natal", start_date: "2026-12-24", end_date: "2026-12-31", price: 1, min_nights: null },
      { id: "b", label: "Tahun baru", start_date: "2026-12-30", end_date: "2027-01-02", price: 1, min_nights: null },
      { id: "c", label: "Lebaran", start_date: "2027-03-20", end_date: "2027-03-25", price: 1, min_nights: null },
    ];
    expect(overlappingRates(rates[0], rates).map((r) => r.id)).toEqual(["b"]);
    expect(overlappingRates(rates[2], rates)).toEqual([]);
  });
});

describe("pengaturan WhatsApp", () => {
  it("nomor dirapikan ke format 62…", () => {
    expect(normalizeWhatsappNumber("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsappNumber("812 3456 7890")).toBe("6281234567890");
  });

  it("isian valid", () => {
    const result = parseSettingsForm({
      site_name: " Danka Villa ",
      whatsapp_number: "0812 3456 7890",
      template_id: "Halo\r\n{nama_villa}\n",
      template_en: "Hi {nama_villa}",
    });
    expect(result).toEqual({
      ok: true,
      value: { site_name: "Danka Villa", whatsapp_number: "6281234567890", template_id: "Halo\n{nama_villa}", template_en: "Hi {nama_villa}" },
    });
  });

  it("nomor & template kosong ditolak", () => {
    const result = parseSettingsForm({ site_name: "A", whatsapp_number: "123", template_id: "", template_en: " " });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["template_en", "template_id", "whatsapp_number"]);
  });

  it("pratinjau mengisi semua placeholder template awal", () => {
    const id = previewMessage(DEFAULT_TEMPLATES.template_id, "id", "Danka Villa", "https://danka.test/");
    expect(id).toContain("Halo Danka Villa");
    expect(id).toContain("Villa: Villa Contoh");
    expect(id).toContain("(2 malam)");
    expect(id).toContain("https://danka.test/id/villa/villa-contoh");
    expect(id).not.toMatch(/\{[a-z_]+\}/);
    const en = previewMessage(DEFAULT_TEMPLATES.template_en, "en", "Danka Villa", "https://danka.test");
    expect(en).toContain("https://danka.test/en/villa/villa-contoh");
    expect(en).not.toMatch(/\{[a-z_]+\}/);
  });

  it("memperingatkan placeholder salah ketik", () => {
    expect(placeholderWarning("Halo {nama_vila}")).toMatch(/\{nama_vila\}/);
    expect(placeholderWarning(DEFAULT_TEMPLATES.template_id)).toBeNull();
  });
});

describe("akun pegawai", () => {
  it("password minimal 8 karakter", () => {
    expect(passwordError("1234567")).toMatch(/minimal 8/);
    expect(passwordError("12345678")).toBeNull();
  });

  it("password tidak pernah dikembalikan ke form", () => {
    const result = parseNewStaffForm({ full_name: "", email: "Budi@Contoh.ID", password: "rahasia" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.values).not.toHaveProperty("password");
    expect(Object.keys(result.errors).sort()).toEqual(["full_name", "password"]);
  });

  it("email dirapikan ke huruf kecil", () => {
    const result = parseNewStaffForm({ full_name: "Budi", email: " Budi@Contoh.ID ", password: "rahasia123" });
    expect(result).toEqual({ ok: true, value: { full_name: "Budi", email: "budi@contoh.id", password: "rahasia123" } });
  });
});

describe("riwayat", () => {
  const base: Omit<LogRow, "id" | "date"> = {
    villa_id: "v1",
    villa_name: "Villa Kenanga",
    old_status: "available",
    new_status: "booked",
    action: "set",
    changed_by_name: "Budi",
    changed_at: "2026-12-14T07:07:00Z",
  };

  it("satu kali simpan beberapa tanggal = satu baris", () => {
    const entries = groupHistory([
      { ...base, id: 1, date: "2026-12-22" },
      { ...base, id: 2, date: "2026-12-20" },
      { ...base, id: 3, date: "2026-12-21" },
      { ...base, id: 4, date: "2026-12-25", action: "undo", old_status: "booked", new_status: "available" },
      { ...base, id: 5, date: "2026-12-20", changed_at: "2026-12-13T01:00:00Z" },
    ]);
    expect(entries).toHaveLength(3);
    expect(entries[0].dates).toEqual(["2026-12-20", "2026-12-21", "2026-12-22"]);
    expect(entries[1].action).toBe("undo");
  });

  it("tanggal berurutan diringkas", () => {
    expect(dateRuns(["2026-12-25", "2026-12-20", "2026-12-21", "2026-12-22"])).toEqual([
      ["2026-12-20", "2026-12-22"],
      ["2026-12-25", "2026-12-25"],
    ]);
    expect(formatDateRuns(["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-25"], 2026)).toBe("20–22 Des, 25 Des");
  });
});

describe("waktu di zona villa", () => {
  it("batas bulan Desember 2026 WITA (UTC+8)", () => {
    expect(monthBoundsIso({ year: 2026, month: 12 }, "Asia/Makassar")).toEqual({
      from: "2026-11-30T16:00:00.000Z",
      to: "2026-12-31T16:00:00.000Z",
    });
    expect(zonedMidnightIso("2026-12-01", "Asia/Jakarta")).toBe("2026-11-30T17:00:00.000Z");
  });

  it("waktu ditulis dalam WITA", () => {
    expect(formatDateTime("2026-12-14T07:07:00Z", "Asia/Makassar")).toBe("14 Des 2026, 15.07");
  });

  it("parameter bulan", () => {
    const fallback = { year: 2026, month: 12 };
    expect(parseMonthParam("2027-01", fallback)).toEqual({ year: 2027, month: 1 });
    expect(parseMonthParam("2027-13", fallback)).toBe(fallback);
    expect(parseMonthParam(["2027-01"], fallback)).toBe(fallback);
    expect(parseMonthParam(undefined, fallback)).toBe(fallback);
  });
});

describe("ringkasan bulanan", () => {
  const row = (over: Partial<SummaryRow>): SummaryRow => ({
    villa_id: "v1",
    villa_name: "Villa A",
    is_active: true,
    booked_nights: 0,
    nights_direct: 0,
    nights_ota: 0,
    nights_other: 0,
    nights_no_source: 0,
    wa_clicks: 0,
    wa_clicks_with_dates: 0,
    ...over,
  });

  it("total = jumlah per villa + klik tombol umum", () => {
    const summary = toMonthSummary([
      row({ booked_nights: 4, nights_direct: 2, nights_ota: 1, nights_no_source: 1, wa_clicks: 3, wa_clicks_with_dates: 2 }),
      row({ villa_id: "v2", villa_name: "Villa B", is_active: false, booked_nights: 1, nights_other: 1 }),
      row({ villa_id: null, villa_name: null, is_active: null, wa_clicks: 2 }),
    ]);
    expect(summary.villas.map((v) => v.villaName)).toEqual(["Villa A", "Villa B"]);
    expect(summary.generalClicks).toBe(2);
    expect(summary.totals).toEqual({
      bookedNights: 5,
      bySource: { direct: 2, ota: 1, other: 1, none: 1 },
      waClicks: 5,
    });
  });
});

describe("foto", () => {
  it("dikecilkan ke sisi terpanjang 1920px, rasio tetap, tidak diperbesar", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1920, height: 1440 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1440, height: 1920 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("kualitas turun bertahap lalu menyerah", () => {
    expect(nextQuality(0.82)).toBe(0.7);
    expect(nextQuality(0.46)).toBeNull();
  });

  it("path di bucket per villa", () => {
    expect(photoStoragePath("v1", "p1", "image/webp")).toBe("v1/p1.webp");
    expect(photoStoragePath("v1", "p1", "image/jpeg")).toBe("v1/p1.jpg");
  });
});
