import { expect, test } from "@playwright/test";

test.describe("OpsPilot End-to-End Workspace", () => {
  test("runs guided demo, verifies citations & trace, and approves an action", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /AI Company Handbook/i })).toBeVisible();

    await page.getByRole("button", { name: /Try 1-Click Demo/i }).click();

    await expect(page.getByText(/HB-0/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Approve & Dispatch/i })).toBeVisible();

    await page.getByRole("button", { name: /Approve & Dispatch/i }).click();
    await expect(page.getByText(/completed/i).first()).toBeVisible();
  });

  test("navigates to Knowledge Base, AI Quality Tests, and Design System pages", async ({ page }) => {
    await page.goto("/documents");
    await expect(page.getByRole("heading", { name: /Company Knowledge Base/i })).toBeVisible();

    await page.goto("/evals");
    await expect(page.getByRole("heading", { name: /AI Quality Tests/i })).toBeVisible();
    await expect(page.getByText(/Eval Pass Rate/i)).toBeVisible();

    await page.goto("/design-system");
    await expect(page.getByRole("heading", { name: /OpsPilot Design System/i })).toBeVisible();
  });
});
