import { expect, test, type Page } from "@playwright/test";

// PRD 9.7, E2E nomor 4: pegawai menekan Batalkan → status kembali seperti semula.
// Akun: pegawai contoh dari `npm run seed:users` (password = SEED_USER_PASSWORD).

const email = process.env.E2E_STAFF_EMAIL ?? "pegawai1@example.com";
const password = process.env.E2E_STAFF_PASSWORD ?? process.env.SEED_USER_PASSWORD ?? "";

async function login(page: Page) {
  await page.goto("/dashboard/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("pegawai menekan Batalkan dan status kembali seperti semula", async ({ page }) => {
  test.skip(!password, "Isi SEED_USER_PASSWORD (atau E2E_STAFF_PASSWORD) di .env.local");

  await login(page);
  await expect(page.getByRole("heading", { name: "Kalender villa" })).toBeVisible();

  // Bulan depan, supaya tanggalnya pasti bisa diubah.
  await page.getByRole("button", { name: "Bulan berikutnya" }).click();
  const available = page.locator('[data-date][data-status="available"]:not([disabled])');
  await expect(available.first()).toBeVisible();
  const date = await available.nth(9).getAttribute("data-date");
  expect(date).toBeTruthy();
  const cell = page.locator(`[data-date="${date}"]`);

  await cell.click();
  await cell.click(); // ketuk dua kali = satu tanggal
  await page.getByRole("button", { name: "Tidak Tersedia" }).click();
  await page.getByRole("button", { name: "Ya, simpan" }).click();

  await expect(page.getByText("Tersimpan")).toBeVisible();
  await expect(cell).toHaveAttribute("data-status", "blocked");

  await page.getByRole("button", { name: "Batalkan" }).click();
  await expect(page.getByText(/Dibatalkan/)).toBeVisible();
  await expect(cell).toHaveAttribute("data-status", "available");

  // Tersimpan di database, bukan hanya di layar.
  await page.reload();
  await page.getByRole("button", { name: "Bulan berikutnya" }).click();
  await expect(page.locator(`[data-date="${date}"]`)).toHaveAttribute("data-status", "available");
});

test("layar kalender muat di lebar 360px tanpa geser ke samping", async ({ page }) => {
  test.skip(!password, "Isi SEED_USER_PASSWORD (atau E2E_STAFF_PASSWORD) di .env.local");

  await login(page);
  await expect(page.locator("[data-date]").first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await page.locator('[data-date][data-status]:not([disabled])').nth(5).click();
  for (const name of ["Tersedia", "Sudah Dipesan", "Tidak Tersedia"]) {
    const box = await page.getByRole("button", { name, exact: true }).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(56);
  }
});
