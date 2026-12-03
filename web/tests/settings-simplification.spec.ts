import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";

test("removed sync routes and startup requests are absent", async ({
  page,
}) => {
  const { requests } = await installBackend(page);
  await page.goto("/subs");
  await expect(page.locator("main.studio-page")).toHaveAttribute(
    "aria-busy",
    "false"
  );
  await expect(
    page.getByRole("link", { name: "同步", exact: true })
  ).toHaveCount(0);
  expect(
    requests.some(
      (r) =>
        /^\/api\/(artifacts?|sync)(\/|$)/.test(r.path) ||
        r.path === "/api/utils/backup"
    )
  ).toBe(false);
  for (const path of ["/sync", "/edit/sync/old-task", "/settings/github"]) {
    await page.goto(path);
    await expect(
      page.locator(".studio-card-artifact, .studio-settings-inline")
    ).toHaveCount(0);
  }
});

test("advanced drafts save browser and backend values without cloud fields", async ({
  page,
}) => {
  const { db, requests } = await installBackend(page);
  await page.goto("/settings/advanced");
  await page.locator("#githubProxyInput").fill("https://acceleration.example");
  await page.locator("#apiCheckTimeoutInput").fill("4567");
  await page.locator("#concurrencyInput").fill("4");
  await page.locator(".cancel-btn").click();
  await expect(page.locator("#githubProxyInput")).toHaveValue("");
  expect(requests.filter((r) => r.method === "PATCH")).toHaveLength(0);
  await page.locator("#githubProxyInput").fill("https://acceleration.example");
  await page.locator("#apiCheckTimeoutInput").fill("4567");
  await page.locator("#concurrencyInput").fill("4");
  await page.locator(".save-btn").click();
  await expect
    .poll(() => db.settings.githubProxy)
    .toBe("https://acceleration.example");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("timeout")))
    .toBe("4567");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("concurrency")))
    .toBe("4");
  const payload = requests.find(
    (r) => r.method === "PATCH" && r.path === "/api/settings"
  )!.payload;
  for (const key of [
    "gistToken",
    "githubUser",
    "githubApiUrl",
    "syncPlatform",
    "gistUpload",
    "concurrency",
  ])
    expect(payload).not.toHaveProperty(key);
  await page.reload();
  await expect(page.locator("#apiCheckTimeoutInput")).toHaveValue("4567");
});

test("log retention saves on the logs page and is absent from advanced settings", async ({
  page,
}) => {
  const { db } = await installBackend(page);
  await page.goto("/settings/logs");
  await page.locator("#logsMaxCountInput").fill("42");
  await page.locator(".save-btn").click();
  await expect.poll(() => db.settings.logsMaxCount).toBe("42");
  await page.goto("/settings/advanced");
  await expect(page.locator("#logsMaxCountInput")).toHaveCount(0);
});

test("local backup export remains reachable and failed imports release the file input", async ({
  page,
}) => {
  await installBackend(page);
  await page.goto("/settings/backup");
  await expect(page.getByRole("combobox")).toHaveCount(0);
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "备份", exact: true }).click();
  expect((await downloaded).suggestedFilename()).toBe("sub-store_data.json");
  await page.route("**/api/storage", async (route) => {
    await route.fulfill({
      json: { status: "failed", error: { message: "Invalid backup" } },
    });
  });
  const file = page.locator("#settings-backup-file");
  await file.setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{broken"),
  });
  await expect(file).toBeEnabled();
  await expect(page.locator(".Toastify__toast--error")).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/backup$/);
});
