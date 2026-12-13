import { defineConfig, devices } from "@playwright/test";

// Тестҳои e2e бар зидди системаи пурра (docker compose up) иҷро мешаванд:
//   E2E_BASE_URL=http://localhost E2E_USER=demo_student E2E_PASSWORD=... npx playwright test
export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: process.env.E2E_BASE_URL || "http://localhost:3000", trace: "retain-on-failure", locale: "tg-TJ" },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "desktop-firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "iphone", use: { ...devices["iPhone 14"] } },
    { name: "android", use: { ...devices["Pixel 7"] } },
    { name: "ipad", use: { ...devices["iPad (gen 7)"] } },
  ],
});
