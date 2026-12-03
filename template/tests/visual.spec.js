import { test, expect } from "@playwright/test";
for (const width of [360, 768, 1280]) {
  test("layout at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button")).toBeEnabled();
    await expect(page.getByRole("heading")).toBeVisible();
    await page.screenshot({
      path: info.outputPath("layout.png"),
      fullPage: true,
    });
  });
}
