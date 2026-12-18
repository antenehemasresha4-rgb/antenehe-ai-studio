import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildStoryboardCsv, buildVoiceLinesCsv, buildCharacterBibleCsv, buildLocationBibleCsv, buildFilmBibleJson, makeKaggleManifest, renderKaggleBridge } from "../kaggle-bridge.js";

const project = {
  id: "project_test",
  title: "የመጨረሻ ጉዞ",
  schemaVersion: 5,
  language: "am",
  genre: "ድራማ",
  scenes: [{id:"scene_1",number:1,name:"መጀመሪያ",location:"Addis Ababa",time:"Night",summary:"አንድ ሰው በጨለማ ጎዳና ይሄዳል።"}],
  records: {
    storyboards: [{id:"board_1",sceneId:"scene_1",frame:1,visual:"ጨለማ ጎዳና",prompt:"A cinematic night street in Addis Ababa",camera:"35mm",lighting:"Street lamps",continuity:"Black coat"}],
    characters: [{name:"ANTENEH",role:"Lead",appearance:"Fictional Ethiopian man, medium-brown skin.",wardrobe:"Black hoodie, dark jeans.",personality:"Thoughtful.",arc:"Learns to act."}],
    locations: [{name:"Addis tea house",district:"Addis Ababa",kind:"Interior",time:"Night",art:"Wood tables",props:"Tea glasses",notes:"Warm practical lights."}],
    subtitles: [{sceneId:"scene_1",text:"እኔ እመለሳለሁ።",start:"00:00:02,000",end:"00:00:04,000"}],
    soundCues: [
      {type:"Dialogue",sceneId:"scene_1",speaker:"ANTENEH",cue:"እኔ እመለሳለሁ።"},
      {type:"Ambience",sceneId:"scene_1",cue:"የከተማ ድምፅ"}
    ]
  }
};

test("Kaggle storyboard CSV keeps Amharic and English generation prompts",()=>{
  const value=buildStoryboardCsv(project);
  assert.match(value,/ጨለማ ጎዳና/);
  assert.match(value,/A cinematic night street in Addis Ababa/);
  assert.match(value,/scene_1/);
});

test("Kaggle voice CSV exports only dialogue and ADR type records",()=>{
  const value=buildVoiceLinesCsv(project);
  assert.match(value,/እኔ እመለሳለሁ/);
  assert.match(value,/00:00:02,000/);
  assert.match(value,/00:00:04,000/);
  assert.doesNotMatch(value,/የከተማ ድምፅ/);
});

test("Kaggle refuses full-film readiness when all shots are concentrated in one scene", () => {
  const scenes = Array.from({ length: 5 }, (_, i) => ({
    id: "scene_" + (i + 1), number: i + 1, name: "Scene " + (i + 1)
  }));
  const concentrated = {
    ...project,
    scenes,
    records: {
      ...project.records,
      storyboards: Array.from({ length: 180 }, (_, i) => ({
        sceneId: "scene_1", frame: i + 1,
        prompt: "A distinct cinematic action shot showing an Ethiopian character performing a precise movement in a detailed location, with clear foreground and background composition, continuous wardrobe and props, deliberate 35mm lens framing, natural human motion, motivated lighting, realistic skin texture, restrained color grading, and no text or logos. Variation " + i
      }))
    }
  };
  const manifest = makeKaggleManifest(concentrated);
  assert.equal(manifest.availableStoryboardShots, 180);
  assert.equal(manifest.renderPlanReady, false);
});

test("Kaggle manifest is versioned and explicitly marks media as excluded",()=>{
  const value=makeKaggleManifest(project);
  assert.equal(value.packageFormat,"antenehe-kaggle-film-project");
  assert.equal(value.packageVersion,2);
  assert.equal(value.projectId,"project_test");
  assert.equal(value.targetDurationMinutes,15);
  assert.equal(value.containsSourceMedia,false);
  assert.ok(value.videoPipeline.includes("Wan-AI/Wan2.1-T2V-1.3B"));
  assert.ok(value.voicePipeline.includes("gabar-tech/chatterbox-amharic"));
  assert.ok(value.voicePipeline.includes("CC-BY-SA-4.0"));
  assert.ok(value.voicePipeline.includes("ResembleAI/chatterbox"));
});


test("Kaggle package exports character continuity and location bibles as UTF-8 CSV", () => {
  const characters = buildCharacterBibleCsv(project);
  const locations = buildLocationBibleCsv(project);
  assert.match(characters, /ANTENEH/);
  assert.match(characters, /Black hoodie/);
  assert.match(locations, /Addis tea house/);
  assert.match(locations, /Warm practical lights/);
});

test("Kaggle film bible retains Amharic story data and English visual continuity", () => {
  const value = JSON.parse(buildFilmBibleJson(project));
  assert.equal(value.title, "የመጨረሻ ጉዞ");
  assert.equal(value.characters[0].name, "ANTENEH");
  assert.match(value.visualStyle.look, /Ethiopian cinematic realism/);
});

