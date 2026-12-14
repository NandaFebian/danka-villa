// @vitest-environment jsdom
// Alur layar pegawai (PRD 9.6) dengan API palsu di memori yang meniru aturan
// RPC set_availability / restore_availability. Uji database ada di
// supabase/tests/database/availability_rpc.test.sql; uji E2E di e2e/.

import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  CalendarApi,
  DayNote,
  MonthData,
  PreviousState,
  SetStatusInput,
} from "@/lib/calendar/api";
import type { IsoDate } from "@/lib/calendar/dates";
import type { AvailabilityStatus } from "@/types/database";
import { StaffCalendar, UNDO_WINDOW_MS } from "./staff-calendar";

const VILLAS = [
  { id: "v1", name: "Villa Kenanga", isActive: true, photoUrl: null },
  { id: "v2", name: "Villa Melati", isActive: true, photoUrl: null },
];
const TODAY = "2026-12-14";

type Day = { status: AvailabilityStatus; note: DayNote | null };

function fakeApi(initial: Record<IsoDate, Day> = {}) {
  const db = new Map<string, Day>(
    Object.entries(initial).map(([date, day]) => [`v1|${date}`, day]),
  );
  const state = { failSave: false };

  const api: CalendarApi = {
    loadRange: vi.fn(async (villaId: string, from: IsoDate, to: IsoDate) => {
      const data: MonthData = { statuses: {}, notes: {} };
      for (const [key, day] of db) {
        const [v, date] = key.split("|");
        if (v !== villaId || date < from || date > to) continue;
        data.statuses[date] = day.status;
        if (day.note) data.notes[date] = day.note;
      }
      return data;
    }),
    setStatus: vi.fn(async (input: SetStatusInput) => {
      if (state.failSave) return { ok: false as const, failure: { kind: "failed" as const } };
      const booked = input.dates.filter((d) => db.get(`${input.villaId}|${d}`)?.status === "booked");
      if (booked.length > 0 && !input.force) {
        return { ok: false as const, failure: { kind: "already_booked" as const, dates: booked } };
      }
      const previous: PreviousState[] = input.dates.map((date) => {
        const day = db.get(`${input.villaId}|${date}`);
        return {
          date,
          status: day?.status ?? "available",
          note: day?.note?.note ?? null,
          source: day?.note?.source ?? null,
        };
      });
      for (const date of input.dates) {
        const key = `${input.villaId}|${date}`;
        if (input.status === "available") db.delete(key);
        else {
          const note =
            input.note || input.source
              ? { note: input.note ?? null, source: input.source ?? null, updatedAt: "", updatedByName: "Pegawai" }
              : (db.get(key)?.note ?? null);
          db.set(key, { status: input.status, note });
        }
      }
      return { ok: true as const, value: previous };
    }),
    restore: vi.fn(async (villaId: string, changes: PreviousState[]) => {
      for (const c of changes) {
        const key = `${villaId}|${c.date}`;
        if (c.status === "available") db.delete(key);
        else
          db.set(key, {
            status: c.status,
            note: c.note || c.source ? { note: c.note, source: c.source, updatedAt: "", updatedByName: "Pegawai" } : null,
          });
      }
      return { ok: true as const, value: null };
    }),
  };
  return { api, db, state };
}

