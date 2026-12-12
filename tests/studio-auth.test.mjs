import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const authSource = await readFile(new URL("../studio-auth.js", import.meta.url), "utf8");
const quotaSource = await readFile(new URL("../supabase/functions/studio-quota/index.ts", import.meta.url), "utf8");
const generateSource = await readFile(new URL("../supabase/functions/studio-generate/index.ts", import.meta.url), "utf8");

test("browser does not execute privileged quota RPCs directly", () => {
  assert.match(authSource, /requestStudioQuota\("status", session\)/);
  assert.match(authSource, /requestStudioQuota\("consume", sessionData\.session \|\| null, feature\)/);
  assert.doesNotMatch(authSource, /client\.rpc\(["'](?:consume_my_ai_quota|get_my_studio_status)["']/);
});

test("quota edge function authenticates members before server-side quota access", () => {
  assert.match(quotaSource, /admin\.auth\.getUser\(tokenMatch\[1\]\)/);
  assert.match(quotaSource, /admin\.rpc\(["']consume_ai_quota["']/);
  assert.match(quotaSource, /admin\.from\(["']profiles["']\)/);
  assert.match(quotaSource, /admin\.from\(["']ai_usage_daily["']\)/);
  assert.match(quotaSource, /email_confirmed_at/);
  assert.match(quotaSource, /consume_guest_ai_quota/);
});

test("text generation verifies identity and consumes quota server-side", () => {
  assert.match(generateSource, /admin\.auth\.getUser\(token\)/);
  assert.match(generateSource, /admin\.rpc\(["']consume_ai_quota["']/);
  assert.match(generateSource, /release_ai_quota/);
  assert.match(generateSource, /TASK_TOKEN_BUDGETS/);
});

test("privileged owner/status APIs are not exposed to authenticated clients", async () => {
  // This migration is recorded in Supabase. The source guard prevents a
  // future UI refactor from reintroducing direct SECURITY DEFINER RPC calls.
  assert.doesNotMatch(authSource, /consume_my_ai_quota|get_my_studio_status/);
});

test("text generation accepts standard Authorization bearer spacing", () => {
  const slash = String.fromCharCode(92);
  assert.ok(generateSource.includes("authHeader.match(/^Bearer" + slash + "s+"));
  assert.ok(!generateSource.includes("authHeader.match(/^Bearer" + slash + slash + "s+"));
});


test("studio-generate uses larger task-aware output budgets and validates full completion", () => {
  assert.match(generateSource, /concept: 1500/);
  assert.match(generateSource, /outline: 1700/);
  assert.match(generateSource, /screenplay: 1800/);
  assert.match(generateSource, /COMPLETION REQUIREMENT/);
  assert.match(generateSource, /trimmedContent\.endsWith\(COMPLETION_MARKER\)/);
  assert.match(generateSource, /truncated: true/);
  assert.match(generateSource, /if \(!trimmedContent\.endsWith\(COMPLETION_MARKER\)\)/);
  assert.match(generateSource, /quotaRefunded: true/);
});

test("movie creator never saves or applies an incomplete AI response as a completed draft", () => {
  const movie = readFileSync(new URL("../movie-studio.js", import.meta.url), "utf8");
  assert.match(movie, /data\.truncated === true/);
  assert.match(movie, /outputReady\(Boolean\(output\.value\.trim\(\)\), false, false\)/);
  assert.match(movie, /Incomplete output was not accepted; quota restored/);
});
