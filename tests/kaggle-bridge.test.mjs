import test from "node:test";
import assert from "node:assert/strict";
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
  assert.doesNotMatch(value,/የከተማ ድምፅ/);
});

test("Kaggle manifest is versioned and explicitly marks media as excluded",()=>{
  const value=makeKaggleManifest(project);
  assert.equal(value.packageFormat,"antenehe-kaggle-film-project");
  assert.equal(value.packageVersion,2);
  assert.equal(value.projectId,"project_test");
  assert.equal(value.targetDurationMinutes,15);
  assert.equal(value.containsSourceMedia,false);
  assert.ok(value.videoPipeline.includes("Wan-AI/Wan2.1-T2V-1.3B"));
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
});
