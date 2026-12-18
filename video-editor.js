const CANVAS_URL = "https://esm.sh/@webav/av-canvas@1.2.8?bundle";
const CLIP_URL = "https://esm.sh/@webav/av-cliper@1.2.8?bundle";
let apiPromise = null, api = null, editor = null;

export const H264_CODEC_PREFERENCES = Object.freeze([
  "avc1.42E01F",
  "avc1.4D401F",
  "avc1.64001F",
  "avc1.42E032"
]);

export async function chooseSupportedVideoCodec(combinator, settings) {
  if (!combinator || typeof combinator.isSupported !== "function") return null;
  for (const videoCodec of H264_CODEC_PREFERENCES) {
    try {
      if (await combinator.isSupported({ ...settings, videoCodec })) return videoCodec;
    } catch {
      // A browser may reject an unsupported profile; continue to the next one.
    }
  }
  return null;
}

export function createVideoEditState() {
  return {version:1,settings:{width:1280,height:720,fps:24,bitrate:2600000},assets:[]};
}
export function normalizeVideoEdit(value) {
  const d=createVideoEditState(),v=value&&typeof value==="object"?value:{},s=v.settings||{};
  return {
    version:1,
    settings:{
      width:[720,1280].includes(Number(s.width))?Number(s.width):1280,
      height:[720,1280].includes(Number(s.height))?Number(s.height):720,
      fps:[24,25,30].includes(Number(s.fps))?Number(s.fps):24,
      bitrate:[1800000,2600000,4500000,6500000].includes(Number(s.bitrate))?Number(s.bitrate):2600000
    },
    assets:Array.isArray(v.assets)?v.assets.filter(a=>a&&typeof a.id==="string"&&["video","audio","image","title"].includes(a.kind)).map(a=>({
      id:a.id,blobId:typeof a.blobId==="string"?a.blobId:a.id,name:String(a.name||"Media").slice(0,180),kind:a.kind,
      mime:String(a.mime||""),size:Math.max(0,Number(a.size)||0),mediaDuration:Math.max(0,Number(a.mediaDuration)||0),
      sourceIn:Math.max(0,Number(a.sourceIn)||0),duration:Math.max(.1,Number(a.duration)||3),
      offset:Math.max(0,Number(a.offset)||0),track:a.track==="audio"?"audio":a.track==="text"?"text":"video",
      volume:Math.min(2,Math.max(0,Number(a.volume??1))),text:String(a.text||"").slice(0,4000),
      fontSize:[36,44,54,64].includes(Number(a.fontSize))?Number(a.fontSize):44
    })): []
  };
}
export function fitMediaRect(mediaWidth,mediaHeight,canvasWidth,canvasHeight,fitMode="contain") {
  const mw=Math.max(1,Number(mediaWidth)||1),mh=Math.max(1,Number(mediaHeight)||1);
  const cw=Math.max(1,Number(canvasWidth)||1),ch=Math.max(1,Number(canvasHeight)||1);
  const scale=fitMode==="cover"?Math.max(cw/mw,ch/mh):Math.min(cw/mw,ch/mh);
  const width=mw*scale,height=mh*scale;
  return {x:(cw-width)/2,y:(ch-height)/2,width,height};
}
export function getTimelineDuration(assets=[]) {
  return assets.reduce((max,a)=>Math.max(max,(Number(a.offset)||0)+(Number(a.duration)||0)),0);
}
export function splitTimelineAsset(assets,id,playhead,idFactory) {
  const i=assets.findIndex(a=>a.id===id);if(i<0)throw new Error("Clip not found.");
  const a=assets[i],part=Number(playhead)-Number(a.offset);
  if(!Number.isFinite(part)||part<.1||part>Number(a.duration)-.1)throw new Error("Move the playhead inside the selected clip before splitting.");
  const second={...a,id:idFactory(),name:a.name+" (B)",offset:Number(a.offset)+part,duration:Number(a.duration)-part,
    sourceIn:["image","title"].includes(a.kind)?Number(a.sourceIn||0):Number(a.sourceIn||0)+part};
  assets[i]={...a,name:a.name+" (A)",duration:part};assets.splice(i+1,0,second);return {first:assets[i],second};
}
export function buildVideoSrt(assets=[]) {
  const ts=n=>{let ms=Math.max(0,Math.round(n*1000)),h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),r=ms%1000;return [h,m,s].map(x=>String(x).padStart(2,"0")).join(":")+","+String(r).padStart(3,"0")};
  return assets.filter(a=>a.kind==="title"&&a.text.trim()).sort((a,b)=>a.offset-b.offset)
    .map((a,i)=>(i+1)+"\n"+ts(a.offset)+" --> "+ts(a.offset+a.duration)+"\n"+a.text.trim()+"\n").join("\n");
}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const makeId=()=>"clip_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,8);
function t(am,en,lang){return lang==="am"?am:en;}

