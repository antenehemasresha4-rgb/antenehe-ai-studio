// Browser-level acceptance test for the local-first TikTok Growth Center.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const root = resolve("dist");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = resolve(root, "." + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, {
      "content-type": mime[extname(file)] || "application/octet-stream",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
  }
});

await new Promise((ok, fail) => {
  server.once("error", fail);
  server.listen(0, "127.0.0.1", ok);
});

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const browserErrors = [];
  const pageErrors = [];
  page.on("console", message => { if (message.type() === "error") browserErrors.push(message.text()); });
  page.on("pageerror", error => pageErrors.push(error.message));

  const baseUrl = "http://127.0.0.1:" + server.address().port + "/";
  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  assert.equal(response?.status(), 200);
  await page.waitForSelector("#app .page-head h1", { timeout: 15000 });

  // A real sample film is kept in the film project's IndexedDB.
  await page.locator('[data-action="load-sample"]').first().click();
  await page.waitForFunction(() => document.querySelector("#app")?.innerText.includes("የተመለሰው ቁልፍ"));
  await page.waitForFunction(() => /Saved|ተቀምጧል/.test(document.querySelector("#saveStatus")?.textContent || ""), null, { timeout: 8000 });

  await page.locator('.nav-item[data-view="growth"]').evaluate(element => element.click());
  await page.waitForSelector('#app form[data-growth-form="weekly"]');
  assert.ok((await page.locator("#app").innerText()).includes("@antenehe_"));

  const addWeekly = async values => {
    const form = page.locator('form[data-growth-form="weekly"]');
    for (const [key, value] of Object.entries(values)) {
      await form.locator('[name="' + key + '"]').fill(String(value));
    }
    await form.locator('button[type="submit"]').click();
    await page.waitForSelector('#app form[data-growth-form="weekly"]');
  };

  await addWeekly({
    weekEnd: "2026-12-06", followers: 2550, netFollowers: -5, videos: 1,
    views: 220, likes: 18, comments: 1, shares: 1, profileViews: 12
  });
  await addWeekly({
    weekEnd: "2026-12-13", followers: 2541, netFollowers: -9, videos: 2,
    views: 400, likes: 34, comments: 2, shares: 5, profileViews: 27
  });

  let dashboard = await page.locator("#app").innerText();
  assert.ok(dashboard.includes("400"), "Latest weekly views should be visible.");
  assert.ok(dashboard.includes("+180"), "Week-over-week view delta should be visible.");
  assert.ok(dashboard.includes("-4"), "Negative follower changes must be compared correctly.");

  const videoForm = page.locator('form[data-growth-form="video"]');
  const video = {
    date: "2026-12-13",
    caption: "QA test – ሞትን ነው የምንፈራው?",
    url: "https://www.tiktok.com/@antenehe_/video/1234567890",
    duration: 24, views: 220, likes: 18, comments: 1, shares: 1, followersGained: 1
  };
  for (const [key, value] of Object.entries(video)) {
    await videoForm.locator('[name="' + key + '"]').fill(String(value));
  }
  await videoForm.locator('button[type="submit"]').click();
  await page.waitForSelector("#app .growth-table-wrap");
  dashboard = await page.locator("#app").innerText();
  assert.ok(dashboard.includes("9.1%"), "Interaction-per-view rate should be calculated.");

  const planForm = page.locator('form[data-growth-form="plan"]');
  await planForm.locator('[name="date"]').fill("2026-12-14");
  await planForm.locator('[name="pillar"]').selectOption("death");
  await planForm.locator('[name="format"]').selectOption("cinematic");
  await planForm.locator('[name="hook"]').fill("ሰው ሞትን ይፈራል፤ ወይስ ያልኖረውን ሕይወት?");
  await planForm.locator('[name="cta"]').fill("አስተያየትህን አጋራ።");
  await planForm.locator('button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector("#app")?.innerText.includes("ሰው ሞትን ይፈራል"));

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("antenehe-tiktok-growth-v1") || "{}"));
  assert.equal(stored.weeklyReports?.length, 2);
  assert.equal(stored.videos?.length, 1);
  assert.equal(stored.plans?.length, 1);

  // Reload proves growth records persist independently of film-project storage.
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#app .page-head h1", { timeout: 15000 });
  await page.locator('.nav-item[data-view="growth"]').evaluate(element => element.click());
  await page.waitForSelector('#app form[data-growth-form="weekly"]');
  dashboard = await page.locator("#app").innerText();
  assert.ok(dashboard.includes("400") && dashboard.includes("9.1%") && dashboard.includes("ሰው ሞትን ይፈራል"));

  await page.locator('.nav-item[data-view="overview"]').evaluate(element => element.click());
  await page.waitForSelector("#app .page-head h1");
  assert.ok((await page.locator("#app").innerText()).includes("የተመለሰው ቁልፍ"), "Film project should remain intact.");

  assert.deepEqual(browserErrors, [], "Growth Center route should not emit console errors.");
  assert.deepEqual(pageErrors, [], "Growth Center route should not emit uncaught errors.");
  console.log(JSON.stringify({
    accountScope: "@antenehe_",
    weeklyReports: stored.weeklyReports.length,
    videoRecords: stored.videos.length,
    contentPlans: stored.plans.length,
    interactionRate: "9.1%",
    comparison: "220 -> 400 views; +180",
    negativeFollowerDelta: "-4",
    growthDataSurvivesReload: true,
    existingFilmProjectPreserved: true,
    consoleErrors: browserErrors,
    pageErrors
  }, null, 2));
  await context.close();
} finally {
  if (browser) await browser.close();
  await new Promise(done => server.close(done));
}
