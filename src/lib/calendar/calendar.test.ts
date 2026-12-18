import { describe, expect, it } from "vitest";

import { parsePreviousStates } from "./api";
import {
  addMonths,
  visibleMonths,
  dashboardBounds,
  datesBetween,
  isIsoDate,
  monthGrid,
  todayIn,
} from "./dates";
import { classifyCalendarError, failureMessage } from "./errors";
import {
  alreadyBookedMessage,
  confirmMessage,
  formatDateList,
  formatLongDate,
  formatMonthTitle,
  formatRange,
  SOURCE_LABEL,
  STATUS_LABEL,
} from "./labels";
import { isSelected, selectedDates, tapDate } from "./selection";

describe("pemetaan status & sumber (PRD 9.3)", () => {
  it("memakai label resmi", () => {
    expect(STATUS_LABEL).toEqual({
      available: "Tersedia",
      booked: "Sudah Dipesan",
      blocked: "Tidak Tersedia",
    });
    expect(SOURCE_LABEL).toEqual({ direct: "Website/WA", ota: "OTA", other: "Lainnya" });
  });
});

describe("tanggal", () => {
  it("menghitung hari ini di zona waktu villa, bukan zona browser", () => {
    // 16:30 UTC tanggal 14 = 00:30 WITA tanggal 15, masih tanggal 14 di WIB.
    const now = new Date("2026-12-14T16:30:00Z");
    expect(todayIn("Asia/Makassar", now)).toBe("2026-12-15");
    expect(todayIn("Asia/Jakarta", now)).toBe("2026-12-14");
  });

  it("membuat daftar tanggal inklusif, urutan bebas, melewati bulan", () => {
    expect(datesBetween("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(datesBetween("2026-12-22", "2026-12-20")).toEqual([
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
    ]);
  });

  it("memeriksa format tanggal", () => {
    expect(isIsoDate("2027-02-28")).toBe(true);
    expect(isIsoDate("2027-02-29")).toBe(false);
    expect(isIsoDate("21 Des")).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it("batas dashboard: awal bulan lalu sampai akhir bulan ke-24", () => {
    const b = dashboardBounds("2026-12-14");
    expect(b.min).toBe("2026-11-01");
    expect(b.max).toBe("2028-12-31");
    expect(dashboardBounds("2027-01-31").min).toBe("2026-12-01");
    expect(dashboardBounds("2027-01-31").max).toBe("2029-01-31");
  });

  it("menggeser bulan melewati tahun", () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
  });

  it("grid bulan dimulai Senin dan kelipatan 7", () => {
    // 1 Desember 2026 adalah Selasa.
    const grid = monthGrid({ year: 2026, month: 12 });
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe("2026-12-01");
    expect(grid.length % 7).toBe(0);
    expect(grid.filter(Boolean)).toHaveLength(31);
  });
});

describe("pilihan tanggal (PRD 9.6)", () => {
  it("ketuk satu tanggal lalu tanggal kedua → rentang inklusif", () => {
    let s = tapDate(null, "2026-12-22");
    expect(s.complete).toBe(false);
    expect(selectedDates(s)).toEqual(["2026-12-22"]);
    s = tapDate(s, "2026-12-20");
    expect(s).toEqual({ start: "2026-12-20", end: "2026-12-22", complete: true });
    expect(isSelected(s, "2026-12-21")).toBe(true);
    expect(isSelected(s, "2026-12-23")).toBe(false);
  });

  it("ketuk tanggal yang sama dua kali → satu tanggal", () => {
    const s = tapDate(tapDate(null, "2026-12-21"), "2026-12-21");
    expect(s).toEqual({ start: "2026-12-21", end: "2026-12-21", complete: true });
  });

  it("ketukan setelah rentang lengkap memulai pilihan baru", () => {
    const s = tapDate(tapDate(tapDate(null, "2026-12-20"), "2026-12-22"), "2026-12-25");
    expect(s).toEqual({ start: "2026-12-25", end: "2026-12-25", complete: false });
  });
});

describe("teks konfirmasi (PRD 4.4)", () => {
  it("konfirmasi pertama", () => {
    expect(confirmMessage(["2026-12-20", "2026-12-21", "2026-12-22"], "booked", 2026)).toBe(
      "Ubah 20–22 Des menjadi Sudah Dipesan?",
    );
    expect(confirmMessage(["2026-12-21"], "blocked", 2026)).toBe(
      "Ubah 21 Des menjadi Tidak Tersedia?",
    );
  });

  it("menulis tahun bila perlu", () => {
    expect(formatRange(["2026-12-30", "2027-01-02"], 2026)).toBe("30 Des 2026 – 2 Jan 2027");
    expect(formatRange(["2027-03-01", "2027-03-02"], 2026)).toBe("1–2 Mar 2027");
    expect(formatRange(["2027-03-30", "2027-04-02"], 2027)).toBe("30 Mar – 2 Apr");
  });

  it("konfirmasi kedua menyebut tanggal yang sudah dipesan", () => {
    expect(alreadyBookedMessage(["2026-12-21"])).toBe("Tanggal 21 Des sudah dipesan. Tetap ganti?");
    expect(formatDateList(["2026-12-22", "2026-12-21"])).toBe("21 dan 22 Des");
    expect(formatDateList(["2026-12-31", "2027-01-01", "2027-01-02"])).toBe("31 Des, 1, dan 2 Jan");
    expect(
      formatDateList([
        "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04",
        "2026-12-05", "2026-12-06", "2026-12-07",
      ]),
    ).toBe("1, 2, 3, 4, 5 Des, dan 2 tanggal lain");
  });

  it("nama hari & bulan", () => {
    expect(formatLongDate("2026-12-21")).toBe("Senin, 21 Desember 2026");
    expect(formatMonthTitle({ year: 2027, month: 8 })).toBe("Agustus 2027");
  });
});

describe("error RPC", () => {
  it("ALREADY_BOOKED membawa daftar tanggal", () => {
    expect(
      classifyCalendarError({
        code: "P0001",
        message: "ALREADY_BOOKED",
        details: '["2026-12-21", "2026-12-22"]',
      }),
    ).toEqual({ kind: "already_booked", dates: ["2026-12-21", "2026-12-22"] });
    expect(classifyCalendarError({ message: "ALREADY_BOOKED", details: "rusak" })).toEqual({
      kind: "already_booked",
      dates: [],
    });
  });

  it("gangguan jaringan menjadi pesan umum yang jelas", () => {
    const failure = classifyCalendarError(new TypeError("Failed to fetch"));
    expect(failure).toEqual({ kind: "failed" });
    expect(failureMessage(failure, "save")).toBe("Gagal menyimpan, coba lagi.");
    expect(failureMessage(failure, "undo")).toBe("Gagal membatalkan, coba lagi.");
    expect(classifyCalendarError({ code: "42501", message: "NOT_STAFF" })).toEqual({
      kind: "not_staff",
    });
  });

  it("hasil set_availability diperiksa sebelum dipakai Batalkan", () => {
    expect(
      parsePreviousStates([
        { date: "2026-12-21", status: "booked", note: "Budi", source: "ota" },
        { date: "2026-12-22", status: "available", note: null, source: null },
      ]),
    ).toEqual([
      { date: "2026-12-21", status: "booked", note: "Budi", source: "ota" },
      { date: "2026-12-22", status: "available", note: null, source: null },
    ]);
    expect(parsePreviousStates([{ date: "x", status: "booked" }])).toBeNull();
    expect(parsePreviousStates([{ date: "2026-12-21", status: "held" }])).toBeNull();
    expect(parsePreviousStates({})).toBeNull();
  });
});

describe("visibleMonths", () => {
  it("returns consecutive months", () => {
    expect(visibleMonths({ year: 2026, month: 12 }, { year: 2027, month: 6 }, 2)).toEqual([
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
  });
  it("stops at max", () => {
    expect(visibleMonths({ year: 2027, month: 6 }, { year: 2027, month: 6 }, 2)).toEqual([
      { year: 2027, month: 6 },
    ]);
  });
});
