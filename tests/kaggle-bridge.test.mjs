import test from "node:test";
import assert from "node:assert/strict";
import { buildStoryboardCsv, buildVoiceLinesCsv, makeKaggleManifest } from "../kaggle-bridge.js";

const project = {
  id: "project_test",
  title: "የመጨረሻ ጉዞ",
  schemaVersion: 5,
  language: "am",
  genre: "ድራማ",
  scenes: [{id:"scene_1",number:1,name:"መጀመሪያ",location:"Addis Ababa",time:"Night",summary:"አንድ ሰው በጨለማ ጎዳና ይሄዳል።"}],
  records: {
    storyboards: [{id:"board_1",sceneId:"scene_1",frame:1,visual:"ጨለማ ጎዳና",prompt:"A cinematic night street in Addis Ababa",camera:"35mm",lighting:"Street lamps",continuity:"Black coat"}],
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
  assert.equal(value.projectId,"project_test");
  assert.equal(value.targetDurationMinutes,30);
  assert.equal(value.containsSourceMedia,false);
});
