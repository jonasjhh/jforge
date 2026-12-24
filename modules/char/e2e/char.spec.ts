import { expect, test } from "@playwright/test";

test("reads a character and sees its stats follow its gear", async ({
  page,
}) => {
  await page.goto("/char/");
  await page.getByRole("tab", { name: "Characters" }).click();
  await page.getByRole("button", { name: /^Aldric / }).click();

  const attack = page
    .getByRole("table", { name: "Stats" })
    .getByRole("row", { name: /Attack/ });
  // Phalanx hero with the Phalanx's Pike (+3): 18 attack, 21.
  await expect(attack).toContainText("18");
  await expect(attack).toContainText("21");
});

test("follows a class to a skill and back to who knows it", async ({
  page,
}) => {
  await page.goto("/char/");
  await page.getByRole("button", { name: /^Sage / }).click();
  const first = page
    .getByRole("list", { name: "Skills" })
    .getByRole("button")
    .first();

  await first.click();

  await expect(page.getByRole("tab", { name: "Skills" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("list", { name: "Known by" })).toContainText(
    "Sage",
  );
});

test("shows the class paths and what one game uses", async ({ page }) => {
  await page.goto("/char/");
  await page.getByRole("tab", { name: "Paths" }).click();
  const table = page.getByRole("table", { name: "Class paths" });
  await expect(table).toContainText("Guard");
  // The Monk comes from the Guard and the Duelist: a row under each.
  await expect(table.getByRole("button", { name: /^Monk/ })).toHaveCount(2);

  await expect(table).toContainText("Thief");

  await page.getByRole("radio", { name: "JRPG" }).click();

  // The Thief is not in jrpg; the Enchanter is, and leads to the Necromancer.
  await expect(table).not.toContainText("Thief");
  await expect(table).toContainText("Necromancer");
});
