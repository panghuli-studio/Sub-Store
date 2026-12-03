import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";
import { preparePageForReview } from './pageReady';
for (const path of ["/subs", "/files", "/sync", "/my"])
  test(`accessible main page ${path}`, async ({ page }) => {
    await installBackend(page);
    await page.goto(path);
    await page
      .locator(path === "/my" ? "#settings-detail-title" : ".studio-card")
      .first()
      .waitFor();
    await preparePageForReview(page, 'dark');
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      })),
    ).toEqual([]);
  });
