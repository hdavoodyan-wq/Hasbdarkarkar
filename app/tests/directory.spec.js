import { test, expect } from "@playwright/test";
test("book-scoped worker can be found, archived and restored after reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("ساخت اولین دفتر").click();
  await page.getByLabel("نام دفتر").fill("باغ حسین");
  await page.getByRole("button", { name: "ساخت دفتر", exact: true }).click();
  await expect(page.locator(".hero h2")).toHaveText("باغ حسین");
  await page.getByRole("link", { name: "افراد و پروژه‌ها" }).click();
  await page.getByRole("button", { name: "افزودن کارگر" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("نام", { exact: true }).fill("علی کریمی");
  await dialog.getByLabel("شماره همراه").fill("۰۹۱۲۱۲۳۴۵۶۷");
  await dialog.getByRole("button", { name: "ذخیره" }).click();
  await page.getByRole("searchbox").fill("علي");
  await page.getByRole("button", { name: /علی کریمی/ }).click();
  page.once("dialog", (d) => d.accept());
  await dialog.getByRole("button", { name: "بایگانی کردن" }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "بایگانی", exact: true }).click();
  await page.getByRole("button", { name: /علی کریمی/ }).click();
  page.once("dialog", (d) => d.accept());
  await dialog.getByRole("button", { name: "بازگرداندن از بایگانی" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "نمایش فعال‌ها" }).click();
  await expect(page.getByRole("button", { name: /علی کریمی/ })).toBeVisible();
});
test("mobile directory with 1000 workers renders a limited page and searches names and codes", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByText("ساخت اولین دفتر").click();
  await page.getByLabel("نام دفتر").fill("دفتر آزمایشی");
  await page.getByRole("button", { name: "ساخت دفتر", exact: true }).click();
  await expect(page.locator(".hero h2")).toHaveText("دفتر آزمایشی");
  await page.evaluate(async () => {
    const db = await new Promise((ok) => {
      const r = indexedDB.open("hesabyar-preview-v1");
      r.onsuccess = () => ok(r.result);
    });
    const book = await new Promise((ok) => {
      const r = db.transaction("books").objectStore("books").getAllKeys();
      r.onsuccess = () => ok(r.result[0]);
    });
    await new Promise((ok) => {
      const tx = db.transaction("directory", "readwrite");
      const store = tx.objectStore("directory");
      for (let i = 1; i <= 1000; i++) {
        const personId = "test-person-" + i;
        store.add({
          id: personId,
          scope: "person",
          type: "person",
          name: "کارگر آزمایشی " + i,
          version: 1,
        });
        store.add({
          id: "role-" + i,
          personId,
          scope: book,
          type: "worker",
          code: String(i),
          archived: false,
          version: 1,
        });
      }
      tx.oncomplete = ok;
    });
    db.close();
  });
  await page.getByRole("link", { name: "افراد و پروژه‌ها" }).click();
  await expect(page.locator(".shelf .row")).toHaveCount(40);
  await page.getByRole("searchbox").fill("۱۰۰۰");
  await expect(page.locator(".shelf .row")).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("directory-mobile.png") });
});
