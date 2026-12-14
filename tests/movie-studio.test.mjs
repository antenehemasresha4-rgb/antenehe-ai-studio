import test from "node:test";
import assert from "node:assert/strict";
import { buildMovieMessages, getMovieTask, movieApiPath, renderMovieStudio, validateMovieRequest } from "../movie-studio.js";

const project = {
  title: "ቀሪው",
  genre: "ድራማ",
  format: "Short film",
  language: "am",
  logline: "አንድ ውሳኔ ሕይወትን ይቀይራል።",
  synopsis: "በአንድ ቀን የሚፈጠር ድራማ።",
  screenplay: "INT. ቤት - NIGHT",
  acts: [{ name: "Act I", summary: "ምርጫ" }],
  scenes: [{ number: 1, name: "INT. ቤት", location: "Addis Ababa", time: "Night" }],
  records: { characters: [{ name: "ANTENEH", appearance: "fictional Ethiopian man", wardrobe: "black hoodie", arc: "learns courage" }], shots: [] },
  aiDrafts: []
};

test("movie task catalog includes the key film-production stages", () => {
  for (const id of ["concept", "outline", "screenplay", "scene", "characters", "storyboard", "shotlist", "visual", "dialogue"]) {
    assert.ok(getMovieTask(id), "missing task: " + id);
  }
  assert.equal(getMovieTask("unknown"), null);
});

test("movie request validation rejects invalid task, language and empty direction", () => {
  assert.match(validateMovieRequest({ task: "bad", language: "am", direction: "hello" }), /valid movie-production task/i);
  assert.match(validateMovieRequest({ task: "concept", language: "fr", direction: "hello" }), /language/i);
  assert.match(validateMovieRequest({ task: "concept", language: "am", direction: "  " }), /Enter a story idea/i);
  assert.equal(validateMovieRequest({ task: "concept", language: "am", direction: "ህልውና" }), "");
});

test("Amharic system instruction requires Ethiopic writing and character continuity", () => {
  const result = buildMovieMessages(project, { task: "screenplay", language: "am", direction: "አንድ ሰው ወደ ቤት ይገባል" });
  assert.match(result.system, /በኢትዮጵያ ፊደል/);
  assert.match(result.system, /የተቆለፉ/);
  assert.match(result.user, /ቀሪው/);
  assert.match(result.user, /ANTENEH/);
  assert.match(result.user, /black hoodie/);
  assert.match(result.user, /አንድ ሰው/);
});

test("visual task asks for an English prompt with no text or watermark", () => {
  const result = buildMovieMessages(project, { task: "visual", language: "am", direction: "የገጸ ባህሪ ፖርትሬት" });
  assert.match(result.user, /image-generation prompt in English/i);
  assert.match(getMovieTask("visual").instruction, /no text, no logos, no watermark/i);
});

test("Movie Studio screen is Amharic-first and exposes save/apply/download actions", () => {
  const page = renderMovieStudio("am", project);
  assert.match(page, /AI Movie Creator/);
  assert.match(page, /movieGenerate/);
  assert.match(page, /movieSaveDraft/);
  assert.match(page, /movieAppendScript/);
  assert.match(page, /movieApplySynopsis/);
  assert.match(page, /movieUseMedia/);
  assert.match(page, /Gemma 4 E4B/);
  assert.match(page, /OmniVoice/);
  assert.match(page, /FLUX \/ LTX-Video/);
  assert.doesNotMatch(page, /Wan2\\.2/);
});

test("movie page escapes project title in HTML", () => {
  const page = renderMovieStudio("en", { ...project, title: '<img src=x onerror=alert(1)>' });
  assert.doesNotMatch(page, /<img src=x onerror=alert\(1\)>/);
});

test("Movie Creator selects the matching hosting API route", () => {
  assert.equal(movieApiPath("antenehe-ai-studio.netlify.app"), "/.netlify/functions/movie-ai");
  assert.equal(movieApiPath("7a1b2c3d.antenehe-ai-studio.pages.dev"), "/api/movie-ai");
  assert.equal(movieApiPath("localhost"), "/api/movie-ai");
});
