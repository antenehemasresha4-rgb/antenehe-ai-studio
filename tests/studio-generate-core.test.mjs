import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPLETION_MARKER,
  CONTINUATION_TOKEN_BUDGET,
  MAX_GENERATION_ROUNDS,
  TASK_TOKEN_BUDGETS,
  appendGenerationChunk,
  buildContinuationMessages,
  buildGradioChatArgs,
  buildInitialMessages,
  getAssistantText,
  getTaskTokenBudget,
  hasCompletionMarker,
  stripCompletionMarker
} from "../supabase/functions/studio-generate/generation-core.js";

test("Gemma output budget has an explicit budget for every supported Movie Creator task", () => {
  for (const task of ["concept", "outline", "screenplay", "scene", "characters", "storyboard", "shotlist", "visual", "dialogue"]) {
    assert.ok(Number.isInteger(TASK_TOKEN_BUDGETS[task]) && TASK_TOKEN_BUDGETS[task] >= 100, task);
  }
  assert.equal(CONTINUATION_TOKEN_BUDGET, 1400);
  assert.equal(MAX_GENERATION_ROUNDS, 2);
  assert.equal(getTaskTokenBudget("concept"), 1500);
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

test("Gradio Gemma request adapter preserves Amharic system context and continuation history", () => {
  const first = buildGradioChatArgs("system rules", "write a complete Amharic film", "", 1500);
  assert.equal(first.length, 11);
  assert.equal(first[0].includes("write a complete Amharic film"), true);
  assert.deepEqual(first[1], []);
  assert.deepEqual(first[2], []);
  assert.equal(first[4], 1500);
  assert.equal(first[6], "system rules");

  const next = buildGradioChatArgs("system rules", "original film brief", "partial screenplay", 1400);
  assert.equal(next[2].length, 2);
  assert.equal(next[2][0].role, "user");
  assert.equal(next[2][1].role, "assistant");
  assert.equal(next[2][1].text, "partial screenplay");
  assert.match(next[0], /CONTINUE THE SAME RESPONSE/);
});

test("Gemma response parser accepts the official Gradio streaming output shape", () => {
  assert.equal(getAssistantText({ data: [{ reasoning: "", content: "Gemma 4 response" }] }), "Gemma 4 response");
  assert.equal(getAssistantText({ data: ["plain text response"] }), "plain text response");
});
