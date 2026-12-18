import { expect, test, type Page } from "@playwright/test";

// PRD 9.7, E2E untuk M4:
//   1. Tamu memilih tanggal → link WhatsApp berisi data yang benar, klik tercatat.
//   2. Tanggal tidak tersedia tidak bisa dipilih.
//   5. Perubahan dari dashboard tampil di halaman publik ≤ 5 detik tanpa reload.
// Data: `supabase db reset` (seed: villa-danka) + akun contoh `npm run seed:users`.

const VILLA = "/id/villa/villa-danka";
const email = process.env.E2E_STAFF_EMAIL ?? "pegawai1@example.com";
const password = process.env.E2E_STAFF_PASSWORD ?? process.env.SEED_USER_PASSWORD ?? "";

async function openNextMonth(page: Page) {
  await page.goto(VILLA);
  const calendar = page.getByTestId("availability-calendar");
  await expect(calendar.locator("[data-status]").first()).toBeVisible();
  await page.getByRole("button", { name: "Bulan berikutnya" }).click();
  return calendar;
}

/** Tiga hari Tersedia berturut-turut di bulan yang tampil: dua malam + hari check-out. */
async function twoOpenNights(page: Page) {
  const dates = await page
    .locator('[data-date][data-status="available"]:not([disabled])')
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-date")!));
  const day = (d: string) => new Date(`${d}T00:00:00Z`).getTime() / 86_400_000;
  for (let i = 0; i + 2 < dates.length; i++) {
    if (day(dates[i + 1]) - day(dates[i]) === 1 && day(dates[i + 2]) - day(dates[i + 1]) === 1) {
      return { checkIn: dates[i], checkOut: dates[i + 2] };
    }
  }
  throw new Error("Tidak ada dua malam kosong berturut-turut");
}

test("tamu memilih tanggal dan link WhatsApp berisi data yang benar", async ({ page }) => {
  await openNextMonth(page);
  const { checkIn, checkOut } = await twoOpenNights(page);

  await page.locator(`[data-date="${checkIn}"]`).click();
  await page.locator(`[data-date="${checkOut}"]`).click();
  await page.getByLabel("Jumlah tamu").fill("2");

  await expect(page.getByTestId("price-estimate")).toContainText("2 malam");
  const link = page.getByRole("link", { name: /Booking via WhatsApp/ });
  const href = (await link.getAttribute("href"))!;
  expect(href).toMatch(/^https:\/\/wa\.me\/62\d+\?text=/);
  const text = new URL(href).searchParams.get("text")!;
  expect(text).toContain("Danka Romantic Villa");
  expect(text).toContain("2 malam");
  expect(text).toContain("Jumlah tamu: 2");
  expect(text).toMatch(/Rp[\d.]+/);
  expect(text).toContain("/id/villa/villa-danka");

  // Klik tercatat lewat RPC log_wa_click (tanpa menunggu WhatsApp terbuka).
  const logged = page.waitForRequest((r) => r.url().includes("/rest/v1/rpc/log_wa_click"));
  await page.context().route("https://wa.me/**", (route) => route.abort());
  await link.click();
  const request = await logged;
  expect(request.postDataJSON()).toMatchObject({ p_lang: "id", p_has_dates: true });
});

test("tanggal tidak tersedia tidak bisa dipilih", async ({ page }) => {
  await page.goto(VILLA);
  const calendar = page.getByTestId("availability-calendar");
  await expect(calendar.locator("[data-status]").first()).toBeVisible();
  // Tanggal kemarin selalu tidak bisa dipilih; tanggal Sudah Dipesan / Tidak Tersedia juga.
  for (let i = 0; i < 12; i++) {
    const taken = calendar.locator('[data-status="booked"], [data-status="blocked"]');
    if ((await taken.count()) > 0) {
      await expect(taken.first()).toBeDisabled();
      return;
    }
    await page.getByRole("button", { name: "Bulan berikutnya" }).click();
  }
  test.skip(true, "Seed belum punya tanggal terisi; ubah satu tanggal di dashboard dulu");
});

test("perubahan dari dashboard tampil ≤ 5 detik tanpa reload", async ({ browser }) => {
  test.skip(!password, "Isi SEED_USER_PASSWORD (atau E2E_STAFF_PASSWORD) di .env.local");

  const guest = await (await browser.newContext()).newPage();
  await openNextMonth(guest);
  const { checkIn: date } = await twoOpenNights(guest);
  let reloaded = false;
  guest.on("framenavigated", (frame) => {
    if (frame === guest.mainFrame()) reloaded = true;
  });

  const staff = await (await browser.newContext()).newPage();
  await staff.goto("/dashboard/login");
  await staff.getByLabel("Email").fill(email);
  await staff.getByLabel("Password").fill(password);
  await staff.getByRole("button", { name: "Masuk" }).click();
  await expect(staff).toHaveURL(/\/dashboard$/);
  await staff.getByRole("button", { name: "Bulan berikutnya" }).click();
  const cell = staff.locator(`[data-date="${date}"]`);
  await cell.click();
  await cell.click();
  await staff.getByRole("button", { name: "Tidak Tersedia" }).click();
  await staff.getByRole("button", { name: "Ya, simpan" }).click();
  await expect(staff.getByText("Tersimpan")).toBeVisible();

  await expect(guest.locator(`[data-date="${date}"]`)).toHaveAttribute("data-status", "blocked", {
    timeout: 5_000,
  });
  expect(reloaded).toBe(false);

  // Rapikan: kembalikan seperti semula.
  await staff.getByRole("button", { name: "Batalkan" }).click();
  await expect(staff.getByText(/Dibatalkan/)).toBeVisible();
});

test("kalender dua bulan di desktop, satu bulan di HP", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(VILLA);
  const months = page.getByTestId("calendar-month");
  await expect(months).toHaveCount(2);
  await expect(months.nth(1)).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(months.nth(0)).toBeVisible();
  await expect(months.nth(1)).toBeHidden();
});
