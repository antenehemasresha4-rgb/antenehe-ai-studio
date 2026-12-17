import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPLETION_MARKER,
  CONTINUATION_TOKEN_BUDGET,
  MAX_GENERATION_ROUNDS,
  TASK_TOKEN_BUDGETS,
  appendGenerationChunk,
  buildContinuationMessages,
  buildInitialMessages,
  getAssistantText,
  getTaskTokenBudget,
  hasCompletionMarker,
  stripCompletionMarker
} from "../supabase/functions/studio-generate/generation-core.js";

test("Gemma output budget has an explicit budget for every supported Movie Creator task", () => {
  for (const task of ["concept", "outline", "screenplay", "scene", "characters", "storyboard", "storyboardBatch", "shotlist", "visual", "dialogue"]) {
    assert.ok(Number.isInteger(TASK_TOKEN_BUDGETS[task]) && TASK_TOKEN_BUDGETS[task] >= 100, task);
  }
  assert.equal(CONTINUATION_TOKEN_BUDGET, 1400);
  assert.equal(MAX_GENERATION_ROUNDS, 2);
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
