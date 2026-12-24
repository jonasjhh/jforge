import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });

test("serves the health check", async ({ request }) => {
  const response = await request.get("/api/raci/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ module: "raci", status: "ok" });
});

test("tells when nobody has the code", async ({ page }) => {
  await page.goto("/raci/ZZZZZ");
  await expect(page.getByRole("alert")).toContainText("Fant ingen turnering");
});

test("keeps two scorekeepers' phones the same through a duel", async ({
  page,
  browser,
}) => {
  await page.goto("/raci/");
  await button(page, "Ny turnering").click();
  await expect(page).toHaveURL(/\/raci\/[A-Z0-9]{5}$/);
  const phone = await browser.newContext();
  const other = await phone.newPage();
  await other.goto(page.url());

  await page.getByLabel("Navn").fill("Kari");
  await button(page, "Legg til").click();
  await expect(other.getByRole("listitem")).toHaveText([/Kari/]);
  await other.getByLabel("Navn").fill("Ola");
  await button(other, "Legg til").click();
  await expect(page.getByRole("listitem")).toHaveText([/Kari/, /Ola/]);

  await button(page, "Start turneringen").click();
  await button(other, /^Kari/).click();
  await button(page, /^Ola/).click();
  for (const [name, distance] of [
    ["Kari", "6 m"],
    ["Ola", "7 m"],
  ]) {
    const putt = other.getByRole("group", { name, exact: true });
    await putt.getByRole("button", { name: distance }).click();
    await putt.getByRole("radio", { name: "Treff" }).click();
  }
  await button(other, "Registrer duellen").click();
  await expect(page.getByText("Ola vant duellen")).toBeVisible();
  await page.getByRole("radio", { name: /^Banken/ }).click();
  await button(page, "Registrer valget").click();

  for (const each of [page, other]) {
    await expect(each.getByText("2 av 6")).toBeVisible();
    await expect(each.getByText("3 på Ola")).toBeVisible();
  }
  await other.reload();
  await expect(other.getByText("3 på Ola")).toBeVisible();
  await phone.close();
});

test("lists tournaments behind the PIN and deletes one once its code is typed", async ({
  page,
  browser,
}) => {
  await page.goto("/raci/");
  await button(page, "Ny turnering").click();
  await expect(page).toHaveURL(/\/raci\/[A-Z0-9]{5}$/);
  const code = page.url().slice(-5);
  await page.getByLabel("Navn").fill("Kari");
  await button(page, "Legg til").click();
  const boss = await (await browser.newContext()).newPage();
  await boss.goto("/raci/");

  // The first to come chooses the PIN; a local server run again has it.
  const first = boss.getByLabel("Ny PIN");
  const known = boss.getByLabel("PIN", { exact: true });
  await expect(first.or(known)).toBeVisible();
  if (await first.isVisible()) {
    await first.fill("1234-e2e");
    await boss.getByLabel("Gjenta PIN").fill("1234-e2e");
    await button(boss, "Velg PIN").click();
  } else {
    await known.fill("1234-e2e");
    await button(boss, "Vis").click();
  }
  await expect(button(boss, `Åpne ${code}`)).toContainText("Kari");
  await button(boss, `Slett ${code}`).click();
  await expect(button(boss, "Slett for godt")).toBeDisabled();
  await boss.getByLabel(`Skriv ${code}`).fill(code);
  await button(boss, "Slett for godt").click();

  await expect(button(boss, `Åpne ${code}`)).toHaveCount(0);
  await expect(page.getByRole("alert")).toContainText("er slettet");
  await boss.context().close();
});
