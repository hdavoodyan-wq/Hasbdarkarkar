import { test, expect } from "@playwright/test";
test("post wages and payment, inspect receipt and download actual workbook", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByText("ساخت اولین دفتر").click();
  await page.getByLabel("نام دفتر").fill("باغ آزمایشی");
  await page.getByRole("button", { name: "ساخت دفتر", exact: true }).click();
  await expect(page.locator(".hero h2")).toHaveText("باغ آزمایشی");
  await page.getByRole("link", { name: "افراد و پروژه‌ها" }).click();
  await page.getByRole("button", { name: "افزودن کارگر" }).click();
  const d = page.locator("dialog[open]");
  await d.getByLabel("نام", { exact: true }).fill("علی محمدی");
  await d.getByRole("button", { name: "ذخیره" }).click();
  await expect(d).toHaveCount(0);
  await page.getByRole("link", { name: "حساب و گزارش" }).click();
  page.on("dialog", (msg) => msg.accept());
  await page.getByRole("button", { name: "کارکرد", exact: true }).click();
  await d.getByLabel("نرخ روزانه (تومان)").fill("۵۰۰۰۰۰");
  await d.getByRole("button", { name: "بررسی و ثبت" }).click();
  await expect(d).toHaveCount(0);
  await page.getByRole("button", { name: "پرداخت", exact: true }).click();
  await d.getByLabel("مبلغ (تومان)").fill("۲۰۰۰۰۰");
  await d.getByRole("button", { name: "بررسی و ثبت" }).click();
  await expect(d).toHaveCount(0);
  await page.reload();
  await page.locator(".shelf .row").first().click();
  await d.getByRole("button", { name: "نمایش رسید" }).click();
  await expect(d.locator("pre")).toContainText("۳۰۰٬۰۰۰");
  const pdf = await page.pdf({
    path: info.outputPath("receipt.pdf"),
    format: "A4",
  });
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await page.screenshot({ path: info.outputPath("receipt.png") });
  await d.getByRole("button", { name: "بستن" }).click();
  await page.getByText("عملیات بیشتر و خروجی‌ها").click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "خروجی اکسل" }).click();
  const download = await downloading;
  const { default: Excel } = await import("exceljs");
  const wb = new Excel.Workbook();
  await wb.xlsx.readFile(await download.path());
  expect(wb.getWorksheet("گزارش").rowCount).toBe(3);
});
