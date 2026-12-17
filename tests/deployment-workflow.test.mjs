import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const ci = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

test("production deployment runs only after validation and only from main", () => {
  const providerCheck = ci.indexOf("run: npm run test:providers");
  const deployStep = ci.indexOf("Deploy public Cloudflare Worker after CI passes");
  assert.ok(providerCheck >= 0, "provider contract checks must run");
  assert.ok(deployStep > providerCheck, "Cloudflare deployment must follow provider validation");
  assert.match(ci, /if: github\\.ref == 'refs\\/heads\\/main'/);
  assert.match(ci, /needs: validate|jobs:\\s*\\n\\s*validate:/);
});

test("missing Cloudflare token safely skips deployment without disturbing the current Worker", () => {
  assert.match(ci, /CLOUDFLARE_API_TOKEN/);
  assert.match(ci, /::warning::Automatic production deploy skipped/);
  assert.match(ci, /exit 0/);
  assert.match(ci, /npx wrangler deploy --config wrangler\\.proxy\\.jsonc/);
});

test("main deployments pin the Worker source and cache to the exact commit", () => {
  assert.match(ci, /GITHUB_SHA/);
  assert.match(ci, /const BASE/);
  assert.match(ci, /const CACHE_REV/);
  assert.match(ci, /Expected exactly one immutable source pin and cache revision/);
});

test("CI builds Cloudflare PWA assets and contains no active Netlify deployment steps", () => {
  assert.match(ci, /Build Cloudflare PWA assets/);
  assert.match(ci, /Verify Cloudflare Worker configurations/);
  assert.doesNotMatch(ci, /netlify\\.toml|netlify\\/functions|Build Netlify|Validate Netlify/);
});

test("the CI runner does not attempt npm caching without a committed lockfile", () => {
  assert.doesNotMatch(ci, /cache:\\s*npm/);
});

test("the duplicate standalone deployment workflow has been removed", async () => {
  await assert.rejects(access(new URL("../.github/workflows/deploy-cloudflare.yml", import.meta.url)));
});
