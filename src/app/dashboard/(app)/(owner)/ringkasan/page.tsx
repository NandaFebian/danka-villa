import { connection } from "next/server";
import { SummarySkeleton } from "@/components/dashboard/skeletons";

import { MonthNav } from "@/components/owner/month-nav";
import { requireOwner } from "@/lib/auth/session";
import { firstDayOfMonth, monthOf, todayIn } from "@/lib/calendar/dates";
import { SOURCE_LABEL } from "@/lib/calendar/labels";
import { VILLA_TIMEZONE } from "@/lib/config";
import { toMonthSummary, type VillaSummary } from "@/lib/owner/summary";
import { parseMonthParam } from "@/lib/owner/time";
import { createClient } from "@/lib/supabase/server";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Ringkasan bulanan (PRD 9.2 /dashboard/ringkasan): per villa, malam Sudah
// Dipesan (total & per sumber) dan klik WhatsApp. Dihitung di database
// (`get_monthly_summary`) agar sama persis dengan kalender & wa_clicks.

export default function SummaryPage({ searchParams }: PageProps<"/dashboard/ringkasan">) {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Ringkasan bulanan</h1>
      <SuspenseReveal fallback={<SummarySkeleton />}>
        <Summary searchParams={searchParams} />
      </SuspenseReveal>
    </section>
  );
}

function SourceLines({ bySource }: { bySource: VillaSummary["bySource"] }) {
  const items = [
    { label: SOURCE_LABEL.direct, value: bySource.direct },
    { label: SOURCE_LABEL.ota, value: bySource.ota },
    { label: SOURCE_LABEL.other, value: bySource.other },
    { label: "Tanpa sumber", value: bySource.none },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
      {items.map((item) => (
        <div key={item.label} className="flex justify-between gap-2">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="font-medium tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Big({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

async function Summary({ searchParams }: Pick<PageProps<"/dashboard/ringkasan">, "searchParams">) {
  await requireOwner();
  await connection();
  const params = await searchParams;
  const month = parseMonthParam(params.bulan, monthOf(todayIn(VILLA_TIMEZONE)));

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_monthly_summary", {
    p_month: firstDayOfMonth(month),
    p_tz: VILLA_TIMEZONE,
  });
  if (error) {
    console.error("Ringkasan gagal dimuat", error);
    return (
      <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
        Gagal memuat ringkasan. Muat ulang halaman ini.
      </p>
    );
  }

  const summary = toMonthSummary(data ?? []);
  return (
    <>
      <MonthNav month={month} hrefFor={(bulan) => `/dashboard/ringkasan?bulan=${bulan}`} />

      <section className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4" aria-label="Total semua villa">
        <h2 className="font-semibold">Semua villa</h2>
        <div className="flex flex-wrap gap-6">
          <Big value={summary.totals.bookedNights} label="malam Sudah Dipesan" />
          <Big value={summary.totals.waClicks} label="klik WhatsApp" />
        </div>
        <SourceLines bySource={summary.totals.bySource} />
        {summary.generalClicks > 0 ? (
          <p className="text-sm text-muted-foreground">
            Termasuk {summary.generalClicks} klik dari tombol WhatsApp umum (tidak terkait villa).
          </p>
        ) : null}
      </section>

      {summary.villas.length === 0 ? (
        <p className="text-muted-foreground">Belum ada villa.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {summary.villas.map((villa) => (
            <li key={villa.villaId} className="flex flex-col gap-3 rounded-xl border p-4">
              <div>
                <h2 className="font-semibold">{villa.villaName}</h2>
                {villa.isActive ? null : <p className="text-sm text-muted-foreground">Tidak tampil di website</p>}
              </div>
              <div className="flex flex-wrap gap-6">
                <Big value={villa.bookedNights} label="malam Sudah Dipesan" />
                <Big value={villa.waClicks} label="klik WhatsApp" />
              </div>
              <SourceLines bySource={villa.bySource} />
              <p className="text-sm text-muted-foreground">
                {villa.waClicksWithDates} dari {villa.waClicks} klik sudah memilih tanggal.
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">
        Malam dihitung dari kalender (status Sudah Dipesan pada malam di bulan ini). Klik dihitung menurut waktu
        klik di zona {VILLA_TIMEZONE}.
      </p>
    </>
  );
}
