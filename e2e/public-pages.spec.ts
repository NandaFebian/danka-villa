import { expect, test } from "@playwright/test";

// PRD 9.7, E2E nomor 5: tamu tanpa login bisa membuka semua halaman publik
// dan menekan tombol booking, tanpa dialihkan ke halaman login.
// Ditambah (M6): villa yang tidak ada mendapat status 404 sungguhan.

const PUBLIC_PAGES = [
  "/id",
  "/en",
  "/id/villa",
  "/en/villa",
  "/id/villa/villa-danka",
  "/en/villa/villa-danka",
  "/id/villa/villa-danka-2",
  "/en/villa/villa-danka-3",
  "/id/villa/villa-dankalih",
  "/en/villa/villa-dankalih",
  "/id/paket",
  "/en/paket",
  "/id/faq",
  "/en/faq",
  "/id/privasi",
  "/en/privasi",
];

test("semua halaman publik terbuka tanpa login", async ({ page }) => {
  for (const path of PUBLIC_PAGES) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    expect(page.url(), path).not.toContain("/dashboard");
    await expect(page.locator("main#konten")).toBeVisible();
  }
});

test("tamu tanpa login bisa menekan tombol booking", async ({ page }) => {
  await page.goto("/id/villa/villa-danka");
  await page.context().route("https://wa.me/**", (route) => route.abort());
  const link = page.getByRole("link", { name: /Booking via WhatsApp/ });
  await expect(link).toBeVisible();
  const href = (await link.getAttribute("href"))!;
  expect(href).toMatch(/^https:\/\/wa\.me\/62\d+\?text=/);
  await link.click();
  expect(page.url()).not.toContain("/dashboard");
});

test("villa yang tidak ada mendapat status 404", async ({ page }) => {
  const response = await page.goto("/id/villa/villa-tidak-ada");
  expect(response?.status()).toBe(404);
});

test("sitemap dan robots tersedia", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const sitemapText = await sitemap.text();
  for (const slug of ["villa-danka", "villa-danka-2", "villa-danka-3", "villa-dankalih"]) {
    expect(sitemapText).toContain(`/id/villa/${slug}<`);
  }
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /dashboard");
});

test("URL situs lama dialihkan permanen ke halaman baru", async ({ request }) => {
  const cases: [string, string][] = [
    ["/romantic-villa", "/en/villa/villa-danka"],
    ["/family-villa", "/en/villa/villa-dankalih"],
    ["/honeymoon-package", "/en/paket#honeymoon"],
    ["/contact", "/en#lokasi"],
  ];
  for (const [from, to] of cases) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    const location = new URL(response.headers().location, "http://localhost");
    expect(location.pathname + location.hash, from).toBe(to);
  }
  // Versi dengan garis miring di akhir (format WordPress) tetap sampai tujuan.
  const response = await request.get("/romantic-villa/");
  expect(response.url()).toMatch(/\/en\/villa\/villa-danka$/);
});

test("detail villa menampilkan fasilitas sebagai kartu", async ({ page }) => {
  await page.goto("/id/villa/villa-danka");
  const section = page.locator("section", { has: page.locator("#fasilitas") });
  await expect(section.getByTestId("amenity-card").first()).toBeVisible();
});

test("beranda tetap punya semua bagian dan paket tampil sebagai daftar", async ({ page }) => {
  await page.goto("/id");
  for (const id of ["villas", "lokasi", "ulasan", "paket-judul"]) await expect(page.locator(`#${id}`)).toBeAttached();
  await expect(page.getByTestId("package-row").first()).toBeVisible();
});
