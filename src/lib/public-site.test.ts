// Logika halaman publik M4 (PRD 9.5, 9.7): harga, validasi booking, pilihan
// tanggal, link WhatsApp, format, dan payload Realtime.

import { describe, expect, it } from "vitest";

import {
  addMonthsToDate,
  lastCheckOutFor,
  parseStayQuery,
  publicBounds,
  stayQueryString,
  validateBooking,
} from "./booking";
import { localePath, switchLangPath } from "./i18n/config";
import { formatFullDate, formatRelativeTime, formatRupiah, formatShortDate } from "./i18n/format";
import { parseFaq, parseMarkdown } from "./markdown";
import { villaAmenities } from "./public-data";
import {
  estimatePrice,
  isWeekendNight,
  minNightsFor,
  nightsBetween,
  seasonalRateFor,
  startingPrice,
  type PricingRate,
  type PricingVilla,
} from "./pricing";
import { parseRealtimePayload } from "./public-calendar";
import { canTap, EMPTY_SELECTION, tapDate } from "./stay-selection";
import {
  bookingMessage,
  inquiryMessage,
  isValidWhatsappNumber,
  renderTemplate,
  unknownPlaceholders,
  villaUrl,
  waLink,
} from "./whatsapp";

const TODAY = "2026-12-14"; // Senin
const KENANGA: PricingVilla = { basePrice: 1_500_000, weekendPrice: 1_800_000, minNights: 1 };
const NATAL: PricingRate = {
  id: "r1",
  label: "Libur Natal & Tahun Baru",
  startDate: "2026-12-24",
  endDate: "2027-01-01",
  price: 2_500_000,
  minNights: 2,
};

describe("harga (9.5)", () => {
  it("menghitung malam [check-in, check-out)", () => {
    expect(nightsBetween("2026-12-17", "2026-12-20")).toEqual(["2026-12-17", "2026-12-18", "2026-12-19"]);
    expect(nightsBetween("2026-12-20", "2026-12-20")).toEqual([]);
  });

  it("weekend = malam Jumat dan Sabtu", () => {
    expect(isWeekendNight("2026-12-18")).toBe(true); // Jumat
    expect(isWeekendNight("2026-12-19")).toBe(true); // Sabtu
    expect(isWeekendNight("2026-12-20")).toBe(false); // Minggu
  });

  it("harga dasar + weekend", () => {
    const e = estimatePrice(KENANGA, [], "2026-12-17", "2026-12-20");
    expect(e.total).toBe(1_500_000 + 1_800_000 * 2);
    expect(e.breakdown).toEqual([
      { kind: "base", label: null, unitPrice: 1_500_000, nights: 1, subtotal: 1_500_000 },
      { kind: "weekend", label: null, unitPrice: 1_800_000, nights: 2, subtotal: 3_600_000 },
    ]);
  });

  it("tanpa harga weekend semua malam pakai harga dasar", () => {
    const e = estimatePrice({ ...KENANGA, weekendPrice: null }, [], "2026-12-18", "2026-12-20");
    expect(e.total).toBe(3_000_000);
  });

  it("tarif musiman mengalahkan weekend dan harga dasar", () => {
    const e = estimatePrice(KENANGA, [NATAL], "2026-12-23", "2026-12-26");
    expect(e.total).toBe(1_500_000 + 2_500_000 * 2);
    expect(e.breakdown[1]).toMatchObject({ kind: "seasonal", label: NATAL.label, nights: 2 });
  });

  it("tarif tumpang tindih: start_date paling akhir menang", () => {
    const later: PricingRate = { ...NATAL, id: "r2", startDate: "2026-12-31", endDate: "2027-01-01", price: 3_000_000 };
    expect(seasonalRateFor([NATAL, later], "2026-12-30")?.id).toBe("r1");
    expect(seasonalRateFor([NATAL, later], "2026-12-31")?.id).toBe("r2");
    expect(seasonalRateFor([later, NATAL], "2027-01-01")?.id).toBe("r2");
  });

  it("minimum menginap = terbesar dari villa dan tarif yang tercakup", () => {
    expect(minNightsFor(KENANGA, [NATAL], ["2026-12-20"])).toBe(1);
    expect(minNightsFor(KENANGA, [NATAL], ["2026-12-23", "2026-12-24"])).toBe(2);
    expect(minNightsFor({ ...KENANGA, minNights: 3 }, [NATAL], ["2026-12-24"])).toBe(3);
  });

  it("harga mulai dari = terendah dari dasar dan weekend", () => {
    expect(startingPrice(KENANGA)).toBe(1_500_000);
    expect(startingPrice({ ...KENANGA, weekendPrice: 1_200_000 })).toBe(1_200_000);
  });
});

