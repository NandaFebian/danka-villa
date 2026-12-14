import { expect, test } from "@playwright/test";

// PRD 9.7, E2E nomor 3: pegawai tidak bisa membuka /dashboard/pengaturan.
// Akun: pegawai contoh dari `npm run seed:users` (password = SEED_USER_PASSWORD).

const email = process.env.E2E_STAFF_EMAIL ?? "pegawai1@example.com";
const password = process.env.E2E_STAFF_PASSWORD ?? process.env.SEED_USER_PASSWORD ?? "";

const OWNER_ONLY = [
  "/dashboard/pengaturan",
  "/dashboard/pegawai",
  "/dashboard/villa",
  "/dashboard/ringkasan",
  "/dashboard/riwayat",
];

test("pegawai dialihkan dari halaman khusus owner", async ({ page }) => {
  test.skip(!password, "Isi SEED_USER_PASSWORD (atau E2E_STAFF_PASSWORD) di .env.local");

  await page.goto("/dashboard/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  for (const path of OWNER_ONLY) {
    await page.goto(path);
    await expect(page, `${path} harus dialihkan`).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Kalender villa" })).toBeVisible();
  }
});

test("tamu tanpa login dialihkan dari dashboard ke halaman login", async ({ page }) => {
  await page.goto("/dashboard/pengaturan");
  await expect(page).toHaveURL(/\/dashboard\/login/);
});
