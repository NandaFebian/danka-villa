import { SettingsSkeleton } from "@/components/dashboard/skeletons";

import { SettingsForm } from "@/components/owner/settings-form";
import { requireOwner } from "@/lib/auth/session";
import { SITE_URL } from "@/lib/config";
import { DEFAULT_TEMPLATES } from "@/lib/owner/settings-form";
import { createClient } from "@/lib/supabase/server";
import { saveSettings } from "./actions";
import { SuspenseReveal } from "@/components/ui/suspense-reveal";

// Pengaturan website (PRD 9.2): nama website, nomor WA, template ID/EN + pratinjau.
export default function SettingsPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Pengaturan</h1>
      <SuspenseReveal fallback={<SettingsSkeleton />}>
        <SettingsLoader />
      </SuspenseReveal>
    </section>
  );
}

async function SettingsLoader() {
  await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .select("site_name, whatsapp_number, template_id, template_en")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">
        Gagal memuat pengaturan. Muat ulang halaman ini.
      </p>
    );
  }

  const defaults: Record<string, string> = {
    site_name: data?.site_name ?? "",
    whatsapp_number: data?.whatsapp_number ?? "",
    template_id: data?.template_id ?? DEFAULT_TEMPLATES.template_id,
    template_en: data?.template_en ?? DEFAULT_TEMPLATES.template_en,
  };
  return <SettingsForm action={saveSettings} defaults={defaults} siteUrl={SITE_URL} />;
}
