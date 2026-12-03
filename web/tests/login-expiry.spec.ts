import { test, expect, type Page } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import type { AddressInfo } from "node:net";

// An authentication proxy in front of the app: an expired session turns every
// request into a redirect to a login page on another origin, without CORS.
let app: Server;
let login: Server;
let origin: string;
let loginOrigin: string;
let expired: "no" | "everywhere" | "api-only";
let apiStatus: number;
// context.setOffline does not reach service worker requests in Firefox, so the
// server drops connections instead.
let offline: boolean;
const dist = resolve("dist");
const mime: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const listen = async (server: Server) => {
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

test.beforeAll(async () => {
  login = createServer((_req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end("<!doctype html><title>Login</title><h1>Sign in</h1>");
  });
  loginOrigin = await listen(login);
  app = createServer(async (req, res) => {
    if (offline) return void req.socket.destroy();
    const path = new URL(req.url!, "http://localhost").pathname;
    const isApi = path.startsWith("/api/");
    res.setHeader("Cache-Control", "no-store");
    if (expired === "everywhere" || (expired === "api-only" && isApi)) {
      res.writeHead(302, { Location: loginOrigin + "/login" }).end();
      return;
    }
    if (isApi) {
      const data =
        path === "/api/utils/env"
          ? { backend: "Node", version: "2.0.0" }
          : path === "/api/settings"
            ? {}
            : [];
      res.writeHead(apiStatus, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: apiStatus === 200 ? "success" : "failed",
          data,
        }),
      );
      return;
    }
    const file = resolve(dist, "." + (extname(path) ? path : "/index.html"));
    if (!file.startsWith(dist + "/")) {
      res.writeHead(404).end();
      return;
    }
    try {
      const data = await readFile(file);
      res.setHeader(
        "Content-Type",
        mime[extname(file)] || "application/octet-stream",
      );
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  origin = await listen(app);
});
test.afterAll(async () => {
  for (const server of [app, login]) {
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
});
test.beforeEach(() => {
  expired = "no";
  apiStatus = 200;
  offline = false;
});

const dialog = (page: Page) => page.locator(".magic-path-container");

async function openApp(page: Page, path = "/subs") {
  await page.goto(origin + path);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  await page.reload();
  await expect(page.locator("main[aria-busy=false]")).toBeVisible();
}

const navigateInApp = (page: Page, path: string) =>
  page.evaluate((to) => {
    history.pushState({}, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  }, path);

const countLoads = (page: Page) => {
  const loads = { count: 0 };
  page.on("load", () => loads.count++);
  return loads;
};

test("reloading with an expired session reaches the login page", async ({
  page,
}) => {
  await openApp(page);
  expired = "everywhere";
  await page.reload();
  await expect(page).toHaveURL(loginOrigin + "/login");
});

test("saving settings after session expiry reaches the login page", async ({
  page,
}) => {
  await openApp(page);
  expired = "everywhere";
  await navigateInApp(page, "/settings");
  await page.locator(".save-btn").click();
  await expect(page).toHaveURL(loginOrigin + "/login");
});

test("the application shell is still served offline after a login redirect", async ({
  page,
}) => {
  await openApp(page);
  expired = "everywhere";
  await page.goto(origin + "/subs");
  await expect(page).toHaveURL(loginOrigin + "/login");
  expired = "no";
  offline = true;
  const response = await page.goto(origin + "/subs");
  expect(response?.status()).toBe(200);
  expect(await response!.text()).toContain('<div id="app">');
});

test("an API that stays behind a login reloads only once", async ({ page }) => {
  await openApp(page);
  expired = "api-only";
  const loads = countLoads(page);
  await page.reload();
  await expect.poll(() => loads.count).toBe(2);
  await expect(dialog(page)).toBeVisible();
  await page.waitForTimeout(4000);
  expect(loads.count).toBe(2);
});

test("a failing backend shows the connection dialog without reloading", async ({
  page,
}) => {
  await openApp(page);
  apiStatus = 502;
  const loads = countLoads(page);
  await page.reload();
  await expect(dialog(page)).toBeVisible();
  await page.waitForTimeout(4000);
  expect(loads.count).toBe(1);
});

test("a redirecting custom remote backend does not reload the page", async ({
  page,
}) => {
  await openApp(page);
  expired = "api-only";
  await page.evaluate(
    (url) => {
      localStorage.setItem(
        "hostAPI",
        JSON.stringify({ current: "remote", apis: [{ name: "remote", url }] }),
      );
    },
    origin.replace("127.0.0.1", "localhost"),
  );
  const loads = countLoads(page);
  await page.reload();
  await expect(dialog(page)).toBeVisible();
  await page.waitForTimeout(4000);
  expect(loads.count).toBe(1);
});

test("an editor is not reloaded, so unsaved input survives", async ({
  page,
}) => {
  await openApp(page);
  expired = "api-only";
  const loads = countLoads(page);
  await page.goto(origin + "/edit/subs/UNTITLED");
  await page.waitForTimeout(5000);
  expect(loads.count).toBe(1);
});
