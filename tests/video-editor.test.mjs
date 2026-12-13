import test from "node:test";
import assert from "node:assert/strict";
import {createVideoEditState,normalizeVideoEdit,getTimelineDuration,splitTimelineAsset,buildVideoSrt,renderVideoEditor} from "../video-editor.js";
test("video editor defaults to 720p landscape and an empty timeline",()=>{const s=createVideoEditState();assert.equal(s.settings.width,1280);assert.equal(s.settings.height,720);assert.deepEqual(s.assets,[]);});
test("metadata normalizes invalid settings and safe asset fields",()=>{const s=normalizeVideoEdit({settings:{width:1,fps:90},assets:[{id:"a",name:"test.mp4",kind:"video",offset:-2,duration:2}]});assert.equal(s.settings.width,1280);assert.equal(s.settings.fps,24);assert.equal(s.assets[0].offset,0);assert.equal(s.assets[0].blobId,"a");});
test("timeline duration respects offsets and clip durations",()=>{assert.equal(getTimelineDuration([{offset:0,duration:5},{offset:4,duration:6}]),10);});
test("split divides source and timeline at playhead",()=>{const a=[{id:"a",blobId:"b",name:"clip.mp4",kind:"video",offset:2,duration:10,sourceIn:3}];const r=splitTimelineAsset(a,"a",7,()=>"b");assert.equal(r.first.duration,5);assert.equal(r.second.offset,7);assert.equal(r.second.duration,5);assert.equal(r.second.sourceIn,8);});
test("split rejects an out-of-clip playhead",()=>{assert.throws(()=>splitTimelineAsset([{id:"a",name:"x",kind:"video",offset:3,duration:4}], "a", 2,()=>"b"),/inside the selected clip/);});
test("subtitle SRT preserves Amharic and milliseconds",()=>{const s=buildVideoSrt([{id:"t",kind:"title",text:"ሰላም ኢትዮጵያ",offset:1.25,duration:2.5}]);assert.match(s,/00:00:01,250 --> 00:00:03,750/);assert.match(s,/ሰላም/);});
test("editor UI exposes device checks, media import and MP4 export",()=>{const html=renderVideoEditor("en",{videoEdit:createVideoEditState()});assert.match(html,/veCheck/);assert.match(html,/veFiles/);assert.match(html,/veExport/);assert.match(html,/RAM/);assert.match(html,/WebAV/);});

import { readFile } from "node:fs/promises";
const videoEditorSource = await readFile(new URL("../video-editor.js", import.meta.url), "utf8");
test("every MP4 export includes the Antenehe AI watermark in the composition",()=>{
  assert.match(videoEditorSource,/async function syncBrandWatermark/);
  assert.match(videoEditorSource,/"Antenehe AI"/);
  assert.match(videoEditorSource,/sprite\.zIndex=100/);
  assert.match(videoEditorSource,/await syncBrandWatermark\(\);\s*const combo=await editor\.canvas\.createCombinator/);
  const html=renderVideoEditor("en",{videoEdit:createVideoEditState()});
  assert.match(html,/Antenehe AI watermark/);
});