function cell(date: IsoDate) {
  const el = document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`);
  if (!el) throw new Error(`sel ${date} tidak ada`);
  return el;
}

async function waitLoaded() {
  await waitFor(() => expect(cell("2026-12-20").dataset.status).toBeDefined());
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("layar ubah status pegawai", () => {
  it("ubah rentang tanggal → Tersimpan → Batalkan mengembalikan status semula", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi({
      "2026-12-21": { status: "blocked", note: null },
    });
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    expect(cell("2026-12-20").dataset.status).toBe("available");
    expect(cell("2026-12-21").dataset.status).toBe("blocked");

    await user.click(cell("2026-12-20"));
    await user.click(cell("2026-12-22"));
    expect(screen.getByText("20–22 Des · 3 malam")).toBeTruthy();

    await user.type(screen.getByLabelText(/Catatan/), "Tamu: Budi");
    await user.click(screen.getByRole("button", { name: "Sudah Dipesan" }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("Ubah 20–22 Des menjadi Sudah Dipesan?")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "OTA" }));
    await user.click(within(dialog).getByRole("button", { name: "Ya, simpan" }));

    expect(await screen.findByText("Tersimpan")).toBeTruthy();
    expect(api.setStatus).toHaveBeenCalledWith({
      villaId: "v1",
      dates: ["2026-12-20", "2026-12-21", "2026-12-22"],
      status: "booked",
      note: "Tamu: Budi",
      source: "ota",
      force: false,
    });
    await waitFor(() => expect(cell("2026-12-21").dataset.status).toBe("booked"));
    expect(cell("2026-12-20").dataset.status).toBe("booked");
    expect(screen.queryByRole("region", { name: "Ubah status" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Batalkan" }));
    expect(await screen.findByText(/Dibatalkan/)).toBeTruthy();
    expect(api.restore).toHaveBeenCalledWith("v1", [
      { date: "2026-12-20", status: "available", note: null, source: null },
      { date: "2026-12-21", status: "blocked", note: null, source: null },
      { date: "2026-12-22", status: "available", note: null, source: null },
    ]);
    await waitFor(() => expect(cell("2026-12-21").dataset.status).toBe("blocked"));
    expect(cell("2026-12-20").dataset.status).toBe("available");
    expect(cell("2026-12-22").dataset.status).toBe("available");
  });

  it("menimpa tanggal yang sudah dipesan butuh konfirmasi kedua berwarna merah", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi({
      "2026-12-21": { status: "booked", note: null },
    });
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    await user.click(cell("2026-12-21"));
    await user.click(cell("2026-12-22"));
    await user.click(screen.getByRole("button", { name: "Tidak Tersedia" }));
    await user.click(screen.getByRole("button", { name: "Ya, simpan" }));

    const warning = await screen.findByText("Tanggal 21 Des sudah dipesan. Tetap ganti?");
    expect(warning.closest("[role=alertdialog]")?.className).toMatch(/border-red-600/);
    expect(cell("2026-12-21").dataset.status).toBe("booked");

    await user.click(screen.getByRole("button", { name: "Tetap ganti" }));
    expect(await screen.findByText("Tersimpan")).toBeTruthy();
    expect(api.setStatus).toHaveBeenLastCalledWith(expect.objectContaining({ force: true }));
    await waitFor(() => expect(cell("2026-12-21").dataset.status).toBe("blocked"));
  });

  it("membatalkan konfirmasi kedua tidak mengubah apa pun", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi({ "2026-12-21": { status: "booked", note: null } });
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    await user.click(cell("2026-12-21"));
    await user.click(screen.getByRole("button", { name: "Tersedia" }));
    await user.click(screen.getByRole("button", { name: "Ya, simpan" }));
    await screen.findByText(/sudah dipesan\. Tetap ganti\?/);
    await user.click(screen.getByRole("button", { name: "Batal" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(api.setStatus).toHaveBeenCalledTimes(1);
    expect(cell("2026-12-21").dataset.status).toBe("booked");
  });

  it("gagal menyimpan: pesan jelas dan pilihan tidak hilang", async () => {
    const user = userEvent.setup();
    const { api, state } = fakeApi();
    state.failSave = true;
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    await user.click(cell("2026-12-20"));
    await user.click(cell("2026-12-21"));
    await user.click(screen.getByRole("button", { name: "Tidak Tersedia" }));
    await user.click(screen.getByRole("button", { name: "Ya, simpan" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Gagal menyimpan, coba lagi.");
    expect(screen.getByText("20–21 Des · 2 malam")).toBeTruthy();
    expect(cell("2026-12-20").getAttribute("aria-pressed")).toBe("true");

    state.failSave = false;
    await user.click(screen.getByRole("button", { name: "Tidak Tersedia" }));
    await user.click(screen.getByRole("button", { name: "Ya, simpan" }));
    expect(await screen.findByText("Tersimpan")).toBeTruthy();
  });

  it("ketuk tanggal bercatatan menampilkan catatan, sumber, dan pengubah terakhir", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi({
      "2026-12-24": {
        status: "booked",
        note: { note: "Keluarga Sari, 6 orang", source: "direct", updatedAt: "", updatedByName: "Ani" },
      },
    });
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    expect(cell("2026-12-24").getAttribute("aria-label")).toBe(
      "Kamis, 24 Desember 2026, Sudah Dipesan, ada catatan",
    );
    await user.click(cell("2026-12-24"));
    const detail = screen.getByTestId("note-detail");
    expect(detail.textContent).toContain("Keluarga Sari, 6 orang");
    expect(detail.textContent).toContain("Sumber: Website/WA");
    expect(detail.textContent).toContain("Terakhir diubah oleh Ani");
  });

  it("tombol Batalkan hilang setelah 8 detik", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { api } = fakeApi();
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    await user.click(cell("2026-12-20"));
    await user.click(screen.getByRole("button", { name: "Tidak Tersedia" }));
    await user.click(screen.getByRole("button", { name: "Ya, simpan" }));
    expect(await screen.findByRole("button", { name: "Batalkan" })).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(UNDO_WINDOW_MS - 500);
    });
    expect(screen.queryByRole("button", { name: "Batalkan" })).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole("button", { name: "Batalkan" })).toBeNull();
  });

  it("tidak bisa membuka bulan di luar batas dashboard", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi();
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    const prev = screen.getByRole("button", { name: "Bulan sebelumnya" });
    await user.click(prev);
    expect(screen.getByText("November 2026")).toBeTruthy();
    expect((prev as HTMLButtonElement).disabled).toBe(true);
  });

  it("ganti villa memuat kalender villa itu dan menghapus pilihan", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi();
    render(<StaffCalendar villas={VILLAS} today={TODAY} api={api} />);
    await waitLoaded();

    await user.click(cell("2026-12-20"));
    await user.click(screen.getByRole("radio", { name: /Villa Melati/ }));
    expect(screen.queryByRole("region", { name: "Ubah status" })).toBeNull();
    await waitFor(() =>
      expect(api.loadRange).toHaveBeenLastCalledWith("v2", "2026-12-01", "2026-12-31"),
    );
  });
});
