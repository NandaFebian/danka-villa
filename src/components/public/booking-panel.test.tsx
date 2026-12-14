// @vitest-environment jsdom
// Kotak booking publik (PRD 9.5, 9.7 M4) dengan API kalender palsu: tanggal
// tidak tersedia tidak bisa dipilih, link WA berisi data yang benar, klik
// tercatat, dan perubahan Realtime tampil tanpa reload.

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { IsoDate } from "@/lib/calendar/dates";
import type {
  AvailabilityChange,
  LiveState,
  PublicCalendarApi,
  StatusMap,
} from "@/lib/public-calendar";
import { BookingPanel, FALLBACK_POLL_MS, type BookingVilla } from "./booking-panel";

const TODAY = "2026-12-14";
const VILLA: BookingVilla = {
  id: "v1",
  slug: "villa-kenanga",
  name: "Villa Kenanga",
  capacity: 8,
  basePrice: 1_500_000,
  weekendPrice: 1_800_000,
  minNights: 1,
  rates: [],
};
const SETTINGS = {
  siteName: "Danka Villa",
  whatsappNumber: "6281234567890",
  template:
    "Halo {nama_website}, booking {nama_villa} {tanggal_checkin} – {tanggal_checkout}, {jumlah_malam} malam, {jumlah_tamu} tamu, {total_harga}. {link_villa}",
};

function fakeApi(statuses: StatusMap = {}) {
  const listeners: { onChange?: (c: AvailabilityChange) => void; onState?: (s: LiveState) => void } = {};
  const api: PublicCalendarApi = {
    loadRange: vi.fn(async (_villa: string, from: IsoDate, to: IsoDate) => {
      const out: StatusMap = {};
      for (const [d, s] of Object.entries(statuses)) if (d >= from && d < to) out[d] = s;
      return out;
    }),
    lastUpdated: vi.fn(async () => "2026-12-14T01:00:00.000Z"),
    subscribe: vi.fn((_villa, onChange, onState) => {
      listeners.onChange = onChange;
      listeners.onState = onState;
      onState("connecting");
      return () => {};
    }),
  };
  return { api, listeners };
}

function renderPanel(api: PublicCalendarApi, extra: Partial<Parameters<typeof BookingPanel>[0]> = {}) {
  const onLog = vi.fn();
  render(
    <BookingPanel
      lang="id"
      villa={VILLA}
      settings={SETTINGS}
      siteUrl="https://danka.example"
      today={TODAY}
      api={api}
      onLog={onLog}
      {...extra}
    />,
  );
  return { onLog };
}

