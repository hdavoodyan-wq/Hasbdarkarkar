import { Buffer } from "node:buffer";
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
  await page.getByRole("button", { name: "تنظیم سربرگ" }).click();
  await d.getByLabel("تیتر سربرگ").fill("تعاونی باغداران نمونه");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#67457d";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#fff";
    g.font = "34px sans-serif";
    g.fillText("ب", 15, 40);
    return c.toDataURL().split(",")[1];
  });
  await d.getByLabel("لوگوی مجموعه").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await expect(d.locator("img")).toBeVisible();
  await d.getByRole("button", { name: "ذخیره سربرگ" }).click();
  await expect(d).toHaveCount(0);
  await page.getByRole("link", { name: "تنظیمات" }).click();
  for (const name of ["امضا", "مهر"]) {
    await page.getByLabel("تصویر " + name).setInputFiles({
      name: "mark.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
    await expect(page.getByAltText("نمونه " + name)).toBeVisible();
  }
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
  await expect(d.locator(".paper-doc")).toContainText("۳۰۰٬۰۰۰");
  await expect(d.locator(".doc-head")).toContainText("تعاونی باغداران نمونه");
  await expect(d.locator(".doc-head img")).toBeVisible();
  await expect(d.getByAltText("مهر مسئول")).toBeVisible();
  await d.getByLabel("نمایش مهر").uncheck();
  await expect(d.getByAltText("مهر مسئول")).toBeHidden();
  for (const size of ["A5", "roll58", "roll80"]) {
    await d.getByLabel("اندازه چاپ").selectOption(size);
    await page.pdf({
      path: info.outputPath(size + ".pdf"),
      preferCSSPageSize: true,
    });
  }
  await d.getByLabel("اندازه چاپ").selectOption("A4");
  const pdf = await page.pdf({
    path: info.outputPath("receipt.pdf"),
    format: "A4",
  });
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  await page.screenshot({ path: info.outputPath("receipt.png") });
  await d.getByRole("button", { name: "بستن" }).click();
  await page.getByText("عملیات بیشتر و خروجی‌ها").click();
  await page.getByRole("button", { name: "چاپ گزارش" }).click();
  await expect(d.locator("tbody tr")).toHaveCount(2);
  await expect(d.locator(".doc-credit")).toContainText("حساب‌یار کارگر");
  await expect(d.locator(".doc-head img")).toBeVisible();
  await page.screenshot({ path: info.outputPath("report.png") });
  await page.pdf({ path: info.outputPath("report.pdf"), format: "A4" });
  await d.getByRole("button", { name: "بستن" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "خروجی اکسل" }).click();
  const download = await downloading;
  const { default: Excel } = await import("exceljs");
  const wb = new Excel.Workbook();
  await wb.xlsx.readFile(await download.path());
  const sheet = wb.getWorksheet("گزارش");
  expect(sheet.getCell("A1").value).toBe("تعاونی باغداران نمونه");
  expect(sheet.getImages()).toHaveLength(1);
  expect(sheet.getCell("A6").value).toContain("حساب‌یار کارگر");
});