describe("validasi booking (9.5)", () => {
  const ctx = { today: TODAY, capacity: 8, villa: KENANGA, rates: [NATAL], statuses: {} };

  it("rentang valid", () => {
    expect(validateBooking({ checkIn: "2026-12-15", checkOut: "2026-12-17", guests: 4 }, ctx).ok).toBe(true);
  });

  it("menolak tanggal lampau, rentang terbalik, dan lewat 12 bulan", () => {
    const codes = (i: Parameters<typeof validateBooking>[0]) =>
      validateBooking(i, ctx).issues.map((x) => x.code);
    expect(codes({ checkIn: "2026-12-13", checkOut: "2026-12-15", guests: 2 })).toContain("DATE_PAST");
    expect(codes({ checkIn: "2026-12-15", checkOut: "2026-12-15", guests: 2 })).toEqual(["INVALID_RANGE"]);
    expect(codes({ checkIn: "2027-12-13", checkOut: "2027-12-15", guests: 2 })).toContain("OUT_OF_RANGE");
  });

  it("menolak rentang yang berisi tanggal tidak tersedia, tapi check-out boleh di tanggal terisi", () => {
    const statuses = { "2026-12-16": "booked" as const };
    const bad = validateBooking({ checkIn: "2026-12-15", checkOut: "2026-12-17", guests: 2 }, { ...ctx, statuses });
    expect(bad.issues).toEqual([{ code: "UNAVAILABLE", dates: ["2026-12-16"] }]);
    const ok = validateBooking({ checkIn: "2026-12-15", checkOut: "2026-12-16", guests: 2 }, { ...ctx, statuses });
    expect(ok.ok).toBe(true);
  });

  it("minimum malam dan jumlah tamu", () => {
    const r = validateBooking({ checkIn: "2026-12-24", checkOut: "2026-12-25", guests: 9 }, ctx);
    expect(r.issues).toEqual([
      { code: "MIN_NIGHTS", minNights: 2 },
      { code: "TOO_MANY_GUESTS", capacity: 8 },
    ]);
    expect(validateBooking({ checkIn: "2026-12-15", checkOut: "2026-12-16", guests: 0 }, ctx).issues).toEqual([
      { code: "TOO_FEW_GUESTS" },
    ]);
  });

  it("batas kalender: hari ini sampai 12 bulan", () => {
    expect(publicBounds(TODAY)).toMatchObject({
      min: "2026-12-14",
      lastNight: "2027-12-13",
      maxCheckOut: "2027-12-14",
      minMonth: { year: 2026, month: 12 },
      maxMonth: { year: 2027, month: 12 },
    });
    expect(addMonthsToDate("2028-02-29", 12)).toBe("2029-02-28");
  });

  it("check-out terakhir berhenti di malam pertama yang tidak tersedia", () => {
    const b = publicBounds(TODAY);
    expect(lastCheckOutFor("2026-12-15", { "2026-12-18": "blocked" }, b)).toBe("2026-12-18");
    expect(lastCheckOutFor("2027-12-12", {}, b)).toBe("2027-12-14");
  });

  it("query ?checkin&checkout&tamu", () => {
    expect(parseStayQuery({ checkin: "2026-12-20", checkout: "2026-12-22", tamu: "4" })).toEqual({
      checkIn: "2026-12-20",
      checkOut: "2026-12-22",
      guests: 4,
    });
    expect(parseStayQuery({ checkin: "20-12-2026", tamu: ["0"] })).toEqual({ checkIn: null, checkOut: null, guests: null });
    expect(stayQueryString({ checkIn: "2026-12-20", checkOut: "2026-12-22", guests: 4 })).toBe(
      "?checkin=2026-12-20&checkout=2026-12-22&tamu=4",
    );
  });
});

