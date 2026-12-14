"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

import {
  createSupabaseCalendarApi,
  type CalendarApi,
  type MonthData,
  type PreviousState,
} from "@/lib/calendar/api";
import {
  addMonths,
  compareMonths,
  dashboardBounds,
  firstDayOfMonth,
  lastDayOfMonth,
  monthOf,
  type IsoDate,
  type YearMonth,
} from "@/lib/calendar/dates";
import { failureMessage } from "@/lib/calendar/errors";
import {
  alreadyBookedMessage,
  confirmMessage,
  formatRange,
  formatShortDate,
  nightsLabel,
  SOURCE_LABEL,
  SOURCE_ORDER,
  STATUS_LABEL,
  STATUS_ORDER,
} from "@/lib/calendar/labels";
import { selectedDates, tapDate, type Selection } from "@/lib/calendar/selection";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { BookingSource, CalendarStatus } from "@/types/database";
import { ConfirmDialog } from "./confirm-dialog";
import { MonthCalendar } from "./month-calendar";
import { STATUS_BUTTON_CLASS, STATUS_ICON } from "./status-style";
import { VillaPicker, type DashboardVilla } from "./villa-picker";

/** Lama tombol Batalkan tampil setelah menyimpan (PRD 4.4). */
export const UNDO_WINDOW_MS = 8000;
const UNDONE_MESSAGE_MS = 4000;
const NOTE_MAX = 500;

type Pending = {
  status: CalendarStatus;
  /** true = konfirmasi kedua (menimpa tanggal yang sudah dipesan). */
  force: boolean;
  bookedDates: IsoDate[];
  source: BookingSource | null;
};

type Toast = {
  id: number;
  villaId: string;
  changes: PreviousState[];
  phase: "saved" | "undoing" | "undone" | "undo_failed";
  message?: string;
};

type Loaded = { key: string; data: MonthData } | { key: string; error: true };

const dataKey = (villaId: string, month: YearMonth) =>
  `${villaId}|${month.year}-${month.month}`;

/**
 * Layar utama dashboard (PRD 4.4, 9.6): pilih villa → ketuk tanggal →
 * tekan salah satu dari tiga tombol status.
 */
