import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/config";
import { listVillaSitemapEntries } from "@/lib/public-data";
import { buildSitemap } from "@/lib/seo";

// /sitemap.xml (PRD 6, M6): halaman publik dua bahasa + villa aktif.
// Dibuat per permintaan supaya villa baru/ dinonaktifkan langsung ikut.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let villas: Awaited<ReturnType<typeof listVillaSitemapEntries>> = [];
  try {
    villas = await listVillaSitemapEntries();
  } catch {
    // Database tidak terjangkau: tetap kirim halaman statis daripada error.
  }
  return buildSitemap(SITE_URL, villas);
}
