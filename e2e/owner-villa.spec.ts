import { expect, test } from "@playwright/test";

// Kriteria M5 (PRD 10): owner menambah villa baru sampai tampil di website
// tanpa menyentuh kode; foto dikompres sebelum diunggah.
// Akun: owner contoh dari `npm run seed:users` (password = SEED_USER_PASSWORD).

const email = process.env.E2E_OWNER_EMAIL ?? "owner@example.com";
const password = process.env.E2E_OWNER_PASSWORD ?? process.env.SEED_USER_PASSWORD ?? "";

test("owner menambah villa, mengunggah foto, dan villa tampil di website", async ({ page }) => {
  test.skip(!password, "Isi SEED_USER_PASSWORD (atau E2E_OWNER_PASSWORD) di .env.local");

  const name = `Villa Uji ${Date.now()}`;
  const slug = name.toLowerCase().replace(/\s+/g, "-");

  await page.goto("/dashboard/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/dashboard/villa/baru");
  await page.getByLabel("Nama villa").fill(name);
  await page.getByLabel("Harga biasa per malam (Rp)").fill("1.250.000");
  await page.getByLabel("Deskripsi (Indonesia)").fill("Villa untuk uji otomatis.");
  await page.getByRole("button", { name: "Simpan villa" }).click();
  await expect(page).toHaveURL(/\/dashboard\/villa\/[0-9a-f-]{36}\?baru=1$/);

  // Foto 2400×1600 → dikecilkan & dijadikan WebP di browser sebelum diunggah.
  await page.getByLabel("Pilih foto").setInputFiles("e2e/fixtures/foto-contoh.jpg");
  await expect(page.getByRole("heading", { name: "Foto (1)" })).toBeVisible({ timeout: 20_000 });
  const src = await page.locator("ul img").first().getAttribute("src");
  expect(src).toMatch(/\.webp$/);
  const uploaded = await page.request.get(src!);
  expect(uploaded.ok()).toBe(true);
  expect(Number(uploaded.headers()["content-length"])).toBeLessThan(1_500_000);

  await page.getByLabel("Tampilkan villa ini di website").check();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByText("Tersimpan. Villa tampil di website.")).toBeVisible();

  await page.goto(`/id/villa/${slug}`);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
});