export function renderVideoEditor(language,project) {
  const s=normalizeVideoEdit(project.videoEdit),clips=s.assets.slice().sort((a,b)=>a.track.localeCompare(b.track)||a.offset-b.offset).map(a=>
    '<article class="ve-clip" data-ve-id="'+esc(a.id)+'"><div class="ve-clip-head"><div><strong>'+esc(a.name)+'</strong><small>'+a.track.toUpperCase()+" · "+a.kind.toUpperCase()+" · "+(a.size/1048576).toFixed(1)+' MB</small></div><span class="tag info">'+a.duration.toFixed(1)+'s</span></div>'+
    '<div class="ve-fields"><label>Start (s)<input type="number" min="0" step=".1" data-ve-field="offset" value="'+a.offset.toFixed(1)+'"></label>'+
    (["image","title"].includes(a.kind)?"":'<label>Source IN<input type="number" min="0" step=".1" data-ve-field="sourceIn" value="'+a.sourceIn.toFixed(1)+'"></label>')+
    '<label>Duration (s)<input type="number" min=".1" step=".1" data-ve-field="duration" value="'+a.duration.toFixed(1)+'"></label>'+
    (a.track==="audio"||a.kind==="video"?'<label>Volume<input type="number" min="0" max="2" step=".1" data-ve-field="volume" value="'+a.volume.toFixed(1)+'"></label>':"")+
    '</div><div class="ve-clip-actions"><button class="button button-small button-ghost" data-ve-action="up">↑</button><button class="button button-small button-ghost" data-ve-action="down">↓</button><button class="button button-small button-ghost" data-ve-action="split">Split at playhead</button><button class="button button-small button-danger" data-ve-action="remove">Remove</button></div></article>'
  ).join("");
  return '<div class="page-head"><div><div class="eyebrow">POST-PRODUCTION · WEBAV</div><h1>'+t("የመጨረሻ ፊልም ኤዲተር","Final Video Editor",language)+'</h1><p>'+t("ቪዲዮ፣ ምስል፣ ድምፅና ንዑስ ጽሑፍ አዋህድ፤ MP4 አውጣ።","Assemble video, images, audio and subtitles; export MP4 locally.",language)+'</p></div><div class="head-actions"><span class="tag good">MIT · Local rendering</span><span class="tag info">MP4 H.264/AAC</span></div></div>'+
  '<section class="panel"><div class="panel-head"><h2>1. Device compatibility</h2><button class="button button-ghost button-small" id="veCheck">Check device</button></div><div class="notice info" id="veStatus">Check browser/encoder support before importing large files.</div><div class="ve-cap-grid"><div><small>WebCodecs</small><strong id="veWebCodecs">Not checked</strong></div><div><small>H.264 / AAC</small><strong id="veCodec">Not checked</strong></div><div><small>Browser storage</small><strong id="veStorage">Not checked</strong></div></div><p class="tiny">WebAV 1.2.8 (MIT) loads from esm.sh on first use. Media files stay in this browser profile; they are not uploaded to a server.</p></section>'+
  '<div class="grid grid-2 ve-main-grid"><section class="panel"><div class="panel-head"><h2>2. Preview monitor</h2><span class="tag info" id="vePreviewState">Ready</span></div><div class="ve-preview" id="vePreview"><div class="ve-preview-placeholder">Preview appears after the editor loads.</div></div><div class="ve-transport"><button class="button" id="vePlay">▶ Play</button><button class="button button-ghost" id="vePause">Ⅱ Pause</button><button class="button button-ghost" id="veStart">↤ Start</button><span id="veTime">00:00.0</span></div><label class="ve-scrub">Playhead <input id="vePlayhead" type="range" min="0" max="1" step=".1" value="0"><span id="veDuration">0.0s</span></label></section>'+
  '<section class="panel"><div class="panel-head"><h2>3. Add media</h2><span class="tag good">Local only</span></div><div class="field"><label for="veFiles">Video / image / audio files</label><input id="veFiles" type="file" multiple accept="video/mp4,.mp4,.m4v,image/*,audio/*"></div><p class="tiny">Best compatibility: MP4 H.264/AAC, JPG/PNG/WebP, MP3/M4A/WAV. File limit: 350 MB each.</p><div class="divider"></div><div class="field"><label for="veText">Amharic title / subtitle</label><textarea id="veText" rows="3" maxlength="4000" placeholder="ሰላም ኢትዮጵያ"></textarea></div><div class="field-grid"><div class="field"><label for="veTextDuration">Duration (s)</label><input id="veTextDuration" type="number" min=".5" max="120" value="4"></div><div class="field"><label for="veFont">Font size</label><select id="veFont"><option>36</option><option selected>44</option><option>54</option><option>64</option></select></div></div><button class="button button-ghost" id="veAddText">＋ Add title / subtitle</button><div class="divider"></div><div class="field-grid"><div class="field"><label for="veCanvas">Canvas</label><select id="veCanvas"><option value="landscape" '+(s.settings.width===1280?"selected":"")+'>16:9 · 720p</option><option value="portrait" '+(s.settings.width===720?"selected":"")+'>9:16 · 720×1280</option></select></div><div class="field"><label for="veFps">Frame rate</label><select id="veFps"><option value="24" '+(s.settings.fps===24?"selected":"")+'>24 FPS</option><option value="25" '+(s.settings.fps===25?"selected":"")+'>25 FPS</option><option value="30" '+(s.settings.fps===30?"selected":"")+'>30 FPS</option></select></div></div><p class="tiny">'+t("Portrait 9:16 ሲመረጥ landscape ቪዲዮ ሙሉ ስክሪኑን እንዲሞላ በመሀል ይቆረጣል፤ ዋናውን ገጸ ባህሪ በመሀል አቆይ።","Portrait 9:16 center-crops landscape media to fill the frame; keep the main subject centered.",language)+'</p><button class="button button-ghost" id="veApply">Apply canvas</button></section></div>'+
  '<section class="panel"><div class="panel-head"><h2>4. Timeline & tracks</h2><span class="tag info" id="veClipCount">'+s.assets.length+' clips</span></div><p class="tiny">Change Start, Source IN, Duration or Volume. Reorder clips with ↑ / ↓. Set playhead, then Split at playhead.</p><div id="veTimeline" class="ve-timeline">'+(clips||'<div class="empty">No clips yet. Add media above.</div>')+'</div><div class="ve-summary"><span>Total duration</span><strong id="veTotal">'+getTimelineDuration(s.assets).toFixed(1)+' s</strong></div></section>'+
  '<section class="panel"><div class="panel-head"><h2>5. Final MP4 export</h2><span class="tag good">H.264/AAC</span></div><div class="notice warn">Start with a 5–15 second test. Feature-length exports may exceed Android RAM, thermal or encoder limits. Keep the screen open and the device cool.</div><div class="ve-export-row"><div><small>Approximate output size</small><strong id="veEstimate">0 MB</strong></div><button class="button" id="veExport">Export MP4</button></div><div class="ve-progress" id="veProgressWrap" hidden><div id="veProgress"></div></div><p class="tiny" id="veExportStatus">MP4 is encoded on this device. Availability depends on its H.264/AAC WebCodecs support.</p><div class="form-actions"><button class="button button-ghost" id="veSrt">Download subtitle SRT</button><button class="button button-ghost" id="veClear">Clear timeline</button></div></section>'+
  '<section class="panel"><h2>Privacy & limitations</h2><p class="tiny">Media files are stored locally in IndexedDB; export uses browser OPFS where available. Project JSON backups include timeline metadata but not source media bytes. This is a lightweight editor, not a full desktop NLE; advanced colour grading, multicam, keyframe automation and professional VFX are not included.</p></section>';
}
function ensureState(project){project.videoEdit=normalizeVideoEdit(project.videoEdit);return project.videoEdit;}
function status(message,kind="info"){const e=editor?.root?.querySelector("#veStatus");if(e){e.textContent=message;e.className="notice "+kind;}}
function toast(message){editor?.toast?.(message);}
function refreshTimeline(){
  if(!editor?.root)return;
  const all=editor.root.querySelector("#veTimeline"),state=ensureState(editor.project);
  const temp=document.createElement("div");temp.innerHTML=renderVideoEditor(editor.language,editor.project);
  all.innerHTML=temp.querySelector("#veTimeline").innerHTML;
  const total=getTimelineDuration(state.assets);
  editor.root.querySelector("#veTotal").textContent=total.toFixed(1)+" s";
  editor.root.querySelector("#veDuration").textContent=total.toFixed(1)+"s";
  editor.root.querySelector("#veClipCount").textContent=state.assets.length+" clips";
  editor.root.querySelector("#veEstimate").textContent=((state.settings.bitrate*total)/8/1048576).toFixed(1)+" MB";
  const scrub=editor.root.querySelector("#vePlayhead");scrub.max=String(Math.max(.1,total));scrub.value=String(Math.min(editor.playhead,total));
  editor.root.querySelector("#veTime").textContent=fmt(editor.playhead);
}
function fmt(n){const m=Math.floor(n/60),s=Math.floor(n%60),d=Math.floor((n%1)*10);return String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+"."+d;}
function changed(){editor.onChange?.();refreshTimeline();}
async function loadApi(){
  if(api)return api;
  if(!apiPromise)apiPromise=Promise.all([import(CANVAS_URL),import(CLIP_URL)]).then(([c,l])=>{
    api={AVCanvas:c.AVCanvas,MP4Clip:l.MP4Clip,AudioClip:l.AudioClip,ImgClip:l.ImgClip,VisibleSprite:l.VisibleSprite,Combinator:l.Combinator};
    if(Object.values(api).some(x=>!x))throw new Error("WebAV modules did not expose the required editor APIs.");
    return api;
  }).catch(e=>{apiPromise=null;throw new Error("Could not load WebAV. Check your internet connection and reload the editor. "+e.message);});
  return apiPromise;
}
function key(blobId){return editor.project.id+":"+blobId;}
async function dbPut(blobId,blob){
  const db=await editor.dbOpen();return new Promise((resolve,reject)=>{
    const tx=db.transaction("mediaAssets","readwrite");tx.objectStore("mediaAssets").put(blob,key(blobId));
    tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)};
  });
}
async function dbGet(blobId){
  const db=await editor.dbOpen();return new Promise((resolve,reject)=>{
    const tx=db.transaction("mediaAssets","readonly"),r=tx.objectStore("mediaAssets").get(key(blobId));
    r.onsuccess=()=>{db.close();resolve(r.result||null)};r.onerror=()=>{db.close();reject(r.error)};
  });
}
async function dbDelete(blobId){
  const db=await editor.dbOpen();return new Promise((resolve,reject)=>{
    const tx=db.transaction("mediaAssets","readwrite");tx.objectStore("mediaAssets").delete(key(blobId));
    tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)};
  });
}
function kindOf(file){return file.type.startsWith("video/")?"video":file.type.startsWith("image/")?"image":file.type.startsWith("audio/")?"audio":"";}
async function metadata(file,kind){
  if(kind==="image"){const b=await createImageBitmap(file),m={duration:4,width:b.width,height:b.height};b.close();return m;}
  const media=document.createElement(kind==="video"?"video":"audio"),url=URL.createObjectURL(file);
  try{media.preload="metadata";media.muted=true;media.playsInline=true;media.src=url;
    await new Promise((ok,no)=>{media.onloadedmetadata=ok;media.onerror=()=>no(new Error("Codec not supported. Try MP4 H.264/AAC for video or MP3/M4A for audio."));});
    return {duration:media.duration,width:media.videoWidth||0,height:media.videoHeight||0};
  }finally{media.pause?.();media.removeAttribute("src");media.load();URL.revokeObjectURL(url);}
}

