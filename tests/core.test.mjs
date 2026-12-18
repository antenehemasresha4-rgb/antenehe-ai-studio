import test from "node:test";
import assert from "node:assert/strict";
import {
 APP_VERSION,DEPARTMENTS,FIELDS,QUALITY_RUBRIC,MODEL_CATALOG,createProject,migrateProject,
 createRecord,deleteRecord,createScene,validateProject,buildFountain,buildShotCsv,buildSrt,buildVtt,
 budgetSummary,qualitySummary,getReadiness,buildDirectorPrompt,serializeProject,restoreProject,safeFilename
} from "../core.js";

test("Platinum version contains command center plus fourteen production departments",()=>{
 assert.equal(APP_VERSION,"0.14.2"); assert.equal(DEPARTMENTS.length,14);
 assert.equal(DEPARTMENTS.filter(d=>d.collection).length,13); // Screenplay is stored in the project.screenplay field, not a record collection.
 assert.ok(DEPARTMENTS.some(d=>d.id==="finance")); assert.ok(DEPARTMENTS.some(d=>d.id==="localization"));
});
test("project schema creates every department collection",()=>{
 const p=createProject(); for(const d of DEPARTMENTS)if(d.collection)assert.ok(Array.isArray(p.records[d.collection]),d.collection);
 assert.equal(p.schemaVersion,5); assert.equal(p.scenes.length,0); assert.deepEqual(p.aiDrafts,[]); assert.deepEqual(p.videoEdit.assets,[]);
});
test("Ethiopic text survives JSON backup and restore",()=>{
 const p=createProject();p.title="ቀሪው";p.screenplay="አንድ 10 ብር።\nሰላም፦ እንዴት ነህ?";p.logline="አንድ ውሳኔ ሕይወትን ይቀይራል።";
 const q=restoreProject(serializeProject(p));assert.equal(q.title,"ቀሪው");assert.match(q.screenplay,/ሰላም/);assert.match(q.logline,/ውሳኔ/);
});
test("legacy v2 projects migrate character, shot, subtitle and sound arrays",()=>{
 const p=migrateProject({schemaVersion:2,title:"Legacy",characters:[{id:"c1",name:"ሳራ"}],shots:[{id:"s1",sceneId:"scene1"}],subtitles:[{id:"sub1",text:"ሰላም"}],soundCues:[{id:"aud1",cue:"rain"}],scenes:[{id:"scene1",name:"INT. ቤት"}]});
 assert.equal(p.schemaVersion,5);assert.equal(p.records.characters[0].name,"ሳራ");assert.equal(p.records.shots[0].sceneId,"scene1");assert.equal(p.records.subtitles[0].text,"ሰላም");assert.equal(p.records.soundCues[0].cue,"rain");
});
test("AI movie drafts survive project migration and JSON backup",()=>{
 const p=migrateProject({schemaVersion:3,title:"Old film",aiDrafts:[{id:"d1",task:"screenplay",language:"am",content:"አማርኛ screenplay"}]});
 assert.equal(p.schemaVersion,5);assert.equal(p.aiDrafts.length,1);
 const restored=restoreProject(serializeProject(p));assert.equal(restored.aiDrafts[0].content,"አማርኛ screenplay");
});
test("department records can be created and deleted",()=>{
 const p=createProject();const item=createRecord(p,"characters",{name:"ANTENEH",wardrobe:"black hoodie"});assert.equal(p.records.characters.length,1);assert.equal(deleteRecord(p,"characters",item.id),true);assert.equal(p.records.characters.length,0);
});
test("unknown department collections are rejected",()=>{
 const p=createProject();assert.throws(()=>createRecord(p,"payments",{amount:10}),/Unknown production department/);
});
test("scene creation requires a title and adds scene numbering",()=>{
 const p=createProject();assert.throws(()=>createScene(p,{name:""}));const a=createScene(p,{name:"INT. ቤት",location:"Addis Ababa"});const b=createScene(p,{name:"EXT. መንገድ"});assert.equal(a.number,1);assert.equal(b.number,2);
});
test("scene references in storyboard and shot plans are validated",()=>{
 const p=createProject();const s=createScene(p,{name:"INT. ቤት"});createRecord(p,"shots",{sceneId:s.id,shot:"1"});createRecord(p,"storyboards",{sceneId:s.id,frame:1});assert.equal(validateProject(p).valid,true);
 p.records.shots[0].sceneId="missing";assert.equal(validateProject(p).valid,false);
});
test("Fountain export preserves title and Amharic screenplay",()=>{
 const p=createProject();p.title="ህልውና";p.screenplay="INT. ቤት - NIGHT\n\nሰላም\nእንዴት ነህ?";assert.match(buildFountain(p),/Title: ህልውና/);assert.match(buildFountain(p),/እንዴት ነህ/);
});
test("shot CSV escapes commas and quotes",()=>{
 const p=createProject();createRecord(p,"shots",{scene:"Scene A",shot:"1",purpose:'he said "go, now"'});const csv=buildShotCsv(p);assert.match(csv,/"he said ""go, now"""/);assert.match(csv,/Scene A/);
});
test("SRT and VTT exports format subtitles",()=>{
 const p=createProject();createRecord(p,"subtitles",{start:"00:00:01,000",end:"00:00:02,500",text:"ሰላም"});
 assert.match(buildSrt(p),/1\n00:00:01,000 --> 00:00:02,500\nሰላም/);assert.match(buildVtt(p),/WEBVTT/);assert.match(buildVtt(p),/00:00:01.000 --> 00:00:02.500/);
});
test("budget summary calculates ETB planned, actual and variance",()=>{
 const p=createProject();createRecord(p,"budgetItems",{item:"camera",planned:"15000",actual:"12000"});createRecord(p,"budgetItems",{item:"transport",planned:"5000",actual:"6000"});
 assert.deepEqual(budgetSummary(p),{planned:20000,actual:18000,variance:2000,currency:"ETB"});
});
test("quality rubric totals 100 points and only manual evidence counts",()=>{
 const p=createProject();assert.equal(QUALITY_RUBRIC.reduce((s,g)=>s+g.max,0),100);assert.equal(qualitySummary(p.qualityEvidence).score,0);
 p.qualityEvidence.story=[true,true,true];assert.equal(qualitySummary(p.qualityEvidence).score,20);assert.equal(qualitySummary(p.qualityEvidence).checked,3);
});
test("readiness milestone requires real screenplay, scene, cast, shots and QA",()=>{
 const p=createProject();assert.equal(getReadiness(p).done,0);p.logline="ሀሳብ";p.synopsis="ታሪክ";p.screenplay="INT. ቤት";p.records.characters.push({id:"c",name:"A"});createScene(p,{name:"INT. ቤት"});createRecord(p,"shots",{shot:"1"});createRecord(p,"productionTasks",{task:"call sheet"});createRecord(p,"soundCues",{cue:"room tone"});createRecord(p,"subtitles",{text:"hello"});p.qualityEvidence.story=[true];assert.ok(getReadiness(p).percent>0);
});
test("Director prompt includes Amharic instruction and locked character continuity",()=>{
 const p=createProject();p.title="ቀሪው";p.records.characters.push({name:"ANTENEH",appearance:"fictional Ethiopian man",wardrobe:"black hoodie",arc:"learns courage"});
 const prompt=buildDirectorPrompt(p,"storyboard","am");assert.match(prompt,/አማርኛ/);assert.match(prompt,/ANTENEH/);assert.match(prompt,/black hoodie/);assert.match(prompt,/Do not claim audio/);
});
test("Director prompt has department-specific tasks",()=>{
 const p=createProject();assert.match(buildDirectorPrompt(p,"finance","en"),/ETB budget/);assert.match(buildDirectorPrompt(p,"vfx","en"),/VFX shot briefs/);
});
test("Amharic project names remain valid in exported filenames",()=>{
 assert.match(safeFilename("ቀሪው ፊልም"),/ቀሪው-ፊልም/);
});
test("model registry accurately marks external runtimes and open licenses",()=>{
 assert.equal(MODEL_CATALOG.llm.id,"google/gemma-4-e4b-it");assert.equal(MODEL_CATALOG.llm.license,"Apache-2.0");
 assert.equal(MODEL_CATALOG.video.id,"SJTU-DENG-Lab/WaveForcing-1.3B");assert.equal(MODEL_CATALOG.video.license,"Apache-2.0");assert.equal(MODEL_CATALOG.video.space,"hugging-apps/wave-forcing");
 assert.equal(MODEL_CATALOG.video.highQualityAlternative.id,"Lightricks/LTX-2.5");assert.equal(MODEL_CATALOG.video.highQualityAlternative.license,"LTX-2.x Community License");assert.equal(MODEL_CATALOG.video.localFallback.license,"Apache-2.0");assert.match(MODEL_CATALOG.video.localFallback.vram,/8.19 GB/);
 assert.equal(MODEL_CATALOG.tts[0].id,"gabar-tech/chatterbox-amharic");assert.equal(MODEL_CATALOG.tts[0].license,"CC-BY-SA-4.0 adapter + MIT base");assert.equal(MODEL_CATALOG.tts[1].id,"Lab-et/omnivoice-amharic");assert.match(MODEL_CATALOG.tts[1].license,/CC-BY-NC-4.0/);assert.equal(MODEL_CATALOG.tts.length,2);
});

test("video editor metadata survives schema migration and JSON backup",()=>{
 const p=restoreProject(serializeProject({schemaVersion:4,title:"Old film",videoEdit:{assets:[{id:"a",name:"scene.mp4",kind:"video",offset:4,duration:8,sourceIn:1}],settings:{width:1280,height:720,fps:24,bitrate:2600000}}}));
 assert.equal(p.schemaVersion,5);assert.equal(p.videoEdit.assets[0].name,"scene.mp4");assert.equal(p.videoEdit.assets[0].sourceIn,1);
});
