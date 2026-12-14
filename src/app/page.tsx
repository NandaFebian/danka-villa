import { Button } from "@/components/ui/button";

// Placeholder M1. Halaman publik lengkap (dua bahasa, /id & /en) dikerjakan di M4.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Danka Villa
      </h1>
      <p className="max-w-md text-muted-foreground">
        Segera hadir. Website promosi dan kalender ketersediaan villa sedang
        disiapkan.
      </p>
      <Button size="lg" disabled>
        Booking via WhatsApp
      </Button>
    </main>
  );
}
