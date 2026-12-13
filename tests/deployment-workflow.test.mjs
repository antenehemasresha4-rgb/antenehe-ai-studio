import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const deploy = await readFile(new URL("../.github/workflows/deploy-cloudflare.yml", import.meta.url), "utf8");
const ci = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

test("Cloudflare deployment fails closed when its credential is missing", () => {
  assert.match(deploy, /Require Cloudflare deployment credential/);
  assert.match(deploy, /CLOUDFLARE_API_TOKEN/);
  assert.match(deploy, /::error::Deployment blocked/);
  assert.match(deploy, /exit 1/);
  assert.doesNotMatch(deploy, /if:\s*steps\.credential\.outputs\.available/);
});

test("Cloudflare deploy does not enable an npm cache without a lockfile", () => {
  assert.doesNotMatch(deploy, /cache:\s*npm/);
  assert.match(deploy, /node-version:\s*22/);
});

test("full CI runs on the production candidate and the isolated audit branch", () => {
  assert.match(ci, /pull_request:\s*\n\s*branches:\s*\[main, feature\/supabase-public-access\]/);
  assert.match(ci, /refactor\/production-audit-0-12/);
});

test("the duplicate preview config is removed while the canonical Wrangler configs remain", async () => {
  await assert.rejects(access(new URL("../wrangler.preview.jsonc", import.meta.url)));
  const normal = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  const proxy = JSON.parse(await readFile(new URL("../wrangler.proxy.jsonc", import.meta.url), "utf8"));
  assert.equal(normal.main, "./src/worker.js");
  assert.equal(proxy.main, "./src/github-source-proxy.js");
});