test("Kaggle UI links the notebook source and project export without replacing the editor", () => {
  const html = renderKaggleBridge("am", project);
  assert.match(html, /antenehe_film_factory\.ipynb/);
  assert.match(html, /kaggleExport/);
  assert.match(html, /kaggleOpenEditor/);
  assert.match(html, /character\/location bible/);
  assert.match(html, /frame-accurate lip-sync/);
  assert.match(html, /Chatterbox Amharic/);
  assert.match(html, /CC-BY-SA-4.0/);
});


test("Kaggle Film Factory consumes the Studio render plan and protects resumable Amharic renders", async () => {
  const notebook = JSON.parse(await readFile(new URL("../kaggle/antenehe_film_factory.ipynb", import.meta.url), "utf8"));
  const source = notebook.cells.map(cell => Array.isArray(cell.source) ? cell.source.join("") : String(cell.source || "")).join("\n");
  assert.match(source, /render-plan\.csv/);
  assert.match(source, /renderPlanReady/);
  assert.match(source, /fingerprint/);
  assert.match(source, /ENABLE_AMHARIC_TTS = True/);
  assert.match(source, /load_amharic_tts/);
  assert.match(source, /gabar-tech\/chatterbox-amharic/);
  assert.match(source, /voiceTimeline/);
  assert.match(source, /ttsLicense/);
  assert.match(source, /TTS_MODEL_REVISION = "ddaf3dfe40a094d725f28a45132713a68c23849f"/);
  assert.match(source, /TTS_BASE_REVISION = "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18"/);
  assert.match(source, /chatterbox-tts @ git\\+https:\\/\\/github\\.com\\/resemble-ai\\/chatterbox@5de7a54aa4e5e2baadb0182dde554908b48b85c2/);
  assert.doesNotMatch(source, /OmniVoice|CC-BY-NC-4\\.0/);
  assert.match(source, /TTS-ATTRIBUTION\\.md/);
  assert.match(source, /CC-BY-SA-4\\.0/);
  assert.match(source, /Character identity and wardrobe continuity/);
  assert.match(source, /tpad=stop_mode=clone/);
  assert.match(source, /not frame-accurate lip-synced/);
  assert.match(source, /voice_profiles/);
  assert.match(source, /VOICE_CLONING_CONSENT_CONFIRMED = False/);
  assert.match(source, /audio_prompt_path=str\(profile\) if profile is not None else None/);
  assert.match(source, /profile_duration < 10\.0/);
  assert.match(source, /BURN_AMHARIC_SUBTITLES = True/);
  assert.match(source, /NotoSansEthiopic-Regular\.ttf/);
  assert.match(source, /subtitlesBurnedIn/);
});

test("Kaggle voice tracks are limited to rendered scenes and mixed at scene offsets", async () => {
  const notebook = JSON.parse(await readFile(new URL("../kaggle/antenehe_film_factory.ipynb", import.meta.url), "utf8"));
  const source = notebook.cells.map(cell => Array.isArray(cell.source) ? cell.source.join("") : String(cell.source || "")).join("\\n");
  assert.match(source, /rendered_scene_ids/);
  assert.match(source, /rendered_duration_seconds/);
  assert.match(source, /def parse_timecode\(value\):/);
  assert.match(source, /voice_lines = \[/);
  assert.match(source, /explicit_start = parse_timecode\(line\.get\("start"\)\)/);
  assert.match(source, /scene_cursors/);
  assert.match(source, /shot_actual_durations/);
  assert.match(source, /video_duration = sum\(shot_actual_durations\)/);
  assert.match(source, /authored_timecode_used/);
  assert.match(source, /def format_srt_timecode\(seconds\):/);
  assert.match(source, /rendered_subtitles\.srt/);
  assert.match(source, /subtitleFile/);
  assert.match(source, /track\['text'\]\.strip\(\)/);
  assert.match(source, /adelay=/);
  assert.match(source, /amix=inputs=/);
  assert.match(source, /not frame-accurate lip-synced/);
});


test("Kaggle voice CSV consumes repeated matching subtitles one-to-one in time order", () => {
  const repeated = structuredClone(project);
  repeated.records.soundCues.push({
    type: "Dialogue",
    sceneId: "scene_1",
    speaker: "ANTENEH",
    cue: "እኔ እመለሳለሁ።"
  });
  repeated.records.subtitles.push({
    sceneId: "scene_1",
    text: "እኔ እመለሳለሁ።",
    start: "00:00:12,000",
    end: "00:00:14,000"
  });
  const value = buildVoiceLinesCsv(repeated);
  assert.match(value, /00:00:02,000/);
  assert.match(value, /00:00:04,000/);
  assert.match(value, /00:00:12,000/);
  assert.match(value, /00:00:14,000/);
  assert.equal((value.match(/እኔ እመለሳለሁ/g) || []).length, 2);
});
