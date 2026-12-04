import { test, expect } from "@playwright/test";
test("create, switch and persist books and theme", async ({ page }) => {
  await page.goto("/");
  await page.getByText("ساخت اولین دفتر").click();
  await page.getByLabel("نام دفتر").fill("باغ حسین");
  await page.getByRole("button", { name: "ساخت دفتر", exact: true }).click();
  await expect(page.locator(".hero h2")).toHaveText("باغ حسین");
  await page.getByRole("link", { name: "دفترها", exact: true }).click();
  await page.getByRole("button", { name: "دفتر جدید" }).click();
  await page.getByLabel("نام دفتر").fill("دفتر دوم");
  await page.getByRole("button", { name: "ساخت دفتر", exact: true }).click();
  await page.getByRole("button", { name: /باغ حسین/ }).click();
  await expect(page.locator(".hero h2")).toHaveText("باغ حسین");
  await page.reload();
  await expect(page.locator(".hero h2")).toHaveText("باغ حسین");
  await page.getByRole("link", { name: "تنظیمات" }).click();
  await page.getByLabel("حالت نمایش").selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
test("installed preview can reopen offline and create a notebook", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((r) =>
        navigator.serviceWorker.addEventListener("controllerchange", r, {
          once: true,
        }),
      );
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByText("ساخت اولین دفتر").click();
  await page.getByLabel("نام دفتر").fill("کارگاه آفلاین");
  await page.getByRole("button", { name: "ساخت دفتر", exact: true }).click();
  await expect(page.locator(".hero h2")).toHaveText("کارگاه آفلاین");
});