const day = (date: IsoDate) => document.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("BookingPanel", () => {
  it("tanggal tidak tersedia dan lampau tidak bisa dipilih", async () => {
    const { api } = fakeApi({ "2026-12-18": "booked", "2026-12-19": "blocked" });
    renderPanel(api);
    await waitFor(() => expect(day("2026-12-18").dataset.status).toBe("booked"));
    expect(day("2026-12-18").disabled).toBe(true);
    expect(day("2026-12-19").disabled).toBe(true);
    expect(day("2026-12-13").disabled).toBe(true);
    expect(day("2026-12-15").disabled).toBe(false);
  });

  it("tanpa tanggal: tombol tanya WhatsApp, klik tercatat tanpa tanggal", async () => {
    const { api } = fakeApi();
    const { onLog } = renderPanel(api);
    const link = await screen.findByRole("link", { name: /Tanya lewat WhatsApp/ });
    expect(new URL(link.getAttribute("href")!).searchParams.get("text")).toBe(
      "Halo Danka Villa, saya ingin bertanya tentang Villa Kenanga.",
    );
    link.addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(link);
    expect(onLog).toHaveBeenCalledWith("v1", "id", false);
  });

  it("pilih tanggal: estimasi + link WA berisi data yang benar, klik tercatat", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi({ "2026-12-20": "booked" });
    const { onLog } = renderPanel(api);
    await waitFor(() => expect(day("2026-12-17").disabled).toBe(false));

    await user.click(day("2026-12-17"));
    // Malam 20 terisi: tanggal 20 masih boleh jadi check-out, 21 tidak.
    expect(day("2026-12-20").disabled).toBe(false);
    expect(day("2026-12-21").disabled).toBe(false); // = check-in baru, bukan check-out
    await user.click(day("2026-12-20"));

    await user.clear(screen.getByLabelText("Jumlah tamu"));
    await user.type(screen.getByLabelText("Jumlah tamu"), "4");

    expect(screen.getByTestId("price-total").textContent).toContain("Rp5.100.000");
    const link = screen.getByRole("link", { name: /Booking via WhatsApp/ });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(new URL(link.getAttribute("href")!).searchParams.get("text")).toBe(
      "Halo Danka Villa, booking Villa Kenanga Kamis, 17 Desember 2026 – Minggu, 20 Desember 2026, 3 malam, 4 tamu, Rp5.100.000. https://danka.example/id/villa/villa-kenanga",
    );
    link.addEventListener("click", (e) => e.preventDefault());
    await user.click(link);
    expect(onLog).toHaveBeenCalledWith("v1", "id", true);
  });

  it("tamu melebihi kapasitas: tombol mati dengan pesan", async () => {
    const user = userEvent.setup();
    const { api } = fakeApi();
    renderPanel(api, { initial: { checkIn: "2026-12-15", checkOut: "2026-12-16", guests: 9 } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Maksimal 8 tamu"));
    expect((screen.getByTestId("wa-booking") as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Kurangi tamu" }));
    expect(screen.getByRole("link", { name: /Booking via WhatsApp/ })).toBeTruthy();
  });

  it("perubahan Realtime tampil tanpa reload dan membatalkan pilihan yang bentrok", async () => {
    const user = userEvent.setup();
    const { api, listeners } = fakeApi();
    renderPanel(api);
    await waitFor(() => expect(day("2026-12-15").disabled).toBe(false));
    await user.click(day("2026-12-15"));
    await user.click(day("2026-12-17"));
    expect(screen.getByRole("link", { name: /Booking via WhatsApp/ })).toBeTruthy();

    act(() => listeners.onChange!({ date: "2026-12-16", status: "booked" }));

    expect(day("2026-12-16").dataset.status).toBe("booked");
    expect(screen.getByRole("alert").textContent).toContain("Kalender baru saja berubah.");
    expect(screen.getByRole("alert").textContent).toContain("Ada tanggal yang sudah tidak tersedia");
    expect((screen.getByTestId("wa-booking") as HTMLButtonElement).disabled).toBe(true);

    act(() => listeners.onChange!({ date: "2026-12-16", status: null }));
    expect(day("2026-12-16").dataset.status).toBe("available");
  });

  it("tanpa Realtime: ambil ulang tiap 5 detik", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { api, listeners } = fakeApi();
    renderPanel(api);
    await waitFor(() => expect(api.loadRange).toHaveBeenCalledTimes(1));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS);
    });
    expect(api.loadRange).toHaveBeenCalledTimes(2);

    // Tersambung: ambil ulang sekali, lalu polling berhenti.
    await act(async () => listeners.onState!("live"));
    const calls = vi.mocked(api.loadRange).mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FALLBACK_POLL_MS * 2);
    });
    expect(api.loadRange).toHaveBeenCalledTimes(calls);
  });

  it("tanpa nomor WhatsApp: tombol disembunyikan dengan pesan", async () => {
    const { api } = fakeApi();
    renderPanel(api, { settings: { ...SETTINGS, whatsappNumber: null } });
    expect(await screen.findByText(/Booking lewat WhatsApp belum tersedia/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
  });

  it("menampilkan 'Diperbarui … lalu'", async () => {
    const { api } = fakeApi();
    renderPanel(api);
    expect((await screen.findByTestId("last-updated")).textContent).toMatch(/^Diperbarui /);
  });
});
