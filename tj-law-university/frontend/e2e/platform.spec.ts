import { expect, test } from "@playwright/test";

const USER = process.env.E2E_USER || "demo_student";
const PASSWORD = process.env.E2E_PASSWORD || "";

async function login(page: import("@playwright/test").Page) {
  test.skip(!PASSWORD, "E2E_PASSWORD муайян нашудааст (python manage.py demo_data --create --password ...)");
  await page.goto("/login");
  await page.getByLabel("Номи корбар ё почта").fill(USER);
  await page.getByLabel("Парол").fill(PASSWORD);
  await page.getByRole("button", { name: "Ворид шудан" }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test("саҳифаи асосӣ ва логотип", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ФАКУЛТЕТИ ЭЛЕКТРОНИИ ҲУҚУҚШИНОСӢ");
  await expect(page.locator("img[alt*='Факултети ҳуқуқшиносии ДМТ']").first()).toBeVisible();
});

test("ҷадвали расмӣ нишон дода мешавад", async ({ page }) => {
  await page.goto("/schedule");
  await expect(page.getByText("Ҷадвали дарсҳо").first()).toBeVisible();
  await expect(page.locator(".slot").first()).toBeVisible();
});

test("воридшавии нодуруст паёми хато медиҳад", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Номи корбар ё почта").fill("nobody");
  await page.getByLabel("Парол").fill("wrong-password-123");
  await page.getByRole("button", { name: "Ворид шудан" }).click();
  await expect(page.locator(".alert.error")).toBeVisible();
});

test("барқароркунии парол ҷавоби якхела медиҳад", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Почтаи электронӣ").fill("nobody@example.tj");
  await page.getByRole("button", { name: "Фиристодан" }).click();
  await expect(page.locator(".alert.success")).toBeVisible();
});

test("воридшавӣ, дарси имрӯза ва профил", async ({ page }) => {
  await login(page);
  await expect(page.getByText("Дарси имрӯза")).toBeVisible();
  await page.goto("/profile");
  await expect(page.getByText("Амният")).toBeVisible();
});

test("ҷустуҷӯи китоб", async ({ page }) => {
  await login(page);
  await page.goto("/library");
  await page.getByRole("searchbox").fill("ҳуқуқ");
  await expect(page.locator(".card").first()).toBeVisible();
});

test("ҷустуҷӯи модда дар қонунгузорӣ", async ({ page }) => {
  await page.goto("/legislation");
  await page.getByRole("tab", { name: "Ҷустуҷӯи модда ва калима" }).click();
  await page.getByRole("searchbox").fill("ҳуқуқ");
  await page.getByRole("button", { name: "Ҷустуҷӯ" }).click();
  await expect(page.locator("main")).toBeVisible();
});

test("дарси забон ва тест", async ({ page }) => {
  await login(page);
  await page.goto("/languages/en");
  await page.getByText("Алифбои англисӣ").first().click();
  await expect(page.getByText("10. Тест")).toBeVisible();
});

test("кор дар ҳолати офлайн", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Service Worker дар Chromium санҷида мешавад");
  await page.goto("/schedule");
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.reload().catch(() => {});
  await expect(page.locator("body")).toContainText(/офлайн|Ҷадвал/i);
  await context.setOffline(false);
});

test("макети мобилӣ менюи поёниро нишон медиҳад", async ({ page, isMobile }) => {
  test.skip(!isMobile, "танҳо барои телефон");
  await page.goto("/");
  await expect(page.locator(".bottom-nav")).toBeVisible();
});
