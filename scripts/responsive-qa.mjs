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
  "sound", "post", "vfx", "localization", "quality", "marketing", "finance", "settings"
];
const results = { baseUrl, http: null, pwa: {}, account: {}, sample: {}, viewports: [], themes: {}, navigation: {} };

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const browserWarnings = [];
  page.on("console", message => {
    if (message.type() !== "error") return;
    const location = message.location();
    const entry = { text: message.text(), source: location.url || "", line: location.lineNumber || 0 };
    // Chromium blocks deprecated unload handlers by default. WebAV may trigger
    // this non-fatal policy warning; keep it visible but do not count it as an app error.
    if (entry.text === "Permissions policy violation: unload is not allowed in this document.") {
      browserWarnings.push(entry);
    } else {
      browserErrors.push(entry);
    }
  });
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));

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
      id: manifest.id,
      shortName: manifest.short_name,
      displayOverride: manifest.display_override,
      activeServiceWorker: Boolean(registration.active),
      cacheName: name,
      cachedShell: keys.includes(new URL("./index.html", location.href).pathname),
      canonicalOfflineIndex: Boolean(cache && await cache.match("./index.html")),
      iconChecks
    };
  });
  results.pwa = pwa;
  assert.equal(pwa.display, "standalone");
  assert.equal(pwa.id, "./");
  assert.equal(pwa.shortName, "Antenehe AI");
  assert.deepEqual(pwa.displayOverride, ["standalone", "minimal-ui"]);
  assert.equal(pwa.activeServiceWorker, true, "Service worker should be active");
  assert.equal(pwa.cachedShell, true, "Offline shell should be cached");
  assert.equal(pwa.canonicalOfflineIndex, true, "Canonical index fallback should be cached for offline navigation");
  assert.ok(pwa.iconChecks.every(icon => icon.status === 200), "All declared PWA icons should return 200");
  assert.ok(pwa.iconChecks.some(icon => icon.sizes === "192x192"));
  assert.ok(pwa.iconChecks.some(icon => icon.sizes === "512x512" && icon.purpose === "maskable"));

  // Install UI supports the real browser event and a manual browser-menu fallback.
  const installButton = page.locator("#app [data-install-app]").first();
  results.pwa.installCardVisible = await installButton.count() === 1;
  assert.equal(results.pwa.installCardVisible, true, "Home should expose the install action");
  await installButton.click();
  results.pwa.manualGuideOpens = await page.locator("#app .install-help").first().evaluate(node => node.open);
  assert.equal(results.pwa.manualGuideOpens, true, "Manual installation steps should open when no native prompt is available");
  results.pwa.syntheticInstallEventPrevented = await page.evaluate(() => {
    window.__studioInstallPromptCalls = 0;
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => { window.__studioInstallPromptCalls += 1; };
    event.userChoice = Promise.resolve({ outcome: "accepted", platform: "web" });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  assert.equal(results.pwa.syntheticInstallEventPrevented, true, "The install event should be deferred for the in-app button");
  await installButton.click();
  await page.waitForFunction(() => window.__studioInstallPromptCalls === 1);
  results.pwa.nativePromptInvoked = true;
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await page.waitForFunction(() => document.querySelector("#app [data-install-app]")?.disabled === true);
  results.pwa.installedStateShown = true;

  // Public account dialog: guest tools remain available without forced offline mode.
  await page.locator("#accountButton").click();
  await page.locator("#accountOverlay").waitFor({ state: "visible" });
  results.account.dialogOpens = true;
  results.account.guestLimitExplained = /daily guest allowance|የዕለት የGuest ገደብ|higher daily usage limits/i.test(
    await page.locator("#accountPublicNote").innerText()
  );
  await page.locator("#accountClose").click();
  assert.equal(results.account.guestLimitExplained, true, "Public guest AI limits should be explained");

  // The homepage's primary action must open the actual AI text-generation workspace.
  await page.locator('#app .page-head [data-go="movie"]').first().click();
  await page.waitForSelector("#app #movieGenerate", { timeout: 5000 });
  results.navigation.primaryActionOpensMovieCreator = true;
  await page.locator('[data-mobile-go="overview"]').click();
  await page.waitForSelector("#app .page-head h1");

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

  // AI Media Lab: verify the free WaveForcing default and optional LTX path without inference.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.nav-item[data-view="media"]').evaluate(element => element.click());
  await page.waitForSelector("#app #cloudMode");
  await page.locator("#cloudMode").selectOption("video");
  await page.locator(".cloud-advanced-options").evaluate(element => { element.open = true; });
  await page.waitForFunction(() => !document.querySelector("#cloudVideoEngineWrap")?.hidden);
  results.videoGeneration = await page.evaluate(() => ({
    defaultEngine: document.querySelector("#cloudVideoEngine")?.value,
    modelInfo: document.querySelector("#cloudVideoEngineInfo")?.textContent || "",
    duration: document.querySelector("#cloudDuration")?.value,
    sourceDisabled: document.querySelector("#cloudSourceImage")?.disabled === true,
    sourceRequired: document.querySelector("#cloudSourceImage")?.required === true,
    ltxTermsHidden: document.querySelector("#cloudLtxTermsWrap")?.hidden === true
  }));
  assert.equal(results.videoGeneration.defaultEngine, "wave4");
  assert.equal(results.videoGeneration.duration, "15");
  assert.match(results.videoGeneration.modelInfo, /WaveForcing-1\.3B/);
  assert.equal(results.videoGeneration.sourceDisabled, true);
  assert.equal(results.videoGeneration.sourceRequired, false);
  assert.equal(results.videoGeneration.ltxTermsHidden, true);

  await page.locator("#cloudVideoEngine").selectOption("ltx25");
  await page.waitForFunction(() => !document.querySelector("#cloudLtxTermsWrap")?.hidden);
  results.videoGeneration.ltx = await page.evaluate(() => ({
    duration: document.querySelector("#cloudDuration")?.value,
    autoLengthToggle: Boolean(document.querySelector("#cloudAutoLength")),
    autoLengthWrapVisible: !document.querySelector("#cloudAutoLengthWrap")?.hidden,
    decoder: document.querySelector("#cloudLtxDecoder")?.value,
    promptEnhancerDefault: document.querySelector("#cloudLtxEnhance")?.checked === true,
    sourceOptional: document.querySelector("#cloudSourceImage")?.required === false,
    sourceEnabled: document.querySelector("#cloudSourceImage")?.disabled === false,
    aspectSelectorVisible: !document.querySelector("#cloudVideoAspectWrap")?.hidden,
    termsRequired: Boolean(document.querySelector("#cloudLtxTerms")),
    termsAccepted: document.querySelector("#cloudLtxTerms")?.checked === true,
    hfTokenLinkVisible: !document.querySelector("#cloudLtxTokenLink")?.hidden
  }));
  assert.equal(results.videoGeneration.ltx.duration, "2");
  assert.equal(results.videoGeneration.ltx.autoLengthToggle, true);
  assert.equal(results.videoGeneration.ltx.autoLengthWrapVisible, true);
  assert.equal(results.videoGeneration.ltx.decoder, "diffusion");
  assert.equal(results.videoGeneration.ltx.promptEnhancerDefault, true);
  assert.equal(results.videoGeneration.ltx.sourceOptional, true);
  assert.equal(results.videoGeneration.ltx.sourceEnabled, true);
  assert.equal(results.videoGeneration.ltx.aspectSelectorVisible, true);
  assert.equal(results.videoGeneration.ltx.termsRequired, true);
  assert.equal(results.videoGeneration.ltx.termsAccepted, false);
  assert.equal(results.videoGeneration.ltx.hfTokenLinkVisible, true);
  await page.locator("#cloudLtxTokenLink").click();
  results.videoGeneration.advancedTokenPanelOpens = await page.locator("#cloudToken").evaluate(node => node.closest("details")?.open === true);
  assert.equal(results.videoGeneration.advancedTokenPanelOpens, true, "LTX token link should open Advanced connection");

  await page.locator("#cloudVideoEngine").selectOption("wave4");
  // Browser-side Gradio connection verifies public Space CORS/config access; it does not submit inference.
  await page.locator("#cloudConnect").click();
  await page.waitForFunction(() => document.querySelector("#cloudConnectionBadge")?.classList.contains("good"), null, { timeout: 35000 });
  results.videoGeneration.browserSpaceConnect = true;

  // Amharic Audio Studio: verify voice and sound-generation controls and the editor handoff.
  await page.locator('.nav-item[data-view="sound"]').evaluate(element => element.click());
  await page.waitForSelector("#app #voiceText");
  await page.waitForSelector("#app #voiceGenerate");
  await page.waitForSelector("#app #sfxGenerate");
  results.audioStudio = await page.evaluate(() => ({
    voiceText: Boolean(document.querySelector("#voiceText")),
    voiceGenerate: Boolean(document.querySelector("#voiceGenerate")),
    soundFxGenerate: Boolean(document.querySelector("#sfxGenerate")),
    voiceOutput: Boolean(document.querySelector("#voiceOutput")),
    soundFxOutput: Boolean(document.querySelector("#sfxOutput")),
    editorHandoffCopy: document.querySelector("#app .audio-studio .notice.info")?.textContent || ""
  }));
  assert.equal(results.audioStudio.voiceText, true);
  assert.equal(results.audioStudio.voiceGenerate, true);
  assert.equal(results.audioStudio.soundFxGenerate, true);
  assert.equal(results.audioStudio.voiceOutput, true);
  assert.equal(results.audioStudio.soundFxOutput, true);
  assert.match(results.audioStudio.editorHandoffCopy, /Final Editor timeline/);

  // Final Video Editor route and initialization smoke test.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.nav-item[data-view="editor"]').evaluate(element => element.click());
  await page.waitForSelector("#app #veCheck");
  await page.waitForFunction(() => {
    const node = document.querySelector("#veStatus");
    return node && !node.textContent.includes("Check browser/encoder support before importing large files.");
  }, null, { timeout: 20000 });
  results.editor = await page.evaluate(() => ({
    title: document.querySelector("#app .page-head h1")?.textContent || "",
    hasImport: Boolean(document.querySelector("#veFiles")),
    hasPreview: Boolean(document.querySelector("#vePreview")),
    hasTimeline: Boolean(document.querySelector("#veTimeline")),
    hasMp4Export: Boolean(document.querySelector("#veExport")),
    webCodecs: document.querySelector("#veWebCodecs")?.textContent || "",
    codec: document.querySelector("#veCodec")?.textContent || "",
    status: document.querySelector("#veStatus")?.textContent || ""
  }));
  assert.match(results.editor.title, /Final Video Editor|የመጨረሻ ፊልም ኤዲተር/);
  assert.equal(results.editor.hasImport, true);
  assert.equal(results.editor.hasPreview, true);
  assert.equal(results.editor.hasTimeline, true);
  assert.equal(results.editor.hasMp4Export, true);
  assert.doesNotMatch(results.editor.status, /Could not load WebAV|Uncaught/);

  // Keyboard-accessible drawer and quick navigation.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#mobileMenu").click();
  results.navigation.menuOpens = await page.locator("#mobileMenu").getAttribute("aria-expanded") === "true";
  await page.keyboard.press("Escape");
  results.navigation.escapeCloses = await page.locator("#mobileMenu").getAttribute("aria-expanded") === "false";
  await page.locator('[data-mobile-go="movie"]').click();
  results.navigation.dockChangesView = /Movie Creator|AI Movie Creator|ፊልም/.test(await page.locator("#viewTitle").innerText());
  assert.equal(results.navigation.menuOpens, true);
  assert.equal(results.navigation.escapeCloses, true);
  assert.equal(results.navigation.dockChangesView, true);

  await page.emulateMedia({ colorScheme: "light" });
  results.themes.light = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  await page.emulateMedia({ colorScheme: "dark" });
  results.themes.dark = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  assert.equal(results.themes.light, "light");
  assert.equal(results.themes.dark, "dark");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve(screenshots, "mobile-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.screenshot({ path: resolve(screenshots, "desktop-1440.png"), fullPage: true });

  // The cached application shell and local IndexedDB project should reopen without a network.
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#app .page-head h1", { timeout: 10000 });
  results.pwa.offlineReloadWorks = true;
  results.pwa.offlineBannerVisible = await page.locator("#offlineBanner").isVisible();
  assert.equal(results.pwa.offlineBannerVisible, true, "Offline status should be visible");
  results.sample.survivesOffline = (await page.locator("#app").innerText()).includes("የተመለሰው ቁልፍ");
  assert.equal(results.sample.survivesOffline, true, "Local film project should survive offline reload");
  await context.setOffline(false);

  assert.deepEqual(browserErrors, [], "No browser console errors expected");
  assert.deepEqual(pageErrors, [], "No uncaught page errors expected");
  results.consoleErrors = browserErrors;
  results.consoleWarnings = browserWarnings;
  results.pageErrors = pageErrors;
  assert.ok(browserWarnings.every(item => item.text === "Permissions policy violation: unload is not allowed in this document."), "Only the known Chromium unload-policy warning may be emitted.");
  console.log(JSON.stringify(results, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
