import { MessageCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/** Ikon chat untuk tombol WhatsApp (lucide tidak punya logo merek). */
export function WhatsappIcon({ className }: { className?: string }) {
  return <MessageCircle className={cn("size-5", className)} aria-hidden />;
}