describe("pilihan tanggal di kalender (B-02)", () => {
  const b = publicBounds(TODAY);
  const statuses = { "2026-12-18": "booked" as const };

  it("tanggal tidak tersedia dan lampau tidak bisa jadi check-in", () => {
    expect(canTap(EMPTY_SELECTION, "2026-12-18", statuses, b)).toBe(false);
    expect(canTap(EMPTY_SELECTION, "2026-12-13", statuses, b)).toBe(false);
    expect(canTap(EMPTY_SELECTION, "2026-12-17", statuses, b)).toBe(true);
  });

  it("check-out boleh di tanggal terisi pertama, tidak melewatinya", () => {
    const sel = tapDate(EMPTY_SELECTION, "2026-12-16", statuses, b);
    expect(sel).toEqual({ checkIn: "2026-12-16", checkOut: null });
    expect(canTap(sel, "2026-12-18", statuses, b)).toBe(true);
    expect(tapDate(sel, "2026-12-18", statuses, b)).toEqual({ checkIn: "2026-12-16", checkOut: "2026-12-18" });
    // Melewati malam terisi = mulai pilihan baru di tanggal itu.
    expect(tapDate(sel, "2026-12-20", statuses, b)).toEqual({ checkIn: "2026-12-20", checkOut: null });
  });

  it("ketuk check-in lagi = batal; tanggal sebelum check-in = check-in baru", () => {
    const sel = { checkIn: "2026-12-16", checkOut: null };
    expect(tapDate(sel, "2026-12-16", statuses, b)).toEqual(EMPTY_SELECTION);
    expect(tapDate(sel, "2026-12-15", statuses, b)).toEqual({ checkIn: "2026-12-15", checkOut: null });
  });
});

describe("WhatsApp (4.3, 9.5)", () => {
  const TEMPLATE_ID =
    "Halo {nama_website}, saya ingin booking {nama_villa} tanggal {tanggal_checkin} sampai {tanggal_checkout} ({jumlah_malam} malam) untuk {jumlah_tamu} orang. Estimasi {total_harga}. {link_villa} {kode_promo}";

  const input = {
    lang: "id" as const,
    template: TEMPLATE_ID,
    siteName: "Danka Villa",
    villaName: "Villa Kenanga",
    villaUrl: villaUrl("https://danka.example/", "id", "villa-kenanga"),
    checkIn: "2026-12-19",
    checkOut: "2026-12-21",
    nights: 2,
    guests: 4,
    total: 3_300_000,
  };

  it("mengisi semua placeholder dan membiarkan yang tidak dikenal", () => {
    expect(bookingMessage(input)).toBe(
      "Halo Danka Villa, saya ingin booking Villa Kenanga tanggal Sabtu, 19 Desember 2026 sampai Senin, 21 Desember 2026 (2 malam) untuk 4 orang. Estimasi Rp3.300.000. https://danka.example/id/villa/villa-kenanga {kode_promo}",
    );
    expect(unknownPlaceholders(TEMPLATE_ID)).toEqual(["kode_promo"]);
  });

  it("tanggal bahasa Inggris di halaman EN", () => {
    const msg = bookingMessage({ ...input, lang: "en", template: "{tanggal_checkin} to {tanggal_checkout}" });
    expect(msg).toBe("Saturday, 19 December 2026 to Monday, 21 December 2026");
  });

  it("tanpa tanggal: pesan tanya", () => {
    expect(inquiryMessage("id", "Danka Villa", "Villa Kenanga")).toBe(
      "Halo Danka Villa, saya ingin bertanya tentang Villa Kenanga.",
    );
    expect(inquiryMessage("en", "Danka Villa", "Villa Kenanga")).toBe(
      "Hello Danka Villa, I would like to ask about Villa Kenanga.",
    );
    expect(inquiryMessage("id", "Danka Villa")).toBe("Halo Danka Villa, saya ingin bertanya.");
  });

  it("link wa.me dengan teks ter-encode", () => {
    const href = waLink("6281234567890", "Halo & tanya: 100%?");
    expect(href).toBe("https://wa.me/6281234567890?text=Halo%20%26%20tanya%3A%20100%25%3F");
    expect(new URL(href).searchParams.get("text")).toBe("Halo & tanya: 100%?");
  });

  it("nomor WhatsApp harus format 62…", () => {
    expect(isValidWhatsappNumber("6281234567890")).toBe(true);
    expect(isValidWhatsappNumber("081234567890")).toBe(false);
    expect(isValidWhatsappNumber("")).toBe(false);
  });

  it("renderTemplate hanya mengganti placeholder resmi", () => {
    const values = Object.fromEntries(
      ["nama_website", "nama_villa", "tanggal_checkin", "tanggal_checkout", "jumlah_malam", "jumlah_tamu", "total_harga", "link_villa"].map((k) => [k, "X"]),
    ) as Parameters<typeof renderTemplate>[1];
    expect(renderTemplate("{a} {nama_villa} {NAMA_VILLA}", values)).toBe("{a} X {NAMA_VILLA}");
  });
});

