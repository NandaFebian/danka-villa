import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { addMonths, type YearMonth } from "@/lib/calendar/dates";
import { formatMonthTitle } from "@/lib/calendar/labels";
import { monthParam } from "@/lib/owner/time";
import { cn } from "@/lib/utils";

/** Bulan sebelumnya / berikutnya untuk riwayat & ringkasan. */
export function MonthNav({
  month,
  hrefFor,
}: {
  month: YearMonth;
  hrefFor: (bulan: string) => string;
}) {
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const button = cn(buttonVariants({ variant: "outline", size: "icon" }), "size-11");
  return (
    <div className="flex items-center justify-between gap-2">
      <Link href={hrefFor(monthParam(prev))} className={button} aria-label={`Bulan sebelumnya, ${formatMonthTitle(prev)}`}>
        <ChevronLeft aria-hidden />
      </Link>
      <p className="text-lg font-semibold">{formatMonthTitle(month)}</p>
      <Link href={hrefFor(monthParam(next))} className={button} aria-label={`Bulan berikutnya, ${formatMonthTitle(next)}`}>
        <ChevronRight aria-hidden />
      </Link>
    </div>
  );
}
