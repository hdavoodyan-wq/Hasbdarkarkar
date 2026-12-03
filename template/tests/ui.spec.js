import { expect, test } from "@playwright/test";
test("Persian mobile layout and offline local persistence", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fa");
  expect(
    await page.locator("html").evaluate((el) => getComputedStyle(el).direction),
  ).toBe("rtl");
  const note = "یادداشت ABC-123 " + "آ".repeat(150);
  await page.getByLabel("متن یادداشت").fill(note);
  await context.setOffline(true);
  await page.getByRole("button").click();
  await expect(page.getByRole("status")).toHaveText("ذخیره شد");
  await context.setOffline(false);
  await page.reload();
  await expect(page.locator("#saved")).toHaveText(note);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
