import test from "node:test";
import assert from "node:assert/strict";
import { createProject, validateProject, getReadiness, budgetSummary, buildSrt, serializeProject, restoreProject } from "../core.js";
import { buildStoryboardCsv, buildVoiceLinesCsv, makeKaggleManifest } from "../kaggle-bridge.js";
import { createSampleFilmProject, isProjectEmpty } from "../sample-film.js";

function parseSrt(srt) {
  return srt.trim().split(/\r?\n\s*\r?\n/).map(block => {
    const lines = block.split(/\r?\n/);
    const match = lines[1].match(/^(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})$/);
    assert.match(lines[0], /^\d+$/);
    assert.ok(match, "SRT cue must have valid millisecond timing");
    return { start: match[1], end: match[2], text: lines.slice(2).join("\n") };
  });
}
function ms(value) {
  const [h,m,tail]=value.split(":");const [s,milli]=tail.split(",");
  return (((+h*60)+ +m)*60+ +s)*1000+ +milli;
}

test("original Amharic sample is valid, complete and preserves IndexedDB schema v5",()=>{
 const p=createSampleFilmProject();
 assert.equal(p.schemaVersion,5);
 assert.equal(validateProject(p).valid,true);
 assert.equal(p.scenes.length,5);
 assert.equal(p.records.characters.length,3);
 assert.equal(p.records.storyboards.length,8);
 assert.equal(p.records.shots.length,8);
 assert.equal(p.records.soundCues.filter(x=>x.type==="Dialogue").length,8);
 assert.ok(p.records.soundCues.length>=8);
 assert.equal(p.records.subtitles.length,8);
 assert.equal(p.records.locations.length,3);
 assert.equal(p.records.productionTasks.length,7);
 assert.equal(getReadiness(p).percent,90);
 assert.deepEqual(budgetSummary(p),{planned:20200,actual:0,variance:20200,currency:"ETB"});
 assert.equal((p.qualityEvidence.story||[]).filter(Boolean).length,0,"do not claim human QC evidence");
});

test("all eight Kaggle storyboard generation_prompt rows are non-empty English",()=>{
 const p=createSampleFilmProject(),csv=buildStoryboardCsv(p),rows=csv.trim().split(/\r?\n/);
 assert.match(rows[0],/"generation_prompt"/);
 assert.equal(rows.length-1,8);
 assert.ok(p.records.storyboards.every(x=>typeof x.prompt==="string"&&x.prompt.trim().length>40));
 assert.ok(p.records.storyboards.every(x=>!/[\u1200-\u137F]/.test(x.prompt)));
});

test("Kaggle export includes eight dialogue rows and preserves the sample film's 8-minute duration",()=>{
 const p=createSampleFilmProject(),rows=buildVoiceLinesCsv(p).trim().split(/\r?\n/);
 assert.match(rows[0],/"text_am"/);
 assert.equal(rows.length-1,8);
 assert.equal(makeKaggleManifest(p).targetDurationMinutes,8);
 const restored=restoreProject(serializeProject(p));
 assert.equal(makeKaggleManifest(restored).targetDurationMinutes,8);
});

test("sample SRT has valid chronological Amharic subtitles",()=>{
 const blocks=parseSrt(buildSrt(createSampleFilmProject()));
 assert.equal(blocks.length,8);
 for(const b of blocks){assert.ok(ms(b.start)<ms(b.end));assert.match(b.text,/[\u1200-\u137F]/)}
 for(let i=1;i<blocks.length;i++)assert.ok(ms(blocks[i-1].end)<=ms(blocks[i].start),"subtitle cues must not overlap");
});

test("auto-offer recognizes only a genuinely empty default project",()=>{
 const p=createProject(),sample=createSampleFilmProject();
 assert.equal(isProjectEmpty(p),true);
 assert.equal(isProjectEmpty(sample),false);
 p.title="My unfinished film";
 assert.equal(isProjectEmpty(p),false);
});