export function createGeneratedMediaAsset(project,file,{name="AI-generated media",kind="",mime=""}={},meta={},id=makeId()){
  const resolvedKind=kind||kindOf(file);
  if(!["video","audio","image"].includes(resolvedKind))throw new Error("Generated media must be video, audio or image.");
  const resolvedMime=String(mime||file?.type||"");
  const size=Math.max(0,Number(file?.size)||0);
  if(!size)throw new Error("Generated media file is empty.");
  if(size>350*1048576)throw new Error("Generated media exceeds the 350 MB per-file limit.");
  const duration=resolvedKind==="image"?4:Number(meta.duration);
  if(!Number.isFinite(duration)||duration<=0)throw new Error("Generated media duration could not be read.");
  project.videoEdit=normalizeVideoEdit(project.videoEdit);
  const assets=project.videoEdit.assets;
  const offset=resolvedKind==="audio"?getTimelineDuration(assets.filter(a=>a.track==="audio")):getTimelineDuration(assets.filter(a=>a.track!=="audio"));
  const asset={id,blobId:id,name:String(name||"AI-generated media").slice(0,180),kind:resolvedKind,mime:resolvedMime,size,
    mediaDuration:duration,sourceIn:0,duration,offset,track:resolvedKind==="audio"?"audio":"video",volume:1,text:"",fontSize:44};
  return asset;
}

