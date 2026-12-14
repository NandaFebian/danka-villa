import { expect, test } from "@playwright/test";

// PRD 9.7, E2E nomor 5: tamu tanpa login bisa membuka semua halaman publik
// dan menekan tombol booking, tanpa dialihkan ke halaman login.
// Ditambah (M6): villa yang tidak ada mendapat status 404 sungguhan.

const PUBLIC_PAGES = [
  "/id",
  "/en",
  "/id/villa",
  "/en/villa",
  "/id/villa/villa-kenanga",
  "/en/villa/villa-kenanga",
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
  await page.goto("/id/villa/villa-kenanga");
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
  expect(await sitemap.text()).toContain("/id/villa/villa-kenanga");
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /dashboard");
});
