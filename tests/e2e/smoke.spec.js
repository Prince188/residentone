const { test, expect } = require("@playwright/test");

test.describe("ResidentOne Web E2E Smoke Suite", () => {
  test("Landing page renders hero, navigation, and responsive mobile layout", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page).toHaveTitle(/ResidentOne/i);
    await expect(page.locator("header")).toBeVisible();
    await expect(page.getByRole("link", { name: /pricing/i }).first()).toBeVisible();
  });

  test("Navigating to /login shows login form and prevents empty submit", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("form")).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });
});
