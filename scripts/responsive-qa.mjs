// Responsive browser acceptance checks for the built Studio.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const root = resolve("dist");
const screenshots = resolve("qa-artifacts");
await mkdir(screenshots, { recursive: true });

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
    const isSingleFile = pathname === "/__single-file";
    const file = isSingleFile ? resolve("dist-webapp/studio.html") : resolve(root, "." + pathname);
    if (!isSingleFile && file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, {
      "content-type": isSingleFile ? "text/html; charset=utf-8" : mime[extname(file)] || "application/octet-stream",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    });
    response.end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

await new Promise((resolveListen, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolveListen);
});
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}/`;
const browserErrors = [];
const pageErrors = [];
const viewports = [360, 390, 412, 768, 1024, 1440];
const views = [
  "overview", "media", "director", "movie", "writers", "screenplay",
  "characters", "storyboard", "cinematography", "locations", "production",
  "sound", "post", "vfx", "localization", "quality", "marketing", "finance", "growth", "settings"
];
const results = { baseUrl, http: null, pwa: {}, sample: {}, viewports: [], themes: {}, navigation: {}, offline: false };

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.on("console", message => { if (message.type() === "error") browserErrors.push(message.text()); });
  page.on("pageerror", error => pageErrors.push(error.message));

  const response = await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  results.http = response?.status();
  assert.equal(results.http, 200, "Studio shell should return HTTP 200");
  await page.waitForSelector("#app .page-head h1", { timeout: 15000 });

  const pwa = await page.evaluate(async () => {
    const manifestResponse = await fetch("./manifest.json");
    const manifest = await manifestResponse.json();
    const registration = await navigator.serviceWorker.ready;
    const cacheNames = await caches.keys();
    const name = cacheNames.find(item => item.startsWith("antenehe-studio-shell-"));
    const cache = name ? await caches.open(name) : null;
    const keys = cache ? (await cache.keys()).map(request => new URL(request.url).pathname) : [];
    const iconChecks = await Promise.all(manifest.icons.map(async icon => ({
      src: icon.src,
      status: (await fetch(icon.src)).status,
      purpose: icon.purpose,
      sizes: icon.sizes
    })));
    return {
      display: manifest.display,
      scope: manifest.scope,
      activeServiceWorker: Boolean(registration.active),
      cacheName: name,
      cachedShell: keys.includes(new URL("./index.html", location.href).pathname),
      iconChecks
    };
  });
  results.pwa = pwa;
  assert.equal(pwa.display, "standalone");
  assert.equal(pwa.activeServiceWorker, true, "Service worker should be active");
  assert.equal(pwa.cachedShell, true, "Offline shell should be cached");
  assert.ok(pwa.iconChecks.every(icon => icon.status === 200), "All declared PWA icons should return 200");
  assert.ok(pwa.iconChecks.some(icon => icon.sizes === "192x192"));
  assert.ok(pwa.iconChecks.some(icon => icon.sizes === "512x512" && icon.purpose === "maskable"));

  // Sample project loading, local persistence, and safe overwrite confirmation.
  await page.locator('[data-action="load-sample"]').first().click();
  await page.getByText("የተመለሰው ቁልፍ", { exact: false }).first().waitFor();
  await page.waitForFunction(() => /Saved|ተቀምጧል/.test(document.querySelector("#saveStatus")?.textContent || ""), null, { timeout: 8000 });
  results.sample.loaded = await page.locator("#app").innerText().then(text => text.includes("የተመለሰው ቁልፍ"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#app .page-head h1");
  results.sample.survivesReload = await page.locator("#app").innerText().then(text => text.includes("የተመለሰው ቁልፍ"));
  assert.equal(results.sample.loaded, true);
  assert.equal(results.sample.survivesReload, true, "Sample should persist in IndexedDB after reload");
  await page.locator('[data-action="load-sample"]').first().click();
  results.sample.overwriteDialog = await page.locator('[role="alertdialog"]').count() === 1;
  assert.equal(results.sample.overwriteDialog, true, "Replacing an existing project must ask first");
  await page.keyboard.press("Escape");
  results.sample.escapeCancels = await page.locator('[role="alertdialog"]').count() === 0
    && (await page.locator("#app").innerText()).includes("የተመለሰው ቁልፍ");
  assert.equal(results.sample.escapeCancels, true);

  // Verify the single-file webapp independently with all external requests blocked.
  const singleContext = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const singlePage = await singleContext.newPage();
  const singleErrors = [];
  const externalRequests = [];
  const requestInitiators = [];
  const singleCdp = await singleContext.newCDPSession(singlePage);
  await singleCdp.send("Network.enable");
  singleCdp.on("Network.requestWillBeSent", event => {
    if (event.request.url.includes("Te") || event.request.url.includes("te")) {
      requestInitiators.push({ url: event.request.url, type: event.type, initiator: event.initiator });
    }
  });
  singlePage.on("console", message => { if (message.type() === "error") singleErrors.push({ text: message.text(), location: message.location() }); });
  singlePage.on("pageerror", error => singleErrors.push(error.stack || error.message));
  singlePage.on("requestfailed", request => singleErrors.push({ requestFailed: request.url(), error: request.failure()?.errorText || "unknown" }));
  singlePage.on("response", response => { if (response.status() >= 400) singleErrors.push({ httpStatus: response.status(), url: response.url() }); });
  await singlePage.route("https://**/*", route => {
    externalRequests.push(route.request().url());
    return route.abort();
  });
  const singleResponse = await singlePage.goto(baseUrl + "__single-file", { waitUntil: "domcontentloaded" });
  assert.equal(singleResponse?.status(), 200, "Single-file app should return HTTP 200");
  await singlePage.waitForTimeout(1200);
  const singleInitial = await singlePage.evaluate(() => ({
    title: document.title,
    appHtml: document.querySelector("#app")?.innerHTML?.slice(0, 1800) || "",
    bodyText: document.body.innerText.slice(0, 1600),
    scriptCount: document.scripts.length,
    inlineScriptLength: Array.from(document.scripts).map(script => script.textContent.length),
    moduleScripts: Array.from(document.scripts).filter(script => script.type === "module").length
  }));
  if (!singleInitial.appHtml.includes("page-head")) {
    console.error("SINGLE_FILE_DIAGNOSTIC", JSON.stringify({
      ...singleInitial, singleErrors, externalRequests, requestInitiators,
      htmlResponse: await singleResponse.text().then(text => ({ length: text.length, hasInlineApp: text.includes("const DB_NAME") || text.includes("antenehe-ai-studio"), start: text.slice(0, 500) }))
    }));
  }
  await singlePage.waitForSelector("#app .page-head h1", { timeout: 5000 });
  results.singleFile = { http: singleResponse.status(), startsWithoutExternalNetwork: true, errors: [] };

  await singlePage.locator('[data-action="load-sample"]').first().click();
  await singlePage.waitForFunction(() => document.querySelector("#app")?.innerText.includes("የተመለሰው ቁልፍ"));
  await singlePage.locator('[data-view="media"]').evaluate(element => element.click());
  await singlePage.locator("#kaggleExport").waitFor();
  const downloadPromise = singlePage.waitForEvent("download", { timeout: 30000 });
  await singlePage.locator("#kaggleExport").click();
  const zipDownload = await downloadPromise;
  const zipPath = await zipDownload.path();
  const zipBytes = await readFile(zipPath);
  results.singleFile.kaggleZip = {
    suggestedFilename: zipDownload.suggestedFilename(),
    bytes: zipBytes.length,
    zipSignature: zipBytes.subarray(0, 2).toString("hex")
  };
  assert.ok(zipDownload.suggestedFilename().endsWith(".zip"));
  assert.equal(results.singleFile.kaggleZip.zipSignature, "504b", "Kaggle export should be a ZIP file");
  assert.ok(zipBytes.length > 1000, "Kaggle ZIP should contain useful project content");

  await singlePage.locator('[data-view="editor"]').evaluate(element => element.click());
  await singlePage.waitForSelector("#app .page-head h1");
  await singlePage.waitForTimeout(1500);
  results.singleFile.editorView = await singlePage.locator("#veExport").count() === 1
    && await singlePage.locator("#veCheck").count() === 1;
  results.singleFile.externalRequests = externalRequests;
  results.singleFile.errors = singleErrors;
  assert.equal(results.singleFile.editorView, true, "Final Video Editor should open in the single-file app");
  assert.deepEqual(externalRequests, [], "Bundled app should not request remote JS modules during tested workflows");
  assert.deepEqual(singleErrors, [], "Single-file app should not emit browser errors");
  await singleContext.close();

  // Exercise all primary routes at phone, tablet and desktop breakpoints.
  for (const width of viewports) {
    await page.setViewportSize({ width, height: width > 780 ? 900 : 844 });
    await page.waitForTimeout(80);
    const metrics = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      dockDisplay: getComputedStyle(document.querySelector("#mobileDock")).display,
      dockHidden: getComputedStyle(document.querySelector("#mobileDock")).display === "none",
      sidebarWidth: Math.round(document.querySelector("#sidebar").getBoundingClientRect().width)
    }));
    const routeErrors = [];
    for (const view of views) {
      try {
        await page.locator(`.nav-item[data-view="${view}"]`).evaluate(element => element.click());
        await page.waitForSelector("#app .page-head h1", { timeout: 3000 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1
          || document.body.scrollWidth > window.innerWidth + 1);
        if (overflow) routeErrors.push(view + ":horizontal-overflow");
      } catch (error) {
        routeErrors.push(view + ":" + error.message.slice(0, 100));
      }
    }
    const row = {
      width,
      ...metrics,
      noHorizontalOverflow: metrics.documentWidth <= width + 1 && metrics.bodyWidth <= width + 1,
      dockMatchesBreakpoint: metrics.dockHidden === (width > 780),
      routeErrors
    };
    results.viewports.push(row);
    assert.equal(row.noHorizontalOverflow, true, `Horizontal scrolling at ${width}px`);
    assert.equal(row.dockMatchesBreakpoint, true, `Quick dock breakpoint at ${width}px`);
    assert.deepEqual(routeErrors, [], `View rendering / overflow at ${width}px`);
  }

  // Exercise the TikTok Growth Center end-to-end using isolated QA-only browser data.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.nav-item[data-view="growth"]').evaluate(element => element.click());
  await page.waitForSelector('#app form[data-growth-form="weekly"]');
  const addWeeklyReport = async values => {
    const form = page.locator('form[data-growth-form="weekly"]');
    for (const [key, value] of Object.entries(values)) await form.locator('[name="' + key + '"]').fill(String(value));
    await form.locator('button[type="submit"]').click();
    await page.waitForTimeout(100);
  };
  await addWeeklyReport({
    weekEnd: "2026-12-06", followers: 2550, netFollowers: -5, videos: 1,
    views: 220, likes: 18, comments: 1, shares: 1, profileViews: 12
  });
  await addWeeklyReport({
    weekEnd: "2026-12-13", followers: 2541, netFollowers: -9, videos: 2,
    views: 400, likes: 34, comments: 2, shares: 5, profileViews: 27
  });
  results.growth = {
    latestViewsVisible: await page.locator("#app").innerText().then(text => text.includes("400")),
    comparisonVisible: await page.locator("#app").innerText().then(text => text.includes("+180")),
    negativeFollowerChangeVisible: await page.locator("#app").innerText().then(text => text.includes("-4"))
  };
  assert.equal(results.growth.latestViewsVisible, true, "Growth dashboard should show latest weekly views");
  assert.equal(results.growth.comparisonVisible, true, "Growth dashboard should compare the two weekly reports");
  assert.equal(results.growth.negativeFollowerChangeVisible, true, "Growth dashboard should preserve negative follower changes");

  const videoForm = page.locator('form[data-growth-form="video"]');
  const videoValues = {
    date: "2026-12-13",
    caption: "QA test – ሞትን ነው የምንፈራው?",
    url: "https://www.tiktok.com/@antenehe_/video/1234567890",
    duration: 24, views: 220, likes: 18, comments: 1, shares: 1, followersGained: 1
  };
  for (const [key, value] of Object.entries(videoValues)) await videoForm.locator('[name="' + key + '"]').fill(String(value));
  await videoForm.locator('button[type="submit"]').click();
  await page.waitForSelector('#app .growth-table-wrap');
  results.growth.videoRateVisible = await page.locator("#app").innerText().then(text => text.includes("9.1%"));
  assert.equal(results.growth.videoRateVisible, true, "Video interaction-per-view rate should be calculated");

  const planForm = page.locator('form[data-growth-form="plan"]');
  await planForm.locator('[name="date"]').fill("2026-12-14");
  await planForm.locator('[name="pillar"]').selectOption("death");
  await planForm.locator('[name="format"]').selectOption("cinematic");
  await planForm.locator('[name="hook"]').fill("ሰው ሞትን ይፈራል፤ ወይስ ያልኖረውን ሕይወት?");
  await planForm.locator('[name="cta"]').fill("አስተያየትህን አጋራ።");
  await planForm.locator('button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelector("#app")?.innerText.includes("ሰው ሞትን ይፈራል"));
  const growthStorage = await page.evaluate(() => JSON.parse(localStorage.getItem("antenehe-tiktok-growth-v1") || "{}"));
  results.growth.savedRecords = {
    weeklyReports: growthStorage.weeklyReports?.length || 0,
    videos: growthStorage.videos?.length || 0,
    plans: growthStorage.plans?.length || 0
  };
  assert.deepEqual(results.growth.savedRecords, { weeklyReports: 2, videos: 1, plans: 1 });

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('.nav-item[data-view="growth"]').evaluate(element => element.click());
  await page.waitForSelector('#app form[data-growth-form="weekly"]');
  results.growth.survivesReload = await page.locator("#app").innerText().then(text =>
    text.includes("400") && text.includes("9.1%") && text.includes("ሰው ሞትን ይፈራል")
  );
  assert.equal(results.growth.survivesReload, true, "Growth data should persist after reload");

  await page.locator('.nav-item[data-view="overview"]').evaluate(element => element.click());
  await page.waitForSelector("#app .page-head h1");
  results.growth.filmProjectUnchanged = await page.locator("#app").innerText().then(text => text.includes("የተመለሰው ቁልፍ"));
  assert.equal(results.growth.filmProjectUnchanged, true, "Existing film project must remain separate and unchanged");

  // Keyboard-accessible drawer and quick navigation.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#mobileMenu").click();
  results.navigation.menuOpens = await page.locator("#mobileMenu").getAttribute("aria-expanded") === "true";
  await page.keyboard.press("Escape");
  results.navigation.escapeCloses = await page.locator("#mobileMenu").getAttribute("aria-expanded") === "false";
  await page.locator('[data-mobile-go="writers"]').click();
  results.navigation.dockChangesView = (await page.locator("#viewTitle").innerText()).includes("Writers");
  assert.equal(results.navigation.menuOpens, true);
  assert.equal(results.navigation.escapeCloses, true);
  assert.equal(results.navigation.dockChangesView, true);

  await page.emulateMedia({ colorScheme: "light" });
  results.themes.light = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  await page.emulateMedia({ colorScheme: "dark" });
  results.themes.dark = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  assert.equal(results.themes.light, "light");
  assert.equal(results.themes.dark, "dark");

  // Recheck after first-load cache is established, then exercise offline shell reload.
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded", timeout: 10000 });
  await page.waitForSelector("#app .page-head h1", { timeout: 8000 });
  results.offline = true;
  await context.setOffline(false);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve(screenshots, "mobile-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.screenshot({ path: resolve(screenshots, "desktop-1440.png"), fullPage: true });

  assert.deepEqual(browserErrors, [], "No browser console errors expected");
  assert.deepEqual(pageErrors, [], "No uncaught page errors expected");
  results.consoleErrors = browserErrors;
  results.pageErrors = pageErrors;
  console.log(JSON.stringify(results, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
