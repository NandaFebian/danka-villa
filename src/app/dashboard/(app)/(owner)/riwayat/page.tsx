import { ArrowRight } from "lucide-react";
import { connection } from "next/server";
import { HistorySkeleton } from "@/components/dashboard/skeletons";

import { MonthNav } from "@/components/owner/month-nav";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { requireOwner } from "@/lib/auth/session";
import { monthOf, todayIn } from "@/lib/calendar/dates";
import { STATUS_LABEL, formatMonthTitle } from "@/lib/calendar/labels";
import { VILLA_TIMEZONE } from "@/lib/config";
import { formatDateRuns, groupHistory, type LogRow } from "@/lib/owner/history";
import { formatDateTime, monthBoundsIso, monthParam, parseMonthParam } from "@/lib/owner/time";
import { createClient } from "@/lib/supabase/server";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Riwayat perubahan status (PRD 9.2 /dashboard/riwayat): villa, tanggal,
// dari → ke, oleh siapa, kapan; filter villa & bulan (bulan saat diubah).

const MAX_ROWS = 3000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function HistoryPage({ searchParams }: PageProps<"/dashboard/riwayat">) {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Riwayat perubahan</h1>
      <SuspenseReveal fallback={<HistorySkeleton />}>
        <History searchParams={searchParams} />
      </SuspenseReveal>
    </section>
  );
}

async function History({ searchParams }: Pick<PageProps<"/dashboard/riwayat">, "searchParams">) {
  await requireOwner();
  await connection();
  const params = await searchParams;
  const today = todayIn(VILLA_TIMEZONE);
  const month = parseMonthParam(params.bulan, monthOf(today));
  const villaFilter = typeof params.villa === "string" && UUID_RE.test(params.villa) ? params.villa : "";

  const supabase = await createClient();
  const { from, to } = monthBoundsIso(month, VILLA_TIMEZONE);
  let logQuery = supabase
    .from("availability_log")
    .select("id, villa_id, date, old_status, new_status, action, changed_by, changed_at")
    .gte("changed_at", from)
    .lt("changed_at", to)
    .order("changed_at", { ascending: false })
    .order("date")
    .limit(MAX_ROWS);
  if (villaFilter) logQuery = logQuery.eq("villa_id", villaFilter);

  const [villasResult, profilesResult, logResult] = await Promise.all([
    supabase.from("villas").select("id, name").order("sort_order").order("name"),
    supabase.from("profiles").select("id, full_name"),
    logQuery,
  ]);
  if (villasResult.error || profilesResult.error || logResult.error) {
    return (
      <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
        Gagal memuat riwayat. Muat ulang halaman ini.
      </p>
    );
  }

  const villaNames = new Map((villasResult.data ?? []).map((v) => [v.id, v.name]));
  const people = new Map((profilesResult.data ?? []).map((p) => [p.id, p.full_name]));
  const logRows = logResult.data ?? [];
  const rows: LogRow[] = logRows.map((row) => ({
    id: row.id,
    villa_id: row.villa_id,
    villa_name: villaNames.get(row.villa_id) ?? "Villa terhapus",
    date: row.date,
    old_status: row.old_status,
    new_status: row.new_status,
    action: row.action,
    changed_by_name: row.changed_by ? (people.get(row.changed_by) ?? "Akun terhapus") : null,
    changed_at: row.changed_at,
  }));
  const entries = groupHistory(rows);
  const currentYear = Number(today.slice(0, 4));

  const hrefFor = (bulan: string) =>
    `/dashboard/riwayat?bulan=${bulan}${villaFilter ? `&villa=${villaFilter}` : ""}`;

  return (
    <>
      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border p-3">
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <Label htmlFor="filter-villa">Villa</Label>
          <select
            id="filter-villa"
            name="villa"
            defaultValue={villaFilter}
            className="h-11 rounded-md border bg-background px-3 text-base"
          >
            <option value="">Semua villa</option>
            {(villasResult.data ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-bulan">Bulan diubah</Label>
          <input
            id="filter-bulan"
            type="month"
            name="bulan"
            defaultValue={monthParam(month)}
            className="h-11 rounded-md border bg-background px-3 text-base"
          />
        </div>
        <Button type="submit" className="h-11 text-base">
          Tampilkan
        </Button>
      </form>

      <MonthNav month={month} hrefFor={hrefFor} />

      {entries.length === 0 ? (
        <p className="text-muted-foreground">Tidak ada perubahan di {formatMonthTitle(month)}.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => (
            <li key={entry.key} className="flex flex-col gap-1.5 rounded-xl border p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="font-semibold">{entry.villaName}</p>
                <p className="text-sm text-muted-foreground">{formatDateTime(entry.changedAt, VILLA_TIMEZONE)}</p>
              </div>
              <p>
                {formatDateRuns(entry.dates, currentYear)}{" "}
                <span className="text-sm text-muted-foreground">({entry.dates.length} malam)</span>
              </p>
              <p className="flex flex-wrap items-center gap-1.5 text-sm">
                {STATUS_LABEL[entry.oldStatus]}
                <ArrowRight aria-label="menjadi" className="size-4" />
                <span className="font-medium">{STATUS_LABEL[entry.newStatus]}</span>
                {entry.action === "undo" ? <span className="text-muted-foreground">(dibatalkan)</span> : null}
              </p>
              <p className="text-sm text-muted-foreground">oleh {entry.changedByName ?? "tidak diketahui"}</p>
            </li>
          ))}
        </ul>
      )}
      {logRows.length === MAX_ROWS ? (
        <p className="text-sm text-muted-foreground">
          Hanya {MAX_ROWS} perubahan terbaru bulan ini yang ditampilkan. Pilih satu villa untuk melihat lebih banyak.
        </p>
      ) : null}
    </>
  );
}
