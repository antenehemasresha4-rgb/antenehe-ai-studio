import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const ci = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

test("production deployment runs only after complete validation and only from main", () => {
  const providerCheck = ci.indexOf("run: npm run test:providers");
  const deployStep = ci.indexOf("Deploy public Cloudflare Worker after CI passes");
  assert.ok(providerCheck >= 0, "provider contract verification must be present");
  assert.ok(deployStep > providerCheck, "deployment must follow provider tests");
  assert.ok(ci.includes("if: github.ref == 'refs/heads/main'"));
  assert.ok(ci.includes("validate:"));
});

test("missing Cloudflare token warns and leaves the current production Worker untouched", () => {
  assert.ok(ci.includes("CLOUDFLARE_API_TOKEN"));
  assert.ok(ci.includes("::warning::Automatic production deploy skipped"));
  assert.ok(ci.includes("exit 0"));
  assert.ok(ci.includes("npx wrangler deploy --config wrangler.proxy.jsonc"));
});

test("main deployments pin the Worker to the exact commit and rotate the edge cache revision", () => {
  assert.ok(ci.includes("GITHUB_SHA"));
  assert.ok(ci.includes("const BASE"));
  assert.ok(ci.includes("const CACHE_REV"));
  assert.ok(ci.includes("Expected exactly one immutable source pin and cache revision"));
});

test("the active CI workflow builds the Cloudflare PWA and does not invoke Netlify", () => {
  assert.ok(ci.includes("Build Cloudflare static PWA bundle"));
  assert.ok(ci.includes("Verify Cloudflare Worker configurations"));
  assert.equal(ci.toLowerCase().includes("netlify"), false);
});

test("the CI runner does not attempt npm caching without a committed lockfile", () => {
  assert.equal(ci.includes("cache: npm"), false);
});

test("the duplicate standalone deployment workflow has been removed", async () => {
  await assert.rejects(access(new URL("../.github/workflows/deploy-cloudflare.yml", import.meta.url)));
});
