import { PageSkeleton } from "@/components/dashboard/skeletons";
import { type ReactNode } from "react";

import { requireOwner } from "@/lib/auth/session";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Halaman khusus owner. Pegawai sudah dialihkan oleh proxy; ini pemeriksaan kedua.
export default function OwnerLayout({ children }: { children: ReactNode }) {
  return (
    <SuspenseReveal fallback={<PageSkeleton />}>
      <OwnerGate>{children}</OwnerGate>
    </SuspenseReveal>
  );
}

async function OwnerGate({ children }: { children: ReactNode }) {
  await requireOwner();
  return children;
}
