import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";

const authSource = await readFile(new URL("../studio-auth.js", import.meta.url), "utf8");
const quotaSource = await readFile(new URL("../supabase/functions/studio-quota/index.ts", import.meta.url), "utf8");
const generateSource = await readFile(new URL("../supabase/functions/studio-generate/index.ts", import.meta.url), "utf8");
const generationCoreSource = await readFile(new URL("../supabase/functions/studio-generate/generation-core.js", import.meta.url), "utf8");
const migrationSource = await readFile(new URL("../supabase/migrations/20261212220000_studio_access.sql", import.meta.url), "utf8");

test("browser does not execute privileged quota RPCs directly", () => {
  assert.ok(authSource.includes('body: JSON.stringify(action === "status" ? { action: "status" } : { action, feature })'));
  assert.match(authSource, /requestStudioQuota\("consume", sessionData\.session \|\| null, feature\)/);
  assert.doesNotMatch(authSource, /client\.rpc\(["'](?:consume_my_ai_quota|get_my_studio_status)["']/);
});

test("quota edge function pins dependencies and bounds request bodies", () => {
  assert.ok(quotaSource.includes('npm:@supabase/supabase-js@2.120.0'));
  assert.ok(quotaSource.includes('await request.text()'));
  assert.ok(quotaSource.includes('new TextEncoder().encode(raw).byteLength > 2048'));
});

test("quota edge function authenticates members before server-side quota access", () => {
  assert.match(quotaSource, /admin\.auth\.getUser\(tokenMatch\[1\]\)/);
  assert.match(quotaSource, /admin\.rpc\(["']consume_ai_quota["']/);
  assert.match(quotaSource, /admin\.from\(["']profiles["']\)/);
  assert.match(quotaSource, /admin\.from\(["']ai_usage_daily["']\)/);
  assert.match(quotaSource, /email_confirmed_at/);
  assert.match(quotaSource, /consume_guest_ai_quota/);
});

test("public media quota actions cannot refund or bypass daily attempt limits", () => {
  assert.ok(authSource.includes('body: JSON.stringify(action === "status" ? { action: "status" } : { action, feature })'));
  assert.ok(quotaSource.includes('body.action === undefined || body.action === "consume"'));
  assert.ok(quotaSource.includes('body.action === "status"'));
  assert.match(quotaSource, /Unsupported quota action/);
  assert.match(quotaSource, /Unsupported quota action/);
  assert.doesNotMatch(quotaSource, /action === "release"|release_ai_quota|release_guest_ai_quota/);
  assert.doesNotMatch(authSource, /releaseStudioUsage/);
  const media = readFileSync(new URL("../cloud-media-lab.js", import.meta.url), "utf8");
  const audio = readFileSync(new URL("../audio-studio.js", import.meta.url), "utf8");
  assert.match(media, /quotaAttemptCounted = true/);
  assert.match(media, /counts toward today/);
  assert.doesNotMatch(media, /releaseStudioUsage/);
  assert.match(audio, /quotaAttemptCounted = true/);
  assert.match(audio, /counts toward today/);
  assert.doesNotMatch(audio, /releaseStudioUsage/);
  // Text generation refunds remain server-internal after provider failures.
  assert.match(generateSource, /release_ai_quota/);
});

test("text generation verifies identity and consumes quota server-side", () => {
  assert.match(generateSource, /admin\.auth\.getUser\(token\)/);
  assert.match(generateSource, /admin\.rpc\(["']consume_ai_quota["']/);
  assert.match(generateSource, /release_ai_quota/);
  assert.match(generateSource, /getTaskTokenBudget/);
  assert.match(generateSource, /MAX_GENERATION_ROUNDS/);
  assert.match(generateSource, /Client\.connect\(SPACE_ID/);
  assert.match(generateSource, /client\.submit\("\/chat"/);
  assert.match(generateSource, /huggingface-projects\/gemma-4-e4b-it/);
  assert.doesNotMatch(generateSource, /kenken999-gemma-4-e4b-it-gm/);
});

test("legacy auth.uid quota RPCs are revoked from every API role", () => {
  assert.doesNotMatch(authSource, /consume_my_ai_quota|get_my_studio_status|release_my_ai_quota/);
  const sql = migrationSource.toLowerCase();
  for (const signature of [
    "public.get_my_studio_status()",
    "public.consume_my_ai_quota(text)",
    "public.release_my_ai_quota(text)"
  ]) {
    assert.ok(sql.includes("revoke all on function " + signature + " from public,anon,authenticated,service_role;"),
      "legacy RPC must be inaccessible: " + signature);
  }
  assert.doesNotMatch(sql, /grant execute on function public\.(get_my_studio_status|consume_my_ai_quota|release_my_ai_quota)/);
});

test("text generation accepts standard Authorization bearer spacing", () => {
  const slash = String.fromCharCode(92);
  assert.ok(generateSource.includes("authHeader.match(/^Bearer" + slash + "s+"));
  assert.ok(!generateSource.includes("authHeader.match(/^Bearer" + slash + slash + "s+"));
});

test("studio-generate continues incomplete Gemma output and only accepts a marked completion", () => {
  assert.match(generationCoreSource, /concept: 1500/);
  assert.match(generationCoreSource, /outline: 1700/);
  assert.match(generationCoreSource, /screenplay: 1800/);
  assert.match(generationCoreSource, /COMPLETION REQUIREMENT/);
  assert.match(generateSource, /buildGradioChatArgs\(system, prompt, combinedContent, maxTokens\)/);
  assert.match(generateSource, /client\.submit\("\/chat", args\)/);
  assert.match(generateSource, /MAX_GENERATION_ROUNDS/);
  assert.ok(generateSource.includes("hasCompletionMarker(combinedContent)"));
  assert.match(generateSource, /truncated: true/);
  assert.match(generateSource, /quotaRefunded: true/);
  assert.doesNotMatch(generateSource, /partialContent/);
});
test("movie creator never saves or applies an incomplete AI response as a completed draft", () => {
  const movie = readFileSync(new URL("../movie-studio.js", import.meta.url), "utf8");
  assert.match(movie, /data\.truncated === true/);
  assert.match(movie, /outputReady\(Boolean\(output\.value\.trim\(\)\), false, false\)/);
  assert.match(movie, /Incomplete output was not accepted; quota restored/);
});

test("public account and quota messages use neutral product language", () => {
  assert.doesNotMatch(authSource, /free daily|free AI limits|ነፃ የAI|ነፃ ሙከራ/i);
  assert.doesNotMatch(quotaSource, /Your free|free guest/i);
  assert.doesNotMatch(generateSource, /Your free|free guest/i);
  assert.match(authSource, /daily guest allowance/);
  assert.match(quotaSource, /daily guest allowance/);
});

test("owner account shows one localized quota explanation and a distinct signed-in status", () => {
  assert.match(authSource, /ownerQuota: "በStudio ውስጥ የAI አጠቃቀም/);
  assert.match(authSource, /status\.textContent = accountState\.user \? t\("signedIn"\) : t\("signedOut"\)/);
  assert.doesNotMatch(authSource, /accountState\.role === "owner" \? t\("ownerQuota"\) : t\("signedIn"\)/);
});
