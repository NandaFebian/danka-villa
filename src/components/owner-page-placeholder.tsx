// Penanda halaman menu owner yang isinya dikerjakan di M5.
export function OwnerPagePlaceholder({ title }: { title: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">Halaman ini sedang disiapkan.</p>
    </section>
  );
}
