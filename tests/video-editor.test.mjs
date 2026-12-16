import test from "node:test";
import assert from "node:assert/strict";
import {createVideoEditState,normalizeVideoEdit,getTimelineDuration,splitTimelineAsset,buildVideoSrt,renderVideoEditor,appendGeneratedVideoAsset} from "../video-editor.js";
test("video editor defaults to 720p landscape and an empty timeline",()=>{const s=createVideoEditState();assert.equal(s.settings.width,1280);assert.equal(s.settings.height,720);assert.deepEqual(s.assets,[]);});
test("metadata normalizes invalid settings and safe asset fields",()=>{const s=normalizeVideoEdit({settings:{width:1,fps:90},assets:[{id:"a",name:"test.mp4",kind:"video",offset:-2,duration:2}]});assert.equal(s.settings.width,1280);assert.equal(s.settings.fps,24);assert.equal(s.assets[0].offset,0);assert.equal(s.assets[0].blobId,"a");});
test("timeline duration respects offsets and clip durations",()=>{assert.equal(getTimelineDuration([{offset:0,duration:5},{offset:4,duration:6}]),10);});
test("split divides source and timeline at playhead",()=>{const a=[{id:"a",blobId:"b",name:"clip.mp4",kind:"video",offset:2,duration:10,sourceIn:3}];const r=splitTimelineAsset(a,"a",7,()=>"b");assert.equal(r.first.duration,5);assert.equal(r.second.offset,7);assert.equal(r.second.duration,5);assert.equal(r.second.sourceIn,8);});
test("split rejects an out-of-clip playhead",()=>{assert.throws(()=>splitTimelineAsset([{id:"a",name:"x",kind:"video",offset:3,duration:4}], "a", 2,()=>"b"),/inside the selected clip/);});
test("subtitle SRT preserves Amharic and milliseconds",()=>{const s=buildVideoSrt([{id:"t",kind:"title",text:"ሰላም ኢትዮጵያ",offset:1.25,duration:2.5}]);assert.match(s,/00:00:01,250 --> 00:00:03,750/);assert.match(s,/ሰላም/);});
test("editor UI exposes device checks, media import and MP4 export",()=>{const html=renderVideoEditor("en",{videoEdit:createVideoEditState()});assert.match(html,/veCheck/);assert.match(html,/veFiles/);assert.match(html,/veExport/);assert.match(html,/RAM/);assert.match(html,/WebAV/);});

test("generated AI scene is appended after existing timeline clips",()=>{
  const project={id:"film-1",videoEdit:createVideoEditState()};
  project.videoEdit.assets.push({id:"first",blobId:"first",name:"scene-1.mp4",kind:"video",mime:"video/mp4",size:100,mediaDuration:5,sourceIn:0,duration:5,offset:0,track:"video",volume:1});
  const asset=appendGeneratedVideoAsset(project,{name:"scene-2.mp4",size:200,duration:7},"generated-2");
  assert.equal(asset.offset,5);
  assert.equal(asset.duration,7);
  assert.equal(asset.track,"video");
  assert.equal(project.videoEdit.assets.length,2);
  assert.equal(getTimelineDuration(project.videoEdit.assets),12);
});
test("generated AI scene rejects invalid or oversized media metadata",()=>{
  const project={id:"film-1",videoEdit:createVideoEditState()};
  assert.throws(()=>appendGeneratedVideoAsset(project,{name:"bad.mp4",size:0,duration:5},"bad"),/350 MB/);
  assert.throws(()=>appendGeneratedVideoAsset(project,{name:"bad.mp4",size:100,duration:0},"bad"),/duration/);
});
