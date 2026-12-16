/** Tanda merek: siluet atap pelana villa dengan pintu. Mengikuti warna teks. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className} fill="none">
      <path d="M3 15 16 4l13 11" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 13.5V28h18V13.5" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M13 28v-7.5a3 3 0 0 1 6 0V28" fill="currentColor" />
    </svg>
  );
}
