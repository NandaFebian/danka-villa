import { PageSkeleton } from "@/components/dashboard/skeletons";
import { Suspense, type ReactNode } from "react";

import { requireOwner } from "@/lib/auth/session";

// Halaman khusus owner. Pegawai sudah dialihkan oleh proxy; ini pemeriksaan kedua.
export default function OwnerLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OwnerGate>{children}</OwnerGate>
    </Suspense>
  );
}

async function OwnerGate({ children }: { children: ReactNode }) {
  await requireOwner();
  return children;
}
