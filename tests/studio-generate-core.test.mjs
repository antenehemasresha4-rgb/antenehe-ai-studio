import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPLETION_MARKER,
  CONTINUATION_TOKEN_BUDGET,
  GRADIO_REQUEST_TIMEOUT_MS,
  MAX_GENERATION_ROUNDS,
  TASK_TOKEN_BUDGETS,
  appendGenerationChunk,
  buildContinuationMessages,
  buildGradioChatArgs,
  classifyGradioProviderFailure,
  buildInitialMessages,
  getAssistantText,
  getTaskTokenBudget,
  hasCompletionMarker,
  stripCompletionMarker,
  resolveHuggingFaceToken
} from "../supabase/functions/studio-generate/generation-core.js";

test("Gemma output budget has an explicit budget for every supported Movie Creator task", () => {
  for (const task of ["concept", "outline", "screenplay", "scene", "characters", "storyboard", "storyboardBatch", "shotlist", "visual", "dialogue"]) {
    assert.ok(Number.isInteger(TASK_TOKEN_BUDGETS[task]) && TASK_TOKEN_BUDGETS[task] >= 100, task);
  }
  assert.equal(CONTINUATION_TOKEN_BUDGET, 1400);
  assert.equal(MAX_GENERATION_ROUNDS, 2);
  assert.equal(GRADIO_REQUEST_TIMEOUT_MS, 65000);
  assert.equal(getTaskTokenBudget("concept"), 1500);
  assert.equal(getTaskTokenBudget("storyboardBatch"), 2400);
  assert.equal(getTaskTokenBudget("unknown"), 1400);
});

test("initial Gemma request carries the original system and user instructions plus a completion marker rule", () => {
  const messages = buildInitialMessages("system rules", "write a complete concept");
  assert.deepEqual(messages.map(item => item.role), ["system", "user"]);
  assert.equal(messages[0].content, "system rules");
  assert.match(messages[1].content, /write a complete concept/);
  assert.match(messages[1].content, new RegExp(COMPLETION_MARKER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("continuation preserves context and partial output without asking the model to repeat it", () => {
  const messages = buildContinuationMessages("system rules", "original request", "partial answer");
  assert.deepEqual(messages.map(item => item.role), ["system", "user", "assistant", "user"]);
  assert.match(messages[1].content, /original request/);
  assert.equal(messages[2].content, "partial answer");
  assert.match(messages[3].content, /Do not repeat/);
  assert.match(messages[3].content, new RegExp(COMPLETION_MARKER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("continuation rejects an empty previous response", () => {
  assert.throws(() => buildContinuationMessages("system rules", "request", "  "), /Previous assistant content/);
});

test("Gemma response parser accepts only a text message", () => {
  assert.equal(getAssistantText({ choices: [{ message: { content: "generated text" } }] }), "generated text");
  assert.equal(getAssistantText({ choices: [{ message: { content: [{ text: "part" }] } }] }), "");
  assert.equal(getAssistantText({}), "");
});

test("completion marker must be the final response content", () => {
  assert.equal(hasCompletionMarker("complete\n" + COMPLETION_MARKER), true);
  assert.equal(hasCompletionMarker("complete " + COMPLETION_MARKER + "\nextra"), false);
  assert.equal(hasCompletionMarker("unfinished sentence"), false);
});

test("generation chunks join in order and the marker is removed only after completion", () => {
  const combined = appendGenerationChunk("first section", "second section\n" + COMPLETION_MARKER);
  assert.equal(stripCompletionMarker(combined), "first section\n\nsecond section");
  assert.throws(() => stripCompletionMarker("unfinished"), /incomplete AI response/);
});


test("Gemma @app.api uses named Gradio inputs instead of positional arguments", () => {
  const args = buildGradioChatArgs("system", "Amharic prompt", "", 1500);
  assert.equal(Array.isArray(args), false);
  assert.deepEqual(Object.keys(args), [
    "text", "files", "history", "thinking", "max_new_tokens",
    "image_token_budget", "system_prompt", "temperature", "top_p",
    "top_k", "repetition_penalty"
  ]);
  assert.match(args.text, /Amharic prompt/);
  assert.deepEqual(args.files, []);
  assert.deepEqual(args.history, []);
  assert.equal(args.thinking, false);
  assert.equal(args.max_new_tokens, 1500);
  assert.equal(args.image_token_budget, 1024);
  assert.equal(args.system_prompt, "system");
  assert.equal(args.temperature, 0.7);
  assert.equal(args.top_p, 0.9);
  assert.equal(args.top_k, 20);
  assert.equal(args.repetition_penalty, 1.0);
});

test("Gemma continuation sends the follow-up instruction with prior text in named history fields", () => {
  const args = buildGradioChatArgs("system", "original request", "partial answer", 1400);
  assert.equal(args.text.includes("CONTINUE THE SAME RESPONSE"), true);
  assert.deepEqual(args.history, [
    { role: "user", text: expectString(args.history[0].text), files: [] },
    { role: "assistant", text: "partial answer", files: [] }
  ]);
  assert.match(args.history[0].text, /original request/);
  assert.equal(args.max_new_tokens, 1400);
});

function expectString(value) {
  assert.equal(typeof value, "string");
  return value;
}


test("provider quota, timeout and availability failures have distinct safe user messages", () => {
  const quota = classifyGradioProviderFailure(new Error("You have exceeded your ZeroGPU quota (180s requested vs. 126s left)."));
  assert.equal(quota.code, "zerogpu_quota_exhausted");
  assert.equal(quota.status, 503);
  assert.match(quota.message, /free Hugging Face GPU quota is temporarily exhausted/i);
  assert.match(quota.message, /Studio quota was restored/i);

  const timeout = classifyGradioProviderFailure(new Error("Gemma request timed out after 65 seconds."));
  assert.equal(timeout.code, "provider_timeout");
  assert.equal(timeout.status, 504);
  assert.match(timeout.message, /shorter request/i);

  const unavailable = classifyGradioProviderFailure(new Error("unexpected provider error"));
  assert.equal(unavailable.code, "provider_unavailable");
  assert.equal(unavailable.status, 503);
});


test("Hugging Face read token prefers the caller's tab-memory token and falls back to a server secret", () => {
  assert.equal(resolveHuggingFaceToken("hf_user_read_token", "hf_server_token"), "hf_user_read_token");
  assert.equal(resolveHuggingFaceToken("", "hf_server_token"), "hf_server_token");
  assert.equal(resolveHuggingFaceToken(undefined, ""), "");
  assert.equal(resolveHuggingFaceToken("  hf_user_read_token  ", ""), "hf_user_read_token");
  assert.throws(() => resolveHuggingFaceToken("not-a-token", ""), /valid Hugging Face read-only token/i);
  assert.throws(() => resolveHuggingFaceToken("hf_" + "a".repeat(600), ""), /valid Hugging Face read-only token/i);
});