export async function addGeneratedMediaToProject(project,dbOpen,blob,options={}){
  if(!project||typeof dbOpen!=="function")throw new Error("Project storage is unavailable.");
  const kind=options.kind||kindOf(blob);
  if(!["video","audio","image"].includes(kind))throw new Error("Unsupported generated media type.");
  const mime=options.mime||blob?.type||({video:"video/mp4",audio:"audio/wav",image:"image/png"}[kind]);
  const source=blob?.type?blob:new Blob([blob],{type:mime});
  const meta=await metadata(source,kind);
  const asset=createGeneratedMediaAsset(project,source,{...options,kind,mime},meta);
  const db=await dbOpen();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction("mediaAssets","readwrite");
    tx.objectStore("mediaAssets").put(source,project.id+":"+asset.blobId);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error||new Error("Could not store generated media."));
    tx.onabort=()=>reject(tx.error||new Error("Generated media storage was cancelled."));
  }).finally(()=>db.close());
  project.videoEdit.assets.push(asset);
  return asset;
}
function drawTitle(asset){
  const w=editor.settings.width,h=editor.settings.height,c=document.createElement("canvas");c.width=w;c.height=h;
  const x=c.getContext("2d");if(!x)throw new Error("Canvas rendering is unavailable.");
  const font=asset.fontSize||44;x.font="700 "+font+"px system-ui, 'Noto Sans Ethiopic', sans-serif";
  const max=w*.88,lines=[];let line="";
  for(const word of asset.text.split(/\s+/)){const next=line?line+" "+word:word;if(x.measureText(next).width>max&&line){lines.push(line);line=word;}else line=next;}
  if(line)lines.push(line);const lh=font*1.32,bh=lines.length*lh+42,top=h-bh-h*.06;
  x.fillStyle="rgba(0,0,0,.62)";x.fillRect(w*.05,top,w*.9,bh);x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.shadowColor="#000";x.shadowBlur=4;
  lines.forEach((line,i)=>x.fillText(line,w/2,top+21+lh*(i+.5),max-20));
  return createImageBitmap(c);
}
async function makeClip(asset,blob){
  const a=await loadApi();
  if(asset.kind==="title")return new a.ImgClip(await drawTitle(asset));
  let clip=asset.kind==="video"?new a.MP4Clip(blob.stream(),{audio:{volume:asset.volume}}):
    asset.kind==="audio"?new a.AudioClip(blob.stream(),{volume:asset.volume}):new a.ImgClip(blob.stream());
  await clip.ready;
  if(asset.kind!=="image"&&asset.sourceIn>0){const parts=await clip.split(asset.sourceIn*1e6);parts[0].destroy();clip=parts[1];await clip.ready;}
  if(asset.kind!=="image"&&asset.duration<clip.meta.duration/1e6-.05){const parts=await clip.split(asset.duration*1e6);parts[1].destroy();clip=parts[0];await clip.ready;}
  return clip;
}
async function addSprite(asset){
  const blob=asset.kind==="title"?null:await dbGet(asset.blobId);
  if(asset.kind!=="title"&&!blob)throw new Error("Source file missing in this browser. Re-import "+asset.name+".");
  const clip=await makeClip(asset,blob||new Blob()),a=await loadApi(),sprite=new a.VisibleSprite(clip);
  await sprite.ready;sprite.time.offset=asset.offset*1e6;sprite.time.duration=asset.duration*1e6;
  sprite.zIndex=asset.track==="audio"?0:asset.track==="text"?20:5;
  if(asset.kind!=="audio"){
    const meta=clip.meta,fitMode=editor.settings.height>editor.settings.width?"cover":"contain";
    const rect=fitMediaRect(meta.width,meta.height,editor.settings.width,editor.settings.height,fitMode);
    sprite.rect.w=rect.width;sprite.rect.h=rect.height;sprite.rect.x=rect.x;sprite.rect.y=rect.y;
  }
  await editor.canvas.addSprite(sprite);editor.sprites.set(asset.id,sprite);
}
async function ensureCanvas(force=false){
  if(editor.canvas&&!force)return editor.canvas;
  if(editor.canvas)editor.canvas.destroy();
  const a=await loadApi(),host=editor.root.querySelector("#vePreview");host.innerHTML="";
  editor.canvas=new a.AVCanvas(host,{bgColor:"#05080d",width:editor.settings.width,height:editor.settings.height});
  editor.sprites.clear();editor.canvas.on("timeupdate",us=>setPlayhead(us/1e6));
  for(const asset of ensureState(editor.project).assets){
    try{await addSprite(asset);}catch(e){toast(e.message);}
  }
  return editor.canvas;
}
function setPlayhead(n){
  editor.playhead=Math.max(0,Math.min(getTimelineDuration(ensureState(editor.project).assets),n));
  const range=editor.root.querySelector("#vePlayhead");if(range)range.value=String(editor.playhead);
  const time=editor.root.querySelector("#veTime");if(time)time.textContent=fmt(editor.playhead);
}
async function capability(){
  const has=typeof VideoEncoder!=="undefined"&&typeof VideoDecoder!=="undefined"&&typeof AudioEncoder!=="undefined"&&typeof AudioDecoder!=="undefined"&&typeof OffscreenCanvas!=="undefined";
  editor.root.querySelector("#veWebCodecs").textContent=has?"Available":"Not available";
  editor.root.querySelector("#veStorage").textContent=typeof navigator.storage?.getDirectory==="function"?"IndexedDB + OPFS":"IndexedDB only";
  if(!has){editor.videoCodec=null;editor.root.querySelector("#veCodec").textContent="Missing";status("Your browser lacks one or more WebCodecs APIs required for MP4 export. Use a current Chrome-based browser or render through the Kaggle FFmpeg workflow.","warn");return false;}
  const a=await loadApi();
  const videoCodec=await chooseSupportedVideoCodec(a.Combinator,{width:editor.settings.width,height:editor.settings.height,bitrate:editor.settings.bitrate});
  editor.videoCodec=videoCodec;
  editor.root.querySelector("#veCodec").textContent=videoCodec?"H.264 + AAC ready · "+videoCodec:"Encoder unavailable";
  status(videoCodec?"Device check passed using "+videoCodec+". Test a short export before a longer film.":"No supported H.264/AAC encoder profile was found. Render the final MP4 with the Kaggle FFmpeg workflow.","warn");return Boolean(videoCodec);
}
async function importFiles(files){
  await loadApi();await ensureCanvas();
  const state=ensureState(editor.project);
  for(const file of files){
    const kind=kindOf(file);if(!kind)continue;
    if(kind==="video"&&!["mp4","m4v"].includes(String(file.name).split(".").pop().toLowerCase())){toast("Use an H.264 MP4/M4V source. MOV/WebM are not supported by this editor decoder.");continue;}
    if(file.size>350*1048576){toast("File exceeds the 350 MB per-file limit.");continue;}
    try{
      const meta=await metadata(file,kind);if(!Number.isFinite(meta.duration)||meta.duration<=0)throw new Error("Media duration could not be read.");
      const id=makeId(),offset=kind==="audio"?0:getTimelineDuration(state.assets.filter(a=>a.track!=="audio"));
      const asset={id,blobId:id,name:file.name,kind,mime:file.type,size:file.size,mediaDuration:meta.duration,sourceIn:0,duration:meta.duration,offset,track:kind==="audio"?"audio":"video",volume:1,text:"",fontSize:44};
      await dbPut(id,file);state.assets.push(asset);await addSprite(asset);setPlayhead(offset);changed();
    }catch(e){toast("Could not add "+file.name+": "+e.message);}
  }
}
async function addText(){
  const text=editor.root.querySelector("#veText").value.trim(),duration=Number(editor.root.querySelector("#veTextDuration").value);
  if(!text)throw new Error("Enter Amharic or English text first.");
  if(!Number.isFinite(duration)||duration<.5||duration>120)throw new Error("Text duration must be 0.5–120 seconds.");
  const asset={id:makeId(),blobId:"",name:text.slice(0,55),kind:"title",mime:"image/png",size:0,mediaDuration:duration,sourceIn:0,duration,offset:editor.playhead,track:"text",volume:1,text,fontSize:Number(editor.root.querySelector("#veFont").value)};
  ensureState(editor.project).assets.push(asset);await addSprite(asset);editor.root.querySelector("#veText").value="";changed();
}
async function updateField(id,field,value){
  const a=ensureState(editor.project).assets.find(x=>x.id===id);if(!a)return;
  const n=Number(value);if(!Number.isFinite(n))throw new Error("Enter a valid number.");
  if(field==="offset"&&n>=0)a.offset=n;
  else if(field==="duration"&&n>=.1&&n<=7200)a.duration=n;
  else if(field==="sourceIn"&&n>=0&&n<a.mediaDuration)a.sourceIn=n;
  else if(field==="volume"&&n>=0&&n<=2)a.volume=n;
  else throw new Error("Value outside allowed range.");
  if(!["image","title"].includes(a.kind)&&a.sourceIn+a.duration>a.mediaDuration)a.duration=Math.max(.1,a.mediaDuration-a.sourceIn);
  const old=editor.sprites.get(id);if(old){editor.canvas.removeSprite(old);editor.sprites.delete(id);}
  await addSprite(a);changed();
}
function reorder(id,delta){
  const all=ensureState(editor.project).assets,a=all.find(x=>x.id===id);if(!a)return;
  const group=all.filter(x=>x.track===a.track),i=group.findIndex(x=>x.id===id),j=i+delta;if(j<0||j>=group.length)return;
  const other=group[j],x=all.indexOf(a),y=all.indexOf(other);[all[x],all[y]]=[all[y],all[x]];
  if(a.track!=="audio"){let pos=0;all.filter(x=>x.track!=="audio").forEach(x=>{x.offset=pos;pos+=x.duration;const sp=editor.sprites.get(x.id);if(sp)sp.time.offset=x.offset*1e6;});}
  changed();
}
async function split(id){
  const assets=ensureState(editor.project).assets;const result=splitTimelineAsset(assets,id,editor.playhead,makeId);
  await addSprite(result.second);const firstSprite=editor.sprites.get(id);if(firstSprite)firstSprite.time.duration=result.first.duration*1e6;
  changed();
}
async function remove(id){
  const assets=ensureState(editor.project).assets,i=assets.findIndex(x=>x.id===id);if(i<0)return;
  const [a]=assets.splice(i,1),sprite=editor.sprites.get(id);if(sprite)editor.canvas.removeSprite(sprite);editor.sprites.delete(id);
  if(a.blobId&&!assets.some(x=>x.blobId===a.blobId))try{await dbDelete(a.blobId);}catch{}
  changed();
}
async function clearAll(){
  if(!confirm("Remove all timeline clips and stored source files for this project?"))return;
  const s=ensureState(editor.project);for(const sp of editor.sprites.values())editor.canvas.removeSprite(sp);editor.sprites.clear();
  for(const id of new Set(s.assets.map(a=>a.blobId).filter(Boolean)))try{await dbDelete(id);}catch{}
  s.assets=[];setPlayhead(0);changed();
}
function safeName(v){return String(v||"antenehe-film").normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu,"-").replace(/^-|-$/g,"").slice(0,60)||"antenehe-film";}
function download(url,name){const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();}
async function saveStream(stream,name){
  if(typeof navigator.storage?.getDirectory==="function"){
    const root=await navigator.storage.getDirectory(),handle=await root.getFileHandle(name,{create:true}),writer=await handle.createWritable();
    await stream.pipeTo(writer);const file=await handle.getFile(),url=URL.createObjectURL(file);download(url,name);
    setTimeout(()=>{URL.revokeObjectURL(url);root.removeEntry(name).catch(()=>{});},300000);return;
  }
  const parts=[];let bytes=0,reader=stream.getReader();
  while(true){const x=await reader.read();if(x.done)break;bytes+=x.value.byteLength;if(bytes>120*1048576){await reader.cancel();throw new Error("In-memory export exceeds 120 MB. Use OPFS-capable Chrome or shorten the video.");}parts.push(x.value);}
  const url=URL.createObjectURL(new Blob(parts,{type:"video/mp4"}));download(url,name);setTimeout(()=>URL.revokeObjectURL(url),300000);
}
async function exportMp4(){
  const assets=ensureState(editor.project).assets,total=getTimelineDuration(assets);
  if(!assets.some(a=>a.track!=="audio"))throw new Error("Add at least one video, image or title clip.");
  if(!(total>0&&total<=7200))throw new Error("Timeline duration must be between 0 and 120 minutes.");
  if(!await capability())throw new Error("This Android/browser device did not pass the H.264/AAC test.");
  const estimated=editor.settings.bitrate*total/8/1048576;
  if(typeof navigator.storage?.getDirectory!=="function"&&estimated>120)throw new Error("Estimated file exceeds the 120 MB safe memory-export limit.");
  const btn=editor.root.querySelector("#veExport");btn.disabled=true;
  editor.root.querySelector("#veProgressWrap").hidden=false;
  try{
    const combo=await editor.canvas.createCombinator({width:editor.settings.width,height:editor.settings.height,fps:editor.settings.fps,bitrate:editor.settings.bitrate,videoCodec:editor.videoCodec,audio:true});
    combo.on("OutputProgress",p=>{editor.root.querySelector("#veProgress").style.width=Math.round(p*100)+"%";editor.root.querySelector("#veExportStatus").textContent="Rendering locally: "+Math.round(p*100)+"%";});
    const stream=combo.output({maxTime:total*1e6});await saveStream(stream,safeName(editor.project.title)+"-final.mp4");
    editor.root.querySelector("#veExportStatus").textContent="MP4 export completed. Check Downloads / Files.";
  }finally{btn.disabled=false;}
}
function downloadSrt(){
  const value=buildVideoSrt(ensureState(editor.project).assets);if(!value)throw new Error("Add text overlays first.");
  const url=URL.createObjectURL(new Blob([value],{type:"text/plain;charset=utf-8"}));download(url,safeName(editor.project.title)+".srt");setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export async function bindVideoEditor(root,context){
  destroyVideoEditor();const project=context.project;ensureState(project);
  editor={root,project,language:context.language,onChange:context.onChange,toast:context.toast,dbOpen:context.dbOpen,settings:{...project.videoEdit.settings},canvas:null,sprites:new Map(),playhead:0,videoCodec:null};
  root.querySelector("#veCheck").onclick=async()=>{try{await loadApi();await ensureCanvas();await capability();}catch(e){status(e.message,"danger");}};
  root.querySelector("#veFiles").onchange=async e=>{try{await importFiles(Array.from(e.target.files||[]));}catch(err){status(err.message,"danger");}e.target.value="";};
  root.querySelector("#veAddText").onclick=async()=>{try{await loadApi();await ensureCanvas();await addText();}catch(e){toast(e.message);}};
  root.querySelector("#vePlay").onclick=async()=>{try{await ensureCanvas();const end=getTimelineDuration(project.videoEdit.assets);if(editor.playhead>=end)setPlayhead(0);editor.canvas.play({start:editor.playhead*1e6,end:end*1e6});}catch(e){toast(e.message);}};
  root.querySelector("#vePause").onclick=()=>editor.canvas?.pause();
  root.querySelector("#veStart").onclick=async()=>{editor.canvas?.pause();setPlayhead(0);await editor.canvas?.previewFrame(0);};
  root.querySelector("#vePlayhead").oninput=async e=>{setPlayhead(Number(e.target.value));if(editor.canvas)await editor.canvas.previewFrame(editor.playhead*1e6);};
  root.querySelector("#veApply").onclick=async()=>{const portrait=root.querySelector("#veCanvas").value==="portrait";editor.settings.width=portrait?720:1280;editor.settings.height=portrait?1280:720;editor.settings.fps=Number(root.querySelector("#veFps").value);project.videoEdit.settings={...editor.settings};await ensureCanvas(true);context.onChange?.();await capability();};
  root.querySelector("#veTimeline").addEventListener("click",async e=>{const b=e.target.closest("[data-ve-action]");if(!b)return;const id=b.closest("[data-ve-id]")?.dataset.veId;if(!id)return;try{const act=b.dataset.veAction;if(act==="up")reorder(id,-1);if(act==="down")reorder(id,1);if(act==="split")await split(id);if(act==="remove")await remove(id);}catch(err){toast(err.message);}});
  root.querySelector("#veTimeline").addEventListener("change",async e=>{const field=e.target.closest("[data-ve-field]"),id=field?.closest("[data-ve-id]")?.dataset.veId;if(!field||!id)return;try{await updateField(id,field.dataset.veField,field.value);}catch(err){toast(err.message);refreshTimeline();}});
  root.querySelector("#veExport").onclick=async()=>{try{await ensureCanvas();await exportMp4();}catch(e){root.querySelector("#veExportStatus").textContent=e.message;toast(e.message);}};
  root.querySelector("#veSrt").onclick=()=>{try{downloadSrt();}catch(e){toast(e.message);}};
  root.querySelector("#veClear").onclick=()=>clearAll().catch(e=>toast(e.message));
  try{await loadApi();await ensureCanvas();await capability();}catch(e){status(e.message,"danger");}
  refreshTimeline();
}
export function destroyVideoEditor(){if(editor?.canvas)editor.canvas.destroy();editor=null;}
