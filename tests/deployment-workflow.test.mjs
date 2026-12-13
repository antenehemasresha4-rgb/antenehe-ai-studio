import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const ci = await readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

test("production deployment runs only after the complete CI validation in the same workflow", () => {
  const providerCheck = ci.indexOf("run: npm run test:providers");
  const deployStep = ci.indexOf("Deploy public online Studio after CI passes");
  assert.ok(providerCheck >= 0, "provider contract verification must be present");
  assert.ok(deployStep > providerCheck, "deployment must follow provider tests");
  assert.match(ci, /if: github\.ref == 'refs\/heads\/feature\/supabase-public-access'/);
  assert.match(ci, /needs: validate|jobs:\s*\n\s*validate:/);
});

test("production deployment fails visibly when the Cloudflare token is missing", () => {
  assert.match(ci, /CLOUDFLARE_API_TOKEN/);
  assert.match(ci, /::error::Deployment blocked/);
  assert.match(ci, /exit 1/);
  assert.match(ci, /npx wrangler deploy --config wrangler\.proxy\.jsonc/);
});

test("the CI runner does not attempt npm caching without a committed lockfile", () => {
  assert.doesNotMatch(ci, /cache:\s*npm/);
});

test("the duplicate standalone deployment workflow has been removed", async () => {
  await assert.rejects(access(new URL("../.github/workflows/deploy-cloudflare.yml", import.meta.url)));
});
