import { expect, test } from "@playwright/test";

test.describe("OpsPilot End-to-End Workspace", () => {
  test("queries Copilot, inspects citations & traces, and approves a workflow", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Agentic Operations Copilot/i })).toBeVisible();

    await page
      .getByPlaceholder(/Ask about SOPs/i)
      .fill("Escalate missing KYC proof of residence for Adviser ADV-501");
    await page.getByRole("button", { name: /Send/i }).click();

    await expect(page.getByText(/SOP-02/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Approve & Dispatch/i })).toBeVisible();

    await page.getByRole("button", { name: /Approve & Dispatch/i }).click();
    await expect(page.getByText(/completed/i).first()).toBeVisible();
  });

  test("navigates to Documents, Evals, and Living Design System pages", async ({ page }) => {
    await page.goto("/documents");
    await expect(page.getByRole("heading", { name: /Documents & Vector Index/i })).toBeVisible();

    await page.goto("/evals");
    await expect(page.getByRole("heading", { name: /LLM Evals & Observability/i })).toBeVisible();
    await expect(page.getByText(/Eval Pass Rate/i)).toBeVisible();

    await page.goto("/design-system");
    await expect(page.getByRole("heading", { name: /OpsPilot Design System/i })).toBeVisible();
  });
});
