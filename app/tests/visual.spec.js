import { test, expect } from "@playwright/test";
for (const width of [360, 768, 1280]) {
  test("layout at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByText("ساخت اولین دفتر")).toBeEnabled();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({
      path: info.outputPath("layout.png"),
      fullPage: true,
    });
  });
}