describe("format & bahasa", () => {
  it("Rupiah tanpa desimal", () => {
    expect(formatRupiah(1_500_000)).toBe("Rp1.500.000");
    expect(formatRupiah(900)).toBe("Rp900");
  });

  it("tanggal lengkap dan pendek", () => {
    expect(formatFullDate("2026-12-20", "id")).toBe("Minggu, 20 Desember 2026");
    expect(formatShortDate("2026-12-20", "id")).toBe("20 Des 2026");
    expect(formatShortDate("2026-12-20", "en")).toBe("20 Dec 2026");
  });

  it("waktu relatif 'Diperbarui … lalu'", () => {
    const now = Date.parse("2026-12-14T10:00:00Z");
    expect(formatRelativeTime(now - 20_000, now, "id")).toBe("baru saja");
    expect(formatRelativeTime(now - 2 * 3600_000, now, "id")).toBe("2 jam lalu");
    expect(formatRelativeTime(now - 2 * 3600_000, now, "en")).toMatch(/2 hours ago/);
  });

  it("path bahasa dan pengalih bahasa", () => {
    expect(localePath("en", "/villa")).toBe("/en/villa");
    expect(switchLangPath("/id/villa/villa-kenanga", "en")).toBe("/en/villa/villa-kenanga");
  });
});

describe("konten Markdown", () => {
  it("FAQ dari heading ##", () => {
    const faq = parseFaq("<!-- catatan -->\n## Tanya 1?\nJawab **satu**.\n\n## Tanya 2?\n- a\n- b\n");
    expect(faq.map((f) => f.question)).toEqual(["Tanya 1?", "Tanya 2?"]);
  });

  it("paragraf dan daftar", () => {
    const blocks = parseMarkdown("Halo\n\n- satu\n- dua");
    expect(blocks.map((b) => b.type)).toEqual(["p", "ul"]);
  });
});

describe("Realtime (9.5)", () => {
  it("INSERT/UPDATE villa ini → status baru", () => {
    expect(
      parseRealtimePayload({ eventType: "UPDATE", new: { villa_id: "v1", date: "2026-12-20", status: "booked" } }, "v1"),
    ).toEqual({ date: "2026-12-20", status: "booked" });
  });

  it("DELETE → Tersedia; villa lain diabaikan", () => {
    expect(parseRealtimePayload({ eventType: "DELETE", old: { villa_id: "v1", date: "2026-12-20" } }, "v1")).toEqual({
      date: "2026-12-20",
      status: null,
    });
    expect(parseRealtimePayload({ eventType: "DELETE", old: { villa_id: "v2", date: "2026-12-20" } }, "v1")).toBeNull();
  });
});

describe("fasilitas dua bahasa", () => {
  it("daftar Inggris kosong/null memakai daftar Indonesia", () => {
    expect(villaAmenities(["Kolam renang"], ["Private pool"])).toEqual({ id: ["Kolam renang"], en: ["Private pool"] });
    expect(villaAmenities(["Kolam renang"], null)).toEqual({ id: ["Kolam renang"], en: ["Kolam renang"] });
    expect(villaAmenities(["Kolam renang"], [])).toEqual({ id: ["Kolam renang"], en: ["Kolam renang"] });
    expect(villaAmenities(null, null)).toEqual({ id: [], en: [] });
  });
});
