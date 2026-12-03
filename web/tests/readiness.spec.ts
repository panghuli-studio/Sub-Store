import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

test("review waits for initialization and can dismiss a paused notification", async ({
  page,
}) => {
  await installBackend(page);
  let releaseSettings!: () => void;
  const settingsReady = new Promise<void>((resolve) => {
    releaseSettings = resolve;
  });
  await page.route("**/api/settings", async (route) => {
    await settingsReady;
    await route.fallback();
  });
  try {
    await page.goto("/about");
    await expect(page.locator("main.studio-page")).toHaveAttribute(
      "aria-busy",
      "true",
    );
  } finally {
    releaseSettings();
  }
  const notification = page.locator(".Toastify__toast").first();
  await expect(notification).toBeVisible();
  await expect(notification).not.toHaveClass(/Toastify__slide-enter/);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator(".Toastify__progress-bar").first()).toHaveCSS(
    "animation-play-state",
    "paused",
  );
  await preparePageForReview(page, "dark");
  await expect(page.getByRole("link", {name:"源码与问题反馈", exact:false})).toBeEnabled();
  await expect(page.locator(".Toastify__toast")).toHaveCount(0);
});
