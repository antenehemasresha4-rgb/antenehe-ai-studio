import test from "node:test";
import assert from "node:assert/strict";
import {createVideoEditState,normalizeVideoEdit,getTimelineDuration,splitTimelineAsset,buildVideoSrt,renderVideoEditor,createGeneratedMediaAsset,chooseSupportedVideoCodec,H264_CODEC_PREFERENCES,fitMediaRect} from "../video-editor.js";
test("video editor defaults to 720p landscape and an empty timeline",()=>{const s=createVideoEditState();assert.equal(s.settings.width,1280);assert.equal(s.settings.height,720);assert.deepEqual(s.assets,[]);});
test("metadata normalizes invalid settings and safe asset fields",()=>{const s=normalizeVideoEdit({settings:{width:1,fps:90},assets:[{id:"a",name:"test.mp4",kind:"video",offset:-2,duration:2}]});assert.equal(s.settings.width,1280);assert.equal(s.settings.fps,24);assert.equal(s.assets[0].offset,0);assert.equal(s.assets[0].blobId,"a");});
test("portrait canvas center-crops landscape media to fill 9:16",()=>{
 const r=fitMediaRect(832,480,720,1280,"cover");
 assert.equal(r.height,1280);
 assert.ok(r.width>720);
 assert.ok(r.x<0);
 assert.equal(r.y,0);
});
test("landscape canvas contains the full source without cropping",()=>{
 const r=fitMediaRect(832,480,1280,720,"contain");
 assert.equal(r.width,1248);
 assert.equal(r.height,720);
 assert.equal(r.x,16);
 assert.equal(r.y,0);
});
test("timeline duration respects offsets and clip durations",()=>{assert.equal(getTimelineDuration([{offset:0,duration:5},{offset:4,duration:6}]),10);});
test("split divides source and timeline at playhead",()=>{const a=[{id:"a",blobId:"b",name:"clip.mp4",kind:"video",offset:2,duration:10,sourceIn:3}];const r=splitTimelineAsset(a,"a",7,()=>"b");assert.equal(r.first.duration,5);assert.equal(r.second.offset,7);assert.equal(r.second.duration,5);assert.equal(r.second.sourceIn,8);});
test("split rejects an out-of-clip playhead",()=>{assert.throws(()=>splitTimelineAsset([{id:"a",name:"x",kind:"video",offset:3,duration:4}], "a", 2,()=>"b"),/inside the selected clip/);});
test("subtitle SRT preserves Amharic and milliseconds",()=>{const s=buildVideoSrt([{id:"t",kind:"title",text:"ሰላም ኢትዮጵያ",offset:1.25,duration:2.5}]);assert.match(s,/00:00:01,250 --> 00:00:03,750/);assert.match(s,/ሰላም/);});
test("editor UI exposes device checks, media import and MP4 export",()=>{const html=renderVideoEditor("en",{videoEdit:createVideoEditState()});assert.match(html,/veCheck/);assert.match(html,/veFiles/);assert.match(html,/veExport/);assert.match(html,/RAM/);assert.match(html,/WebAV/);assert.match(html,/center-crops landscape media/);});

test("generated AI video is added to the local editor timeline after existing scenes",()=>{
 const project={id:"project-1",videoEdit:createVideoEditState()};
 project.videoEdit.assets.push({id:"existing",blobId:"existing",name:"scene-01.mp4",kind:"video",mime:"video/mp4",size:1000,mediaDuration:6,sourceIn:0,duration:6,offset:0,track:"video",volume:1,text:"",fontSize:44});
 const blob={size:2000,type:"video/mp4"};
 const asset=createGeneratedMediaAsset(project,blob,{name:"scene-02.mp4",kind:"video"}, {duration:8},"generated-2");
 assert.equal(asset.kind,"video");
 assert.equal(asset.track,"video");
 assert.equal(asset.offset,6);
 assert.equal(asset.duration,8);
 assert.equal(asset.blobId,"generated-2");
});

test("generated Amharic voice-over is saved on the audio track without shifting picture clips",()=>{
 const project={id:"project-2",videoEdit:createVideoEditState()};
 project.videoEdit.assets.push({id:"picture",blobId:"picture",name:"scene.mp4",kind:"video",mime:"video/mp4",size:1000,mediaDuration:10,sourceIn:0,duration:10,offset:0,track:"video",volume:1,text:"",fontSize:44});
 const voice=createGeneratedMediaAsset(project,{size:8000,type:"audio/wav"},{name:"amharic-voice.wav",kind:"audio"},{duration:12},"voice-1");
 assert.equal(voice.track,"audio");
 assert.equal(voice.offset,0);
 assert.equal(voice.duration,12);
});

test("generated media rejects empty and oversized files",()=>{
 const project={id:"project-3",videoEdit:createVideoEditState()};
 assert.throws(()=>createGeneratedMediaAsset(project,{size:0,type:"video/mp4"},{kind:"video"},{duration:4}),/empty/i);
 assert.throws(()=>createGeneratedMediaAsset(project,{size:351*1048576,type:"video/mp4"},{kind:"video"},{duration:4}),/350 MB/i);
});

test("generated dialogue clips append sequentially on the audio track",()=>{
 const project={id:"project-audio",videoEdit:createVideoEditState()};
 const voice1=createGeneratedMediaAsset(project,{size:2000,type:"audio/wav"},{name:"dialogue-01.wav",kind:"audio"},{duration:7},"voice-1");
 project.videoEdit.assets.push(voice1);
 const voice2=createGeneratedMediaAsset(project,{size:2500,type:"audio/wav"},{name:"dialogue-02.wav",kind:"audio"},{duration:5},"voice-2");
 assert.equal(voice1.offset,0);
 assert.equal(voice2.offset,7);
 assert.equal(voice2.track,"audio");
});

test("MP4 export negotiates supported H.264 profiles instead of relying on one high-level codec string", async () => {
  const checked = [];
  const codec = await chooseSupportedVideoCodec({
    isSupported: async ({ videoCodec }) => {
      checked.push(videoCodec);
      return videoCodec === "avc1.42E01F";
    }
  }, { width: 1280, height: 720, bitrate: 2600000 });
  assert.equal(codec, "avc1.42E01F");
  assert.deepEqual(checked, H264_CODEC_PREFERENCES.slice(0, 1));
});

test("MP4 export returns no codec when the browser rejects all H.264 profiles", async () => {
  const codec = await chooseSupportedVideoCodec({ isSupported: async () => false }, { width: 1280, height: 720 });
  assert.equal(codec, null);
});

test("MP4 codec negotiation continues when one profile throws", async () => {
  const codec = await chooseSupportedVideoCodec({
    isSupported: async ({ videoCodec }) => {
      if (videoCodec === H264_CODEC_PREFERENCES[0]) throw new Error("Unsupported profile");
      return videoCodec === H264_CODEC_PREFERENCES[1];
    }
  }, { width: 720, height: 1280, bitrate: 2600000 });
  assert.equal(codec, H264_CODEC_PREFERENCES[1]);
});
