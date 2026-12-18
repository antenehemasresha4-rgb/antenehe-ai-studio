import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const ci = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const supabaseConfig = await readFile(new URL("../supabase/config.toml", import.meta.url), "utf8");
const worker = await readFile(new URL("../src/worker.js", import.meta.url), "utf8");
const wrangler = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));

test("main pushes trigger validation so the gated production deployment can run", () => {
  assert.match(ci, /push:\s*\n\s*branches:\s*\[[^\]]*\bmain\b/);
});

test("production deployment runs only after validation and only from main", () => {
  const providerCheck = ci.indexOf("run: npm run test:providers");
  const deployStep = ci.indexOf("Deploy public Cloudflare Worker after CI passes");
  assert.ok(providerCheck >= 0, "provider contract checks must run");
  assert.ok(deployStep > providerCheck, "Cloudflare deployment must follow provider validation");
  assert.match(ci, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(ci, /jobs:\s*\n\s*validate:/);
});

test("missing Cloudflare token safely skips deployment without disturbing the current Worker", () => {
  const deploy = ci.slice(ci.indexOf("Deploy public Cloudflare Worker after CI passes"));
  assert.match(deploy, /CLOUDFLARE_API_TOKEN/);
  assert.match(deploy, /::warning::Automatic production deploy skipped/);
  assert.match(deploy, /exit 0/);
  assert.match(deploy, /npx wrangler deploy --config wrangler\.jsonc/);
  assert.doesNotMatch(deploy, /wrangler\.proxy\.jsonc|github-source-proxy/);
});

test("production deploy preserves the live Static Assets Worker architecture", () => {
  assert.equal(wrangler.name, "antenehe-ai-studio");
  assert.equal(wrangler.main, "./src/worker.js");
  assert.equal(wrangler.assets.directory, "./dist");
  assert.equal(wrangler.assets.binding, "ASSETS");
  assert.deepEqual(wrangler.assets.run_worker_first, ["/api/*"]);
  assert.match(worker, /env\.ASSETS\.fetch\(request\)/);
  assert.match(worker, /url\.pathname\.startsWith\("\/api\/"\)/);
  assert.doesNotMatch(ci, /wrangler\.proxy\.jsonc|src\/github-source-proxy\.js/);
});

test("CI builds Cloudflare PWA assets and contains no active Netlify deployment steps", () => {
  assert.match(ci, /Build Cloudflare PWA assets/);
  assert.match(ci, /Verify Cloudflare Worker configurations/);
  assert.doesNotMatch(ci, /netlify\.toml|netlify\/functions|Build Netlify|Validate Netlify/);
});

test("the CI runner does not attempt npm caching without a committed lockfile", () => {
  assert.doesNotMatch(ci, /cache:\s*npm/);
});

test("obsolete Pages hold and duplicate PR-only workflows are removed", async () => {
  await assert.rejects(access(new URL("../.github/workflows/pages.yml", import.meta.url)));
  await assert.rejects(access(new URL("../.github/workflows/pr-checks.yml", import.meta.url)));
  await assert.rejects(access(new URL("../.github/workflows/deploy-cloudflare.yml", import.meta.url)));
});

test("Supabase guest endpoints retain their custom server-side auth on CLI redeploy", () => {
  assert.match(supabaseConfig, /\[functions\.studio-generate\]\s*verify_jwt\s*=\s*false/);
  assert.match(supabaseConfig, /\[functions\.studio-quota\]\s*verify_jwt\s*=\s*false/);
});

test("obsolete Netlify and duplicate Cloudflare Access AI proxies are absent", async () => {
  await assert.rejects(access(new URL("../netlify.toml", import.meta.url)));
  await assert.rejects(access(new URL("../netlify/functions/movie-ai.mjs", import.meta.url)));
  await assert.rejects(access(new URL("../functions/api/movie-ai.js", import.meta.url)));
  await assert.rejects(access(new URL("../tests/netlify-function.test.mjs", import.meta.url)));
  await assert.rejects(access(new URL("../tests/cloudflare-movie-api.test.mjs", import.meta.url)));
  assert.doesNotMatch(worker, /movieAiOnRequest|APP_MODE|Access JWT/i);
});
