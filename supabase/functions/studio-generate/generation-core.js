export const COMPLETION_MARKER = "[[ANTENEHE_STUDIO_COMPLETE]]";

const COMPLETION_INSTRUCTION = [
  "COMPLETION REQUIREMENT: Produce a complete, useful answer.",
  "Prefer concise complete sections over long sections that end halfway through.",
  "Do not stop in the middle of a sentence, list item, scene, or section.",
  "When the entire requested answer is finished, put the exact marker " + COMPLETION_MARKER + " on its own final line.",
  "Do not write this marker anywhere else."
].join(" ");

const CONTINUATION_INSTRUCTION = [
  "CONTINUE THE SAME RESPONSE.",
  "Continue from the exact point where the previous assistant message ended.",
  "Do not repeat, summarize, or rewrite any content already present in the previous assistant message.",
  "Complete the unfinished section and every remaining part of the original request.",
  "If the previous message already completed the request, do not add redundant content.",
  "When the full response is complete, put the exact marker " + COMPLETION_MARKER + " on its own final line.",
  "Do not write this marker anywhere else."
].join(" ");

export const TASK_TOKEN_BUDGETS = Object.freeze({
  concept: 1500,
  outline: 1700,
  screenplay: 1800,
  scene: 1500,
  characters: 1500,
  storyboard: 1600,
  storyboardBatch: 2400,
  shotlist: 1500,
  visual: 1300,
  dialogue: 1500
});

export const CONTINUATION_TOKEN_BUDGET = 1400;
export const MAX_GENERATION_ROUNDS = 2;
// Keep two rounds under the Supabase Edge Function wall-clock budget.
export const GRADIO_REQUEST_TIMEOUT_MS = 65000;

export function getTaskTokenBudget(task) {
  return TASK_TOKEN_BUDGETS[String(task)] ?? 1400;
}

export function buildInitialMessages(system, prompt) {
  return [
    { role: "system", content: String(system ?? "") },
    { role: "user", content: [String(prompt ?? ""), COMPLETION_INSTRUCTION].join("\n\n") }
  ];
}

export function buildContinuationMessages(system, prompt, previousContent) {
  const partial = String(previousContent ?? "").trim();
  if (!partial) throw new TypeError("Previous assistant content is required for continuation.");
  return [
    { role: "system", content: String(system ?? "") },
    { role: "user", content: [String(prompt ?? ""), COMPLETION_INSTRUCTION].join("\n\n") },
    { role: "assistant", content: partial.slice(-22000) },
    { role: "user", content: CONTINUATION_INSTRUCTION }
  ];
}

export function buildGradioChatArgs(system, prompt, previousContent, maxNewTokens) {
  const initialPrompt = [String(prompt ?? ""), COMPLETION_INSTRUCTION].join("\n\n");
  const partial = String(previousContent ?? "").trim();
  const history = partial
    ? [
        { role: "user", text: initialPrompt, files: [] },
        { role: "assistant", text: partial.slice(-22000), files: [] }
      ]
    : [];
  const text = partial ? CONTINUATION_INSTRUCTION : initialPrompt;
  // This is a Gradio @app.api endpoint (not a Blocks positional endpoint).
  // Gradio's generic Server API expects named arguments matching the Python signature.
  return {
    text,
    files: [],
    history,
    thinking: false,
    max_new_tokens: Number(maxNewTokens),
    image_token_budget: 1024,
    system_prompt: String(system ?? ""),
    temperature: 0.7,
    top_p: 0.9,
    top_k: 20,
    repetition_penalty: 1.0
  };
}

export async function collectGradioJob(job) {
  if (!job || typeof job[Symbol.asyncIterator] !== "function") {
    throw new TypeError("The Gradio job did not return an async iterator.");
  }
  let latestData;
  let receivedData = false;
  for await (const event of job) {
    if (event?.type === "status") {
      const status = event.status && typeof event.status === "object" ? event.status : event;
      if (status.stage === "error" || (status.success === false && status.stage !== "complete")) {
        throw new Error(status.message || "Gemma 4 Space reported a queue error.");
      }
    } else if (event?.type === "data") {
      latestData = event.data;
      receivedData = true;
    }
  }
  if (!receivedData) throw new Error("Gemma 4 Space completed without returning data.");
  return { data: latestData };
}

export function getAssistantText(payload) {
  const openAiContent = payload?.choices?.[0]?.message?.content;
  if (typeof openAiContent === "string") return openAiContent;
  const rows = payload?.data;
  const candidate = Array.isArray(rows) ? rows[rows.length - 1] : rows;
  if (typeof candidate === "string") return candidate;
  if (typeof candidate?.content === "string") return candidate.content;
  return "";
}

export function appendGenerationChunk(previous, next) {
  const left = String(previous ?? "").trimEnd();
  const right = String(next ?? "").trim();
  if (!left) return right;
  if (!right) return left;
  return left + "\n\n" + right;
}

export function hasCompletionMarker(content) {
  return String(content ?? "").trim().endsWith(COMPLETION_MARKER);
}

export function stripCompletionMarker(content) {
  const clean = String(content ?? "").trim();
  if (!clean.endsWith(COMPLETION_MARKER)) {
    throw new TypeError("Cannot accept an incomplete AI response.");
  }
  return clean.slice(0, -COMPLETION_MARKER.length).trimEnd();
}


export function classifyGradioProviderFailure(error) {
  const message = error instanceof Error ? error.message : String(error ?? "Unknown provider error");
  if (/exceeded your zerogpu quota/i.test(message)) {
    return {
      code: "zerogpu_quota_exhausted",
      status: 503,
      message: "The free Hugging Face GPU quota is temporarily exhausted. Your Studio quota was restored. Try again after the provider's daily quota reset."
    };
  }
  if (/timed out|timeout/i.test(message)) {
    return {
      code: "provider_timeout",
      status: 504,
      message: "The hosted AI model took too long. Your Studio quota was restored. Try a shorter request or try again later."
    };
  }
  return {
    code: "provider_unavailable",
    status: 503,
    message: "The AI model is temporarily unavailable. Your Studio quota was restored. Try again later."
  };
}


export function resolveHuggingFaceToken(requestToken, serverToken = "") {
  const supplied = String(requestToken ?? "").trim();
  if (supplied && (!supplied.startsWith("hf_") || supplied.length > 512)) {
    throw new TypeError("A valid Hugging Face read-only token is required.");
  }
  return supplied || String(serverToken ?? "").trim();
}
