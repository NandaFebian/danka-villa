import type { Metadata } from "next";

import "../globals.css";
import { fontClassName } from "../fonts";

// Root layout dashboard (owner & pegawai). Selalu Bahasa Indonesia (PRD 9.1).
// Halaman publik punya root layout sendiri di `app/[lang]`.
export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default function DashboardRootLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <html lang="id" className={`${fontClassName} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
