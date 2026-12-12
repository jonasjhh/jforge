import { expect, test } from "@playwright/test";

test("serves the health check", async ({ request }) => {
  const response = await request.get("/api/locomotion/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({
    module: "locomotion",
    status: "ok",
  });
});

test("serves the app for any path inside the module", async ({ page }) => {
  await page.goto("/locomotion/some/deep/link");
  await expect(page.getByRole("radiogroup", { name: "Speed" })).toBeVisible();
});

test("plays level 1 to a crash with the switches left alone", async ({
  page,
}) => {
  await page.goto("/locomotion/");
  await page.getByRole("radio", { name: "Fast" }).click();
  await page.getByRole("button", { name: "1. Two stations" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Crash" })).toBeVisible({
    timeout: 15_000,
  });
});