export function StaffCalendar({
  villas,
  today,
  api: apiProp,
}: {
  villas: DashboardVilla[];
  /** "Hari ini" di zona waktu villa (YYYY-MM-DD), dihitung di server. */
  today: IsoDate;
  api?: CalendarApi;
}) {
  const api = useMemo(
    () => apiProp ?? createSupabaseCalendarApi(createClient()),
    [apiProp],
  );
  const bounds = useMemo(() => dashboardBounds(today), [today]);
  const currentYear = monthOf(today).year;

  const [villaId, setVillaId] = useState(villas[0]?.id ?? "");
  const [month, setMonth] = useState<YearMonth>(() => monthOf(today));
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [focusDate, setFocusDate] = useState<IsoDate | null>(null);
  const [noteText, setNoteText] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const requestRef = useRef(0);
  const toastIdRef = useRef(0);

  const key = dataKey(villaId, month);
  const current = loaded && loaded.key === key && "data" in loaded ? loaded.data : null;
  const loadFailed = !!loaded && loaded.key === key && "error" in loaded;

  const load = useCallback(
    (forVilla: string, forMonth: YearMonth) => {
      if (!forVilla) return;
      const request = ++requestRef.current;
      const k = dataKey(forVilla, forMonth);
      api
        .loadRange(forVilla, firstDayOfMonth(forMonth), lastDayOfMonth(forMonth))
        .then(
          (data): Loaded => ({ key: k, data }),
          (): Loaded => ({ key: k, error: true }),
        )
        .then((result) => {
          // Abaikan hasil lama jika villa/bulan sudah diganti.
          if (request === requestRef.current) setLoaded(result);
        });
    },
    [api],
  );

  useEffect(() => {
    load(villaId, month);
  }, [load, villaId, month]);

  // Ambil ulang saat tab kembali aktif atau sinyal kembali.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") load(villaId, month);
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [load, villaId, month]);

  // Tombol Batalkan hilang setelah 8 detik; pesan "dibatalkan" setelah 4 detik.
  useEffect(() => {
    if (!toast || (toast.phase !== "saved" && toast.phase !== "undone")) return;
    const id = toast.id;
    const timer = window.setTimeout(
      () => setToast((t) => (t && t.id === id ? null : t)),
      toast.phase === "saved" ? UNDO_WINDOW_MS : UNDONE_MESSAGE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (villas.length === 0) {
    return (
      <p className="rounded-lg border p-4 text-muted-foreground">
        Belum ada villa. Owner bisa menambah villa lewat menu Villa.
      </p>
    );
  }

  const dates = selectedDates(selection);
  const focusNote = focusDate && current ? current.notes[focusDate] : undefined;

  function selectVilla(id: string) {
    if (id === villaId) return;
    setVillaId(id);
    setSelection(null);
    setFocusDate(null);
    setNoteText("");
    setError(null);
  }

  function changeMonth(delta: number) {
    const next = addMonths(month, delta);
    if (compareMonths(next, bounds.minMonth) < 0 || compareMonths(next, bounds.maxMonth) > 0) {
      return;
    }
    setMonth(next);
  }

  function tap(date: IsoDate) {
    const next = tapDate(selection, date);
    setSelection(next);
    setFocusDate(date);
    setError(null);
    if (!next.complete) {
      // Pilihan baru: isi kolom catatan dengan catatan tanggal itu (jika ada).
      setNoteText(current?.notes[date]?.note ?? "");
    }
  }

  function clearSelection() {
    setSelection(null);
    setFocusDate(null);
    setNoteText("");
    setError(null);
  }

  function chooseStatus(status: CalendarStatus) {
    if (dates.length === 0) return;
    const single = dates.length === 1 ? current?.notes[dates[0]] : undefined;
    setError(null);
    setPending({
      status,
      force: false,
      bookedDates: [],
      source: status === "booked" ? (single?.source ?? null) : null,
    });
  }

  async function confirm() {
    if (!pending || dates.length === 0 || saving) return;
    setSaving(true);
    const result = await api.setStatus({
      villaId,
      dates,
      status: pending.status,
      note: pending.status === "available" ? null : noteText,
      source: pending.source,
      force: pending.force,
    });
    setSaving(false);

    if (result.ok) {
      setPending(null);
      setSelection(null);
      setFocusDate(null);
      setNoteText("");
      setToast({
        id: ++toastIdRef.current,
        villaId,
        changes: result.value,
        phase: "saved",
      });
      load(villaId, month);
      return;
    }

    if (result.failure.kind === "already_booked" && !pending.force) {
      setPending({ ...pending, force: true, bookedDates: result.failure.dates });
      return;
    }

    // Pilihan tetap ada supaya pegawai cukup menekan tombol lagi.
    setPending(null);
    setError(failureMessage(result.failure, "save"));
  }

  async function undo() {
    if (!toast || toast.phase === "undoing") return;
    const target = toast;
    setToast({ ...target, phase: "undoing", message: undefined });
    const result = await api.restore(target.villaId, target.changes);
    if (result.ok) {
      setToast({ ...target, id: ++toastIdRef.current, phase: "undone" });
      if (target.villaId === villaId) load(villaId, month);
    } else {
      setToast({
        ...target,
        phase: "undo_failed",
        message: failureMessage(result.failure, "undo"),
      });
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <VillaPicker villas={villas} selectedId={villaId} onSelect={selectVilla} />

      <MonthCalendar
        month={month}
        minMonth={bounds.minMonth}
        maxMonth={bounds.maxMonth}
        min={bounds.min}
        max={bounds.max}
        today={today}
        statuses={current?.statuses ?? {}}
        notes={current?.notes ?? {}}
        loaded={!!current}
        selection={selection}
        onMonthChange={changeMonth}
        onTap={tap}
      />

      {loadFailed ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">
          <span>Gagal memuat kalender.</span>
          <button
            type="button"
            onClick={() => load(villaId, month)}
            className="h-11 rounded-lg border-2 border-current px-4 font-semibold"
          >
            Coba lagi
          </button>
        </div>
      ) : null}

      {selection ? (
        <section
          aria-label="Ubah status"
          className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-3 border-t bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.08)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-base font-semibold">
                {formatRange(dates, currentYear)} · {nightsLabel(dates.length)}
              </p>
              {!selection.complete ? (
                <p className="text-sm text-muted-foreground">
                  Ketuk tanggal lain untuk memilih beberapa malam sekaligus.
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-accent"
              aria-label="Hapus pilihan"
            >
              <X className="size-5" />
            </button>
          </div>

          {focusDate && focusNote && (focusNote.note || focusNote.source) ? (
            <div className="rounded-lg bg-muted p-3 text-sm" data-testid="note-detail">
              <p className="font-medium">Catatan {formatShortDate(focusDate)}</p>
              {focusNote.note ? <p className="whitespace-pre-wrap break-words">{focusNote.note}</p> : null}
              {focusNote.source ? <p>Sumber: {SOURCE_LABEL[focusNote.source]}</p> : null}
              {focusNote.updatedByName ? (
                <p className="text-muted-foreground">Terakhir diubah oleh {focusNote.updatedByName}</p>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-lg bg-red-50 p-3 font-medium text-red-700 dark:bg-red-950 dark:text-red-200">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-3 gap-2">
            {STATUS_ORDER.map((status) => {
              const Icon = STATUS_ICON[status];
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => chooseStatus(status)}
                  disabled={!current}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-sm font-semibold leading-tight outline-none focus-visible:ring-[3px] disabled:opacity-50",
                    STATUS_BUTTON_CLASS[status],
                  )}
                >
                  <Icon className="size-6" aria-hidden />
                  {STATUS_LABEL[status]}
                </button>
              );
            })}
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Catatan (tidak wajib), mis. nama tamu</span>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value.slice(0, NOTE_MAX))}
              rows={2}
              maxLength={NOTE_MAX}
              className="min-h-12 rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </label>
        </section>
      ) : null}

      {pending ? (
        <ConfirmDialog
          title={
            pending.force
              ? pending.bookedDates.length > 0
                ? alreadyBookedMessage(pending.bookedDates)
                : "Ada tanggal yang sudah dipesan. Tetap ganti?"
              : confirmMessage(dates, pending.status, currentYear)
          }
          danger={pending.force}
          busy={saving}
          confirmLabel={pending.force ? "Tetap ganti" : "Ya, simpan"}
          onConfirm={() => void confirm()}
          onCancel={() => setPending(null)}
        >
          {pending.status === "booked" && !pending.force ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm text-muted-foreground">
                Sumber booking (tidak wajib)
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {SOURCE_ORDER.map((source) => {
                  const chosen = pending.source === source;
                  return (
                    <button
                      key={source}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() =>
                        setPending({ ...pending, source: chosen ? null : source })
                      }
                      className={cn(
                        "h-12 rounded-lg border-2 px-1 text-sm font-semibold",
                        chosen ? "border-red-600 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200" : "border-border",
                      )}
                    >
                      {SOURCE_LABEL[source]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
          {pending.status !== "available" && noteText.trim() && !pending.force ? (
            <p className="text-sm text-muted-foreground">
              Catatan: <span className="break-words text-foreground">{noteText.trim()}</span>
            </p>
          ) : null}
          {pending.status === "available" && !pending.force ? (
            <p className="text-sm text-muted-foreground">Catatan tanggal ini ikut dihapus.</p>
          ) : null}
        </ConfirmDialog>
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-neutral-900 px-4 py-3 text-white shadow-xl"
        >
          <span className="font-medium">
            {toast.phase === "saved" && "Tersimpan"}
            {toast.phase === "undoing" && "Membatalkan…"}
            {toast.phase === "undone" && "Dibatalkan. Status kembali seperti semula."}
            {toast.phase === "undo_failed" && toast.message}
          </span>
          <div className="flex items-center gap-1">
            {toast.phase === "saved" || toast.phase === "undo_failed" ? (
              <button
                type="button"
                onClick={() => void undo()}
                className="h-11 rounded-lg px-4 font-semibold text-sky-300 hover:bg-white/10"
              >
                Batalkan
              </button>
            ) : null}
            {toast.phase === "undo_failed" ? (
              <button
                type="button"
                onClick={() => setToast(null)}
                className="flex size-11 items-center justify-center rounded-lg hover:bg-white/10"
                aria-label="Tutup"
              >
                <X className="size-5" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
