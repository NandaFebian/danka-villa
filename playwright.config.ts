import { defineConfig, devices } from "@playwright/test";

// Uji end-to-end (PRD 9.7). Butuh Supabase lokal yang sudah di-reset dan
// akun contoh dari `npm run seed:users` (lihat README, bagian Tes).
try {
  process.loadEnvFile(".env.local");
} catch {
  // Tanpa .env.local: env diambil dari lingkungan (mis. CI).
}

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: "retain-on-failure",
    locale: "id-ID",
  },
  projects: [
    {
      // Layar HP lebar 360px (PRD 9.6).
      name: "hp-360",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
