import {initStudioAuth,setStudioAuthLanguage} from "./studio-auth.js";
import {renderCloudMediaLab,bindCloudMediaLab} from "./cloud-media-lab.js";
import {renderMovieStudio,bindMovieStudio} from "./movie-studio.js";
import {renderVideoEditor,bindVideoEditor,destroyVideoEditor} from "./video-editor.js";
import {renderKaggleBridge,bindKaggleBridge} from "./kaggle-bridge.js";
import {createSampleFilmProject,isProjectEmpty} from "./sample-film.js";
import {
  APP_VERSION,DEPARTMENTS,FIELDS,QUALITY_RUBRIC,MODEL_CATALOG,
  createProject,migrateProject,createRecord,deleteRecord,createScene,
  validateProject,buildFountain,buildShotCsv,buildSrt,buildVtt,
  budgetSummary,qualitySummary,getReadiness,buildDirectorPrompt,
  serializeProject,restoreProject,safeFilename
} from "./core.js";

const $=s=>document.querySelector(s);
const app=$("#app");
const DB_NAME="antenehe-ai-studio";
const DB_STORE="projects";
const DB_MEDIA_STORE="mediaAssets";
const PROJECT_KEY="current-project";
let project=null,language="am",view="overview",editing=null,promptText="",mediaUrl=null,pendingSampleLoad=false;
let deferredInstallPrompt=null,appInstallCompleted=false;
const titleForView={
 overview:["ዋና ማዕከል","Command Center"],media:["AI Media Lab","AI Media Lab"],director:["AI Film Director","AI Film Director"],movie:["AI Movie Creator","AI Movie Creator"],
 writers:["AI Writers' Room","AI Writers' Room"],screenplay:["Screenplay","Screenplay"],
 characters:["Character Bible","Character Bible"],storyboard:["Storyboard & Previs","Storyboard & Previs"],
 cinematography:["Cinematography","Cinematography"],locations:["Locations & Set Design","Locations & Set Design"],
 production:["Production Manager","Production Manager"],sound:["Sound Department","Sound Department"],
 post:["Post-production","Post-production"],vfx:["VFX & Motion Graphics","VFX & Motion Graphics"],
 localization:["Localization & Subtitles","Localization & Subtitles"],quality:["የፊልም ጥራት ቁጥጥር","Film Quality Control"],
 marketing:["Marketing & Distribution","Marketing & Distribution"],finance:["Budget & Finance","Budget & Finance"],
 editor:["የመጨረሻ ፊልም ኤዲተር","Final Video Editor"],
 settings:["ቅንብሮች","Settings"]
};
const $t=(am,en)=>language==="am"?am:en;
function esc(v=""){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function openDb(){
 return new Promise((resolve,reject)=>{
  if(!("indexedDB" in window)){reject(new Error("IndexedDB unavailable"));return;}
  const req=indexedDB.open(DB_NAME,2);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(DB_STORE))db.createObjectStore(DB_STORE);
  if(!db.objectStoreNames.contains(DB_MEDIA_STORE))db.createObjectStore(DB_MEDIA_STORE);};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
async function dbGet(){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(DB_STORE,"readonly"),r=tx.objectStore(DB_STORE).get(PROJECT_KEY);
  r.onsuccess=()=>{db.close();resolve(r.result||null)};r.onerror=()=>{db.close();reject(r.error)};
 });
}
async function dbPut(value){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(DB_STORE,"readwrite");
  tx.objectStore(DB_STORE).put(value,PROJECT_KEY);
  tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{db.close();reject(tx.error)};
 });
}
async function loadProject(){
 try{const p=await dbGet();if(p)return migrateProject(p)}catch{}
 try{const raw=localStorage.getItem("antenehe-platinum-v3")||localStorage.getItem("antenehe-ai-studio-v2")||localStorage.getItem("antenehe-ai-studio-v1");if(raw)return migrateProject(JSON.parse(raw))}catch{}
 return createProject();
}
let saveTimer=null;
function scheduleSave(){
 $("#saveStatus").textContent=$t("◌ በማስቀመጥ ላይ","◌ Saving locally");
 clearTimeout(saveTimer);
 saveTimer=setTimeout(async()=>{
  project.updatedAt=new Date().toISOString();
  try{await dbPut(project);$("#saveStatus").textContent=$t("● በመሳሪያህ ተቀምጧል","● Saved on this device")}
  catch{try{localStorage.setItem("antenehe-platinum-v3",JSON.stringify(project));$("#saveStatus").textContent=$t("● በBrowser ተቀምጧል","● Saved in browser")}catch{$("#saveStatus").textContent=$t("⚠ Storage full — backup አውርድ","⚠ Storage full — export backup")}}
 },250);
}
function toast(message){
 const el=document.createElement("div");el.className="toast";el.textContent=message;document.body.append(el);setTimeout(()=>el.remove(),2600);
}
function isStandaloneApp(){
 return Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true || appInstallCompleted);
}
function installStatusCopy(){
 if(isStandaloneApp())return [$t("በስልክህ ላይ ተጭኗል","Installed on this device"),"good"];
 if(deferredInstallPrompt)return [$t("ለመጫን ዝግጁ ነው","Ready to install"),"good"];
 return [$t("የBrowser መጫኛ መመሪያ አለ","Browser install instructions available"),"info"];
}
function syncInstallControls(){
 const [status,statusKind]=installStatusCopy();
 document.querySelectorAll("[data-install-status]").forEach(node=>{
  node.textContent=status;node.className="tag "+statusKind;
 });
 document.querySelectorAll("[data-install-app]").forEach(button=>{
  const installed=isStandaloneApp();
  button.disabled=installed;
  button.textContent=installed?$t("ተጭኗል","Installed"):deferredInstallPrompt?$t("መተግበሪያውን ጫን","Install app"):$t("የመጫን ደረጃዎች","Show install steps");
  button.setAttribute("aria-label",button.textContent);
  button.dataset.installMode=installed?"installed":deferredInstallPrompt?"prompt":"guide";
 });
}
function renderInstallPanel(){
 const [status,statusKind]=installStatusCopy();
 const installed=isStandaloneApp();
 return '<section class="panel install-panel" aria-labelledby="installPanelTitle">'+
  '<div class="install-panel-main"><div class="install-mark" aria-hidden="true">A<span>+</span></div>'+
  '<div class="install-copy"><div class="eyebrow">YOUR STUDIO · YOUR DEVICE</div>'+
   '<h2 id="installPanelTitle">'+$t("Antenehe AI STUDIO በስልክህ ላይ ጫን","Install Antenehe AI STUDIO on your device")+'</h2>'+
   '<p>'+$t("እንደ App በHome Screen ላይ አስቀምጠው። በራሱ መስኮት ይከፈታል፤ የProject ውሂብህም በዚህ Browser ውስጥ ይቆያል።","Add it to your Home Screen and open it in its own app window. Your film project remains stored in this browser on this device.")+'</p>'+
   '<span class="tag '+statusKind+'" data-install-status>'+status+'</span></div>'+
  '<button class="button install-action" type="button" data-install-app '+(installed?"disabled":"")+'>'+(installed?$t("ተጭኗል","Installed"):deferredInstallPrompt?$t("መተግበሪያውን ጫን","Install app"):$t("የመጫን ደረጃዎች","Show install steps"))+'</button></div>'+
  '<details class="install-help"><summary>'+$t("በእጅ የመጫኛ መመሪያ","Manual installation instructions")+'</summary>'+
   '<div class="install-help-grid">'+
    '<section><h3>Android · Chrome</h3><ol><li>'+$t("በChrome የላይኛውን ⋮ Menu ክፈት።","Open the ⋮ menu in Chrome.")+'</li><li>'+$t("'Install app' ወይም 'Add to Home screen' ምረጥ።","Choose Install app or Add to Home screen.")+'</li><li>'+$t("'Install' አረጋግጥ፤ አዶው በስልክህ ላይ ይታያል።","Confirm Install. The Studio icon appears on your phone.")+'</li></ol></section>'+
    '<section><h3>iPhone / iPad · Safari</h3><ol><li>'+$t("በSafari ክፈትና Share ጫን።","Open in Safari and tap Share.")+'</li><li>'+$t("'Add to Home Screen' ምረጥ።","Choose Add to Home Screen.")+'</li><li>'+$t("'Open as Web App' አብራና 'Add' ጫን።","Enable Open as Web App, then tap Add.")+'</li></ol></section>'+
    '<section><h3>Desktop · Chrome / Edge</h3><ol><li>'+$t("በAddress bar ያለውን Install አዶ ጫን።","Select the Install icon in the address bar.")+'</li><li>'+$t("ወይም Browser Menu ክፈትና 'Install Antenehe AI STUDIO' ምረጥ።","Or open the browser menu and choose Install Antenehe AI STUDIO.")+'</li><li>'+$t("በኮምፒውተርህ Apps ውስጥ ይታያል።","It will appear in your computer's apps.")+'</li></ol></section>'+
   '</div>'+
   '<p class="install-footnote">'+$t("Offline ሲሆን የተቀመጠው App shell እና local project መስራት ይችላሉ፤ AI generation እና የርቀት ሞዴሎች Internet ይፈልጋሉ።","The cached app shell and local projects can open offline. AI generation and remote models still require an internet connection.")+'</p>'+
  '</details></section>';
}
async function requestAppInstall(button){
 if(isStandaloneApp()){toast($t("Studio በዚህ መሣሪያ ላይ ተጭኗል።","The Studio is already installed on this device."));return;}
 if(!deferredInstallPrompt){
  const guide=button.closest(".install-panel")?.querySelector(".install-help");
  if(guide){guide.open=true;guide.scrollIntoView({behavior:"smooth",block:"nearest"});}
  toast($t("የBrowser የመጫኛ ደረጃዎችን ተከተል።","Follow the browser installation steps."));
  return;
 }
 const installEvent=deferredInstallPrompt;deferredInstallPrompt=null;syncInstallControls();
 try{
  await installEvent.prompt();
  const choice=await installEvent.userChoice;
  toast(choice?.outcome==="accepted"?$t("የመጫኛ ማረጋገጫ ተቀብሏል።","Install confirmation accepted."):$t("መጫኑ ተሰርዟል፤ በBrowser Menu እንደገና ሞክር።","Installation was dismissed. You can retry from the browser menu."));
 }catch{
  const guide=button.closest(".install-panel")?.querySelector(".install-help");if(guide)guide.open=true;
  toast($t("የBrowser መጫኛ መመሪያውን ተጠቀም።","Use the manual browser installation instructions."));
 }finally{syncInstallControls();}
}
function syncConnectionStatus(){
 const banner=$("#offlineBanner");if(!banner)return;
 banner.hidden=Boolean(navigator.onLine);
 banner.textContent=navigator.onLine?"":$t("Offline ነህ። Local project እና የተቀመጠው App shell ይሰራሉ፤ AI generation ግን Internet ይፈልጋል።","You are offline. Local projects and the cached app shell remain available; AI generation requires internet.");
}
function download(content,type,name){
 const url=URL.createObjectURL(new Blob([content],{type}));
 const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function backup(){download(serializeProject(project),"application/json;charset=utf-8",safeFilename(project.title)+".antenehe.json");}
function exportFile(kind){
 if(kind==="fountain")download(buildFountain(project),"text/plain;charset=utf-8",safeFilename(project.title)+".fountain");
 if(kind==="shots")download(buildShotCsv(project),"text/csv;charset=utf-8",safeFilename(project.title)+"-shots.csv");
 if(kind==="srt")download(buildSrt(project),"text/plain;charset=utf-8",safeFilename(project.title)+".srt");
 if(kind==="vtt")download(buildVtt(project),"text/vtt;charset=utf-8",safeFilename(project.title)+".vtt");
 if(kind==="prompt")download(promptText,"text/plain;charset=utf-8",safeFilename(project.title)+"-director-prompt.txt");
}
function pageHead(kicker,title,desc,actions=""){
 return '<div class="page-head"><div><div class="eyebrow">'+kicker+'</div><h1>'+title+'</h1><p>'+desc+'</p></div><div class="head-actions">'+actions+'</div></div>';
}
function panel(title,body,extra=""){
 return '<section class="panel '+extra+'"><div class="panel-head"><h2>'+title+'</h2></div>'+body+'</section>';
}
function stat(label,value,foot,cls=""){
 return '<div class="stat-card"><div class="stat-label">'+label+'</div><div class="stat-value '+cls+'">'+value+'</div><div class="stat-foot">'+foot+'</div></div>';
}
function button(label,action,cls="button"){
 return '<button class="'+cls+'" data-action="'+action+'">'+label+'</button>';
}
function headerExport(label,kind){return '<button class="button button-ghost button-small" data-export="'+kind+'">↓ '+label+'</button>';}
function sceneOptions(selected=""){
 return '<option value="">— '+$t("ትዕይንት ምረጥ","Select scene")+' —</option>'+project.scenes.map(s=>'<option value="'+esc(s.id)+'" '+(selected===s.id?"selected":"")+'>'+s.number+'. '+esc(s.name)+'</option>').join("");
}
function render(){
 const title=titleForView[view]||["",""];
 $("#viewTitle").textContent=title[language==="am"?0:1];
 document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 document.querySelectorAll("[data-mobile-go]").forEach(b=>b.classList.toggle("active",b.dataset.mobileGo===view));
 const pages={overview:renderOverview,media:()=>renderCloudMediaLab(language,project),director:renderDirector,movie:()=>renderMovieStudio(language,project),writers:renderWriters,screenplay:renderScreenplay,characters:renderCharacters,storyboard:renderStoryboard,cinematography:renderCinematography,locations:renderLocations,production:renderProduction,sound:renderSound,post:renderPost,vfx:renderVfx,localization:renderLocalization,quality:renderQuality,marketing:renderMarketing,finance:renderFinance,editor:()=>renderVideoEditor(language,project),settings:renderSettings};
 app.innerHTML=(pages[view]||renderOverview)();
 bindPage();
 syncInstallControls();
 if(view==="settings"||view==="media"){
  app.insertAdjacentHTML("beforeend",renderKaggleBridge(language,project));
  bindKaggleBridge(app,{language,project,onOpenEditor:()=>go("editor"),toast});
 }
 if(view==="media")bindCloudMediaLab(app,{language,toast,project,onChange:scheduleSave});
 if(view==="movie")bindMovieStudio(app,{language,project,onChange:scheduleSave,onNavigate:go,toast});
 if(view==="editor")bindVideoEditor(app,{language,project,onChange:scheduleSave,toast,dbOpen:openDb}).catch(err=>toast(err.message));
}
function renderOverview(){
 const r=getReadiness(project),q=qualitySummary(project.qualityEvidence),b=budgetSummary(project);
 const sampleButton='<button class="button button-ghost" data-action="load-sample">'+$t("ናሙና ፊልም ጫን","Load sample film")+'</button>';
 const sampleOffer=isProjectEmpty(project)?'<section class="panel sample-offer"><div class="panel-head"><h2>'+$t("ስቱዲዮው ዝግጁ ነው፤ ናሙና ፕሮጀክት ጫን","Start with a complete sample project")+'</h2><span class="tag info">Original sample</span></div><p>'+$t("5 ትዕይንቶች፣ 3 ገጸ ባህሪያት፣ 8 storyboard prompts፣ ድምፅ፣ subtitles እና ETB በጀት ያለውን ሙሉ ናሙና በአንድ ጫንታ ጀምር።","Start with an original five-scene film containing three characters, eight storyboard prompts, sound cues, subtitles and an ETB budget.")+'</p></section>':'';
 const sampleConfirm=pendingSampleLoad?'<div class="sample-confirm-backdrop"><section class="panel sample-confirm" role="alertdialog" aria-modal="true" aria-labelledby="sampleConfirmTitle" aria-describedby="sampleConfirmDescription"><h2 id="sampleConfirmTitle">'+$t("አሁኑን ፕሮጀክት መተካት?","Replace the current project?")+'</h2><p id="sampleConfirmDescription">'+$t("ናሙናው አሁኑን የፊልም ፕሮጀክት ይተካል። ከመቀጠልህ በፊት Settings ውስጥ JSON Backup አውርድ።","The sample will replace the current film project. Download a JSON Backup from Settings before continuing.")+'</p><div class="form-actions"><button class="button" data-action="confirm-load-sample">'+$t("ናሙናውን ጫን","Replace with sample")+'</button><button class="button button-ghost" data-action="cancel-load-sample" autofocus>'+$t("ሰርዝ","Cancel")+'</button></div></section></div>':'';
 const departments=DEPARTMENTS.map(d=>'<button class="module-card" data-go="'+d.id+'"><span class="module-icon">'+d.icon+'</span><b>'+(language==="am"?d.am:d.name)+'</b><small>'+d.desc+'</small><div class="tag '+((d.collection?(project.records[d.collection]||[]).length:project.screenplay?1:0)?"good":"")+'" style="margin-top:8px">'+(d.collection?(project.records[d.collection]||[]).length:project.screenplay?1:0)+' '+$t("መዝገቦች","records")+'</div></button>').join("");
 return pageHead("PROFESSIONAL AI AMHARIC MOVIE MAKING STUDIO",esc(project.title),$t("የፊልም ፕሮጀክትህን ከታሪክ እስከ የመጨረሻ ጥራት ቁጥጥር በአንድ ማዕከል አስተዳድር።","Manage the complete film workflow from story development to final quality review."),'<button class="button" data-go="movie">✦ '+$t("AI Movie Creator","AI Movie Creator")+'</button>'+sampleButton)+
 '<div class="panel hero-panel"><div class="eyebrow">ETHIOPIAN CINEMA · AMHARIC FIRST · PROFESSIONAL WORKFLOW</div><h2>'+$t("የኢትዮጵያ ታሪኮች። በሙያዊ የፊልም ምርት ሂደት።","Ethiopian stories. Professional film production workflow.")+'</h2><p>'+$t("14 የሥራ ክፍሎችን፣ AI Movie Creator፣ AI Film Director እና የፕሮጀክት ቀጣይነትን ያገናኝ። የፕሮጀክትህ ውሂብ በመሳሪያህ ላይ ይቆያል።","Connect 14 production departments, AI Movie Creator, AI Film Director and project continuity. Your project data stays on your device.")+'</p><div class="pill-row"><span class="tag good">● IndexedDB local storage</span><span class="tag info">Amharic / English</span><span class="tag info">'+$t("Cloud AI አለ · የአጠቃቀም ገደቦች","Cloud AI · daily usage limits")+'</span><span class="tag warn">'+$t("Local Models አማራጭ ናቸው","Local models are optional")+'</span></div></div>'+
 '<details class="overview-advanced"><summary>'+$t("ተጨማሪ መረጃ እና ቅንብሮች","Project details and settings")+'</summary><div class="overview-advanced-body">'+
 renderInstallPanel()+
 '<div class="notice info" style="margin-top:10px">'+$t("የሂደት ማጠናቀቅ የሰነድና የዝግጅት ደረጃዎችን ብቻ ይቆጥራል፤ ፊልሙ ተጠናቋል ወይም የቪዲዮ ጥራት ተረጋግጧል ማለት አይደለም። የመጨረሻ QC ነጥብ በተመረመረ ማስረጃ ብቻ ይሞላል።","Workflow completion counts planning milestones only; it does not mean the film is finished or video quality has been verified. Final QC is scored only from reviewed evidence.")+'</div>'+
 '<div class="grid grid-4" style="margin-top:14px">'+stat($t("የሂደት ማጠናቀቅ","Workflow completion"),r.percent+"%",r.done+" / "+r.total+" "+$t("የሂደት ደረጃዎች","milestones"),"gold")+stat($t("ትዕይንቶች","Scenes"),project.scenes.length,$t("የተመዘገቡ","registered"))+stat($t("የሥራ መዝገቦች","Production records"),DEPARTMENTS.reduce((n,d)=>n+(d.collection?(project.records[d.collection]||[]).length:0),0),$t("በ14 ክፍሎች","across 14 departments"))+stat($t("QC ነጥብ","QC score"),q.score+"/100",q.checked+"/"+q.count+" "+$t("የተፈተሹ መስፈርቶች","checks evidenced"))+'</div>'+
 '<div class="grid grid-2" style="margin-top:14px">'+panel($t("የፕሮጀክት መለያ","Project identity"),'<div class="field-grid"><div class="field"><label>'+$t("የፊልም ስም","Film title")+'</label><input data-project="title" value="'+esc(project.title)+'"></div><div class="field"><label>'+$t("ዘውግ","Genre")+'</label><select data-project="genre">'+["ድራማ","ኮሜዲ","ስለላ / Thriller","Romance","Documentary","Historical","Action","Other"].map(x=>'<option '+(project.genre===x?"selected":"")+'>'+x+'</option>').join("")+'</select></div><div class="field"><label>Format</label><select data-project="format">'+["Short film","Feature film","Series","Documentary","Commercial"].map(x=>'<option '+(project.format===x?"selected":"")+'>'+x+'</option>').join("")+'</select></div><div class="field"><label>Language</label><select data-project="language"><option value="am" '+(project.language==="am"?"selected":"")+'>Amharic</option><option value="en" '+(project.language==="en"?"selected":"")+'>English</option><option value="multi" '+(project.language==="multi"?"selected":"")+'>Multilingual</option></select></div></div><div class="field"><label>Logline</label><textarea data-project="logline">'+esc(project.logline)+'</textarea></div><div class="field"><label>Synopsis / የታሪኩ ማጠቃለያ</label><textarea data-project="synopsis">'+esc(project.synopsis)+'</textarea></div><div class="form-actions">'+button($t("ወደ Story Lab","Open Story Lab"),"go:writers","button button-ghost")+'</div>')+panel($t("የምርት ሂደት","Production pipeline"),'<div class="metric-bar"><span style="width:'+r.percent+'%"></span></div><div class="list" style="margin-top:12px">'+r.items.map(([id,name,done])=>'<div class="list-row"><div><strong>'+name+'</strong><small>'+id+'</small></div><span class="tag '+(done?"good":"warn")+'">'+(done?"Ready":"Pending")+'</span></div>').join("")+'</div>')+'</div>'+
 
 '</div></details>'+
 '<section class="panel workflow-panel"><div class="panel-head"><div><div class="eyebrow">YOUR PRODUCTION WORKFLOW</div><h2>'+$t("ከሀሳብ እስከ የመጨረሻ ቪዲዮ","From idea to finished video")+'</h2><p>'+$t("በዚህ ቅደም ተከተል ሥራህን አንድ በአንድ አጠናቅቅ።","Follow the sequence to move your film forward one clear step at a time.")+'</p></div></div><div class="workflow-steps"><button class="workflow-step" data-go="movie"><span class="workflow-step-number">01</span><strong>'+$t("ታሪክን በAI ጀምር","Start with AI Movie Creator")+'</strong><small>'+$t("Concept፣ outline፣ screenplay እና ገጸ ባህሪያት።","Concept, outline, screenplay and characters.")+'</small></button><button class="workflow-step" data-go="storyboard"><span class="workflow-step-number">02</span><strong>'+$t("ትዕይንቶችን አቅድ","Plan the visuals")+'</strong><small>'+$t("Storyboard፣ shots እና camera plan።","Storyboard, shot list and camera plan.")+'</small></button><button class="workflow-step" data-go="media"><span class="workflow-step-number">03</span><strong>'+$t("ምስልና ድምፅ ፍጠር","Create media")+'</strong><small>'+$t("AI Media Lab፦ ምስል/ቪዲዮ፤ Audio Studio፦ ድምፅ።","AI Media Lab: images/video; Audio Studio: voice/sound FX.")+'</small></button><button class="workflow-step" data-go="editor"><span class="workflow-step-number">04</span><strong>'+$t("አርትዕ እና አውጣ","Edit and export")+'</strong><small>'+$t("Device ፈትሽ፣ clips አስገባ፣ አጭር MP4 ሞክር።","Check device, import clips and test a short MP4.")+'</small></button></div></section>'+
 ' '<details class="overview-advanced department-advanced"><summary>'+$t("14ቱን የሙያ ክፍሎች ክፈት","Open all 14 professional departments")+'</summary><div class="overview-advanced-body">'+
 <div class="section-title" style="margin:22px 0 10px">14 PRODUCTION DEPARTMENTS</div><div class="module-grid">'+departments+'</div>'+
 '
 '</div></details>'+
 <div class="notice info" style="margin-top:14px">'+$t("AI Movie Creator የፊልም ሀሳብ፣ screenplay፣ ገጸ ባህሪያትና የምርት ሰነዶችን ያዘጋጃል። AI Media Lab ምስልና አጭር ቪዲዮ ያመነጫል። የመጨረሻ ፊልም ለማጠናቀቅ የድምፅ፣ የኤዲቲንግና የቪዲዮ ማዋሃድ ሂደት ይፈልጋል።","AI Movie Creator develops film concepts, screenplays, characters and production documents. AI Media Lab generates images and short video assets. Finishing a film still requires voice, editing and final assembly.")+'</div>'+sampleOffer+sampleConfirm;
}
function renderDirector(){
 return pageHead("DIRECTOR'S CONTROL ROOM","AI Film Director",$t("የፕሮጀክቱን መረጃ ወደ ተወሰነ የAI ሥራ መመሪያ ይቀይራል። ከዚያ በአካባቢህ ባለ ሞዴል ላይ ማስኬድ ወይም ውጤቱን መመለስ ትችላለህ።","Turns your project context into a structured AI task prompt. Run it in a local model, then bring the reviewed output back into the studio."))+
 '<div class="notice info">'+$t("ይህ የDirector orchestration ነው፤ እዚህ የAI መልስ አይፈጠርም። Prompt መፍጠርና መቅዳት ብቻ ነው።","This is the Director orchestration layer; no AI response is generated here. It builds and exports prompts only.")+'</div>'+
 '<div class="grid grid-2">'+panel($t("የDirector ተግባር ምረጥ","Choose Director task"),'<div class="field"><label>'+$t("Department / task","Department / task")+'</label><select id="directorTask">'+DEPARTMENTS.map(d=>'<option value="'+d.prompt+'">'+(language==="am"?d.am:d.name)+'</option>').join("")+'</select></div><div class="field"><label>Output language</label><select id="directorLanguage"><option value="am" '+(language==="am"?"selected":"")+'>Amharic · አማርኛ</option><option value="en">English</option></select></div><div class="field"><label>'+$t("ተጨማሪ መመሪያ","Additional direction")+'</label><textarea id="directorExtra" placeholder="'+$t("ለምሳሌ፦ በአዲስ አበባ የሚካሄድ ዝቅተኛ በጀት ድራማ...","e.g. Low-budget drama set in Addis Ababa...")+'"></textarea></div><div class="form-actions"><button class="button" data-action="build-director">✧ '+$t("Prompt አዘጋጅ","Build Director prompt")+'</button></div>')+panel($t("AI ሞዴል እና አካባቢ","Model and local runtime"),'<p><b>Gemma 4 E2B Mobile QAT</b></p><div class="pill-row"><span class="tag good">Apache 2.0</span><span class="tag info">Open weights</span><span class="tag warn">2.34 GB download</span></div><p class="muted">'+$t("የሞዴሉ የMobile QAT ቅርጽ በዚህ የBrowser app ውስጥ በቀጥታ እንደሚሰራ አልተረጋገጠም። በተስማሚ ኮምፒውተር ላይ በTransformers/PyTorch ወይም በሌላ runtime ይሞክር።","Direct browser inference for this mobile QAT format is not verified. Test it on compatible hardware with Transformers/PyTorch or another matching runtime.")+'</p><a class="button button-ghost" href="https://huggingface.co/'+MODEL_CATALOG.llm.id+'" target="_blank" rel="noopener">Open Gemma model card ↗</a><p class="tiny">'+MODEL_CATALOG.llm.id+'</p>')+'</div>'+
 panel($t("የተዘጋጀ Prompt","Prepared prompt"),'<div id="directorOutput" class="prompt-box">'+$t("እዚህ የDirector prompt ይታያል።","Your Director prompt will appear here.")+'</div><div class="form-actions"><button class="button button-ghost" data-action="copy-prompt">Copy prompt</button><button class="button button-ghost" data-export="prompt">↓ Export .txt</button></div>')+
 panel($t("Open-source tools እና አገናኞች","Open-source tools and connections"),'<div class="grid grid-3">'+toolCard("Ollama","MIT","Local LLM runtime on a desktop / laptop.","https://github.com/ollama/ollama","Local hardware required")+toolCard("ComfyUI","GPL-3.0","Node-based image/video generation workflows.","https://github.com/comfyanonymous/ComfyUI","Local GPU; model license varies")+toolCard("Wan2.1 T2V 1.3B","Apache-2.0","Open video model; model card reports 8.19 GB VRAM.","https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B","Local GPU only")+toolCard("FFmpeg","LGPL-2.1+","Media conversion, probing, muxing and filters.","https://github.com/FFmpeg/FFmpeg","Desktop / server binary")+toolCard("Kdenlive","GPL-3.0","Full non-linear video editor.","https://github.com/KDE/kdenlive","Desktop application")+toolCard("Blender","GPL-3.0","3D, compositing and motion graphics.","https://github.com/blender/blender","Desktop application")+toolCard("Whisper.cpp","MIT","Local speech recognition; check language accuracy.","https://github.com/ggml-org/whisper.cpp","Local CPU/GPU runtime")+toolCard("Amharic OmniVoice TTS","Apache-2.0","Amharic voice model candidate; quality still needs testing.","https://huggingface.co/gheero-Leyu/amharic-omnivoice-tts","612 MB model candidate")+toolCard("Amharic MMS TTS","CC BY 4.0","Small Amharic TTS candidate; attribution required.","https://huggingface.co/natidotnet/mms-tts-amharic-finetuned","36 MB; verify commercial terms")+toolCard("Audacity","GPL-3.0","Dialogue cleanup and audio editing.","https://github.com/audacity/audacity","Desktop application")+toolCard("GIMP","GPL-3.0+","Poster and still-image preparation.","https://github.com/GNOME/gimp","Desktop application")+toolCard("Subtitle Edit","GPL-3.0","Subtitle authoring and timing review.","https://github.com/SubtitleEdit/subtitleedit","Desktop application")+'</div>');
}
function toolCard(name,license,desc,url,note){return '<div class="tool-card"><h3>'+name+'</h3><div class="pill-row"><span class="tag info">'+license+'</span></div><p style="margin-top:8px">'+desc+'</p><span class="tiny">'+note+'</span><div style="margin-top:9px"><a class="button button-small button-ghost" href="'+url+'" target="_blank" rel="noopener">Open tool ↗</a></div></div>';}
function renderWriters(){
 return pageHead("STORY DEVELOPMENT","AI Writers' Room",$t("የታሪኩን መሠረት፣ ግጭት፣ የገጸ ባህሪ ውሳኔና የሶስት ክፍል መዋቅር አዘጋጅ።","Develop the premise, dramatic conflict, character decisions and three-act structure."),'<button class="button button-ghost button-small" data-task="writers">✧ Build AI prompt</button>')+
 '<div class="grid grid-2">'+panel($t("የታሪክ ሀሳብ","Story premise"),'<div class="field"><label>Premise / መነሻ ሀሳብ</label><textarea data-project="premise">'+esc(project.premise)+'</textarea></div><div class="field"><label>Theme / ጭብጥ</label><textarea data-project="theme">'+esc(project.theme)+'</textarea></div><div class="field"><label>Logline</label><textarea data-project="logline">'+esc(project.logline)+'</textarea></div><div class="field"><label>Synopsis</label><textarea data-project="synopsis">'+esc(project.synopsis)+'</textarea></div>')+panel($t("Three-act structure","Three-act structure"),project.acts.map((a,i)=>'<div class="field"><label>'+a.name+'</label><textarea data-act="'+i+'">'+esc(a.summary)+'</textarea></div>').join(""))+'</div>'+
 '<div id="writerPrompt"></div>'+renderRecordsPanel("writers");
}
function renderScreenplay(){
 return pageHead("WRITING ROOM","Screenplay",$t("አማርኛ screenplay ጻፍ፣ አርትዕ አድርግ፣ Fountain ወይም PDF ለማውጣት አዘጋጅ።","Draft and edit Amharic scenes; export Fountain text or print to PDF."),headerExport("Fountain","fountain")+'<button class="button button-ghost button-small" data-action="print-script">Print / PDF</button>')+
 '<div class="notice info">'+$t("የፊልም ውይይት በቋንቋ ባለሙያ መመርመር አለበት። Fountain የጽሑፍ ቅርጽ ነው፤ የፊልም ፋይል አይደለም።","Have a fluent Amharic editor review dialogue. Fountain is a screenplay text format, not a rendered film.")+'</div>'+
 panel($t("Screenplay Editor","Screenplay Editor"),'<div class="field"><label>'+project.title+'</label><textarea id="screenplayEditor" style="min-height:560px;font-family:ui-monospace,monospace;font-size:12px">'+esc(project.screenplay)+'</textarea></div><div class="form-actions"><button class="button" data-task="screenplay">✧ Build scene prompt</button><button class="button button-ghost" data-export="fountain">↓ Export Fountain</button><button class="button button-ghost" data-action="print-script">Print / PDF</button></div><div id="screenplayPrompt"></div>');
}
function renderCharacters(){return pageHead("CAST & CONTINUITY","Character Bible",$t("የገጸ ባህሪያትን መልክ፣ ልብስ፣ ድምፅና የባህሪ ቀጣይነት ቆልፍ።","Lock appearance, wardrobe, voice and character continuity.")+'' )+renderRecordsPanel("characters");}
function renderStoryboard(){return pageHead("VISUAL DEVELOPMENT","Storyboard & Previsualization",$t("Scene-by-scene visual plan፣ frame prompt፣ reference notes እና continuity አዘጋጅ።","Create scene-by-scene visual plans, frame prompts, reference notes and continuity rules."),'<span class="tag warn">Prompt builder · no image generated</span>')+renderRecordsPanel("storyboard")+'<div class="notice info">'+$t("ምስል ፋይል ከመሣሪያህ በቀጥታ ማየት ትችላለህ፤ በዚህ ስሪት ወደ server አይጫንም።","You can preview an image from your device; this release does not upload it to a server.")+'</div><input type="file" id="storyboardImage" accept="image/*"><div id="storyboardPreview"></div>';}
function renderCinematography(){return pageHead("CAMERA DEPARTMENT","Cinematography",$t("Camera plan፣ shot size፣ lens፣ movement፣ lighting እና color intent አዘጋጅ።","Plan shot sizes, lenses, camera movement, lighting and color intent."),headerExport("Shot CSV","shots"))+renderSceneQuickAdd()+renderRecordsPanel("cinematography")+'<div class="notice info">'+$t("Shot በትዕይንት ጋር በScene selector ያገናኝ፤ ይህ ቀጣይነት ለመፈተሽ ይረዳል።","Link each shot to a scene using the scene selector so continuity can be audited.")+'</div>';}
function renderLocations(){return pageHead("ART & LOCATIONS","Locations & Set Design",$t("Location scouting፣ የሴት ዲዛይን፣ props፣ ፈቃድና የቀረጻ አደጋዎችን አደራጅ።","Organize location scouting, set design, props, permits and production risks." )+'' )+renderRecordsPanel("locations");}
function renderProduction(){return pageHead("PRODUCTION MANAGEMENT","Production Manager",$t("Scene breakdown፣ call sheet tasks፣ schedule፣ cast/crew፣ logistics እና safety አስተዳድር።","Manage scene breakdowns, call-sheet tasks, schedules, cast/crew, logistics and safety."))+
 panel($t("አዲስ ትዕይንት","Add scene"),'<form id="sceneForm"><div class="field-grid"><div class="field"><label>Scene title / የትዕይንት ስም</label><input name="name" required></div><div class="field"><label>Location</label><input name="location"></div><div class="field"><label>Time of day</label><select name="time"><option>Day</option><option>Dawn</option><option>Golden hour</option><option>Night</option></select></div><div class="field"><label>Cast</label><input name="cast"></div></div><div class="field"><label>የትዕይንቱ ማጠቃለያ</label><textarea name="summary"></textarea></div><div class="field"><label>Props / እቃዎች</label><input name="props"></div><button class="button" type="submit">＋ '+$t("ትዕይንት ጨምር","Add scene")+'</button></form>')+
 panel($t("የትዕይንት ዝርዝር","Scene breakdown"),project.scenes.length?'<div class="list">'+project.scenes.map(s=>'<div class="list-row"><div><strong>'+s.number+'. '+esc(s.name)+'</strong><small>'+esc(s.location)+' · '+esc(s.time)+' · '+esc(s.cast)+'</small><small>'+esc(s.summary)+'</small></div><button class="button button-small button-danger" data-delete-scene="'+esc(s.id)+'">Delete</button></div>').join("")+'</div>':'<div class="empty">'+$t("ትዕይንት ገና የለም።","No scenes yet.")+'</div>')+renderRecordsPanel("production");}
function renderSceneQuickAdd(){return project.scenes.length?'<div class="notice info">'+$t("ትዕይንቶች ተገኝተዋል፤ Shot records ከታች ሲጨምሩ ትዕይንት ይምረጡ።","Scenes are available; select a scene when adding shot records below.")+'</div>':'<div class="notice warn">'+$t("መጀመሪያ Production Manager ውስጥ ትዕይንት ፍጠር።","Add a scene in Production Manager first.")+'</div>';}
function renderSound(){return pageHead("AUDIO DEPARTMENT","Sound Department",$t("Dialogue recording፣ room tone፣ ambience፣ Foley፣ music cue እና የመዝገብ ፈቃዶችን አደራጅ።","Plan dialogue recording, room tone, ambience, Foley, music cues and usage rights.")) +renderRecordsPanel("sound");}
function renderPost(){return pageHead("POST-PRODUCTION","Post-production",$t("Local media preview፣ edit decision፣ picture lock እና final delivery ቁጥጥር።","Review local media, edit decisions, picture lock and final delivery."))+
 panel($t("የቪዲዮ / ምስል ፋይል በአካባቢ ገምግም","Preview a local video or image"),'<div class="field"><label>MP4 / MOV / WebM / Image</label><input type="file" id="localMedia" accept="video/*,image/*,audio/*"></div><div id="localMediaPreview" class="tiny">'+$t("ፋይሉ በመሣሪያህ ላይ ብቻ ይቆያል።","The file stays on your device.")+'</div><div class="notice info">'+$t("ይህ NLE editor አይደለም። ሙሉ editing ለማድረግ Kdenlive ወይም Shotcut ተጠቀም።","This is not a non-linear editor. Use Kdenlive or Shotcut for full editing.")+'</div>')+renderRecordsPanel("post");}
function renderVfx(){return pageHead("VISUAL EFFECTS","VFX & Motion Graphics",$t("Cleanup፣ compositing፣ tracking፣ green screen እና motion graphics shot list አዘጋጅ።","Plan cleanup, compositing, tracking, green-screen and motion-graphics shots."))+renderRecordsPanel("vfx");}
function renderLocalization(){return pageHead("LANGUAGE & ACCESS","Localization & Subtitles",$t("የአማርኛና English subtitles አዘጋጅ፤ SRT/VTT አውጣ።","Prepare Amharic and English subtitles; export SRT or VTT."),headerExport("SRT","srt")+'<button class="button button-ghost button-small" data-export="vtt">↓ VTT</button>')+renderRecordsPanel("localization")+'<div class="notice warn">'+$t("Subtitle timing፣ line length፣ punctuation እና translation በሰው አርታኢ መመርመር አለበት።","A human editor must review timing, line length, punctuation and translation.")+'</div>';}
function renderQuality(){
 const q=qualitySummary(project.qualityEvidence);
 return pageHead("FINAL QUALITY GATE","Film Quality Control",$t("100-point internal rubric። ነጥብ የሚሰጠው እያንዳንዱን ማረጋገጫ በእጅ ስትፈትሽ ብቻ ነው።","A 100-point internal rubric. Points count only when you manually verify each criterion."))+
 '<div class="grid grid-3">'+stat($t("የQC ነጥብ","QC score"),q.score+"/100",$t("የተረጋገጡ ማስረጃዎች","checks evidenced"),"gold")+stat($t("የተፈተሹ","Completed"),q.checked+"/"+q.count,$t("የተፈተሹ መስፈርቶች","criteria passed"))+stat($t("የምርመራ ሂደት","Review progress"),q.percent+"%",$t("በእጅ የተፈተሹ","manual checks"))+'</div><div class="notice warn">'+$t("ይህ የውስጥ QC መለኪያ ነው፤ የኢትዮጵያ ይፋዊ የሽልማት ወይም የፊልም ምደባ ማረጋገጫ አይደለም። ቪዲዮው ሳይታይ የCinematography ወይም Acting ነጥብ አትስጥ።","This is an internal QC rubric, not an official Ethiopian award or classification. Do not award cinematography or acting points without viewing the footage.")+'</div>'+
 QUALITY_RUBRIC.map(g=>panel(g.label+' <span class="tag info">'+g.max+' pts</span>','<div>'+g.checks.map((c,i)=>'<label class="check-row"><input type="checkbox" data-qc="'+g.id+'" data-index="'+i+'" '+(project.qualityEvidence[g.id]?.[i]?"checked":"")+'><span>'+esc(c)+'</span></label>').join("")+'</div>')).join("")+
 '<div class="form-actions">'+button("Export QC report","export-qc","button button-ghost")+'</div>';
}
function renderMarketing(){return pageHead("AUDIENCE & RELEASE","Marketing & Distribution",$t("Poster brief፣ trailer beat sheet፣ press kit፣ festival submissions እና የልቀት ዕቅድ አዘጋጅ።","Plan poster briefs, trailer beats, press kits, festival submissions and release strategy."))+renderRecordsPanel("marketing");}
function renderFinance(){
 const b=budgetSummary(project),rows=project.records.budgetItems||[];
 return pageHead("PRODUCTION FINANCE","Budget & Finance",$t("የፊልም ወጪዎችን በኢትዮጵያ ብር (ETB) አቅድ፣ እውነተኛ ወጪን ከበጀት ጋር አነጻጽር።","Plan film expenses in Ethiopian Birr (ETB) and compare actual spend against budget."))+
 '<div class="grid grid-3">'+stat("Planned ETB",b.planned.toLocaleString(),$t("የታቀደ በጀት","planned budget"),"gold")+stat("Actual ETB",b.actual.toLocaleString(),$t("የተከፈለ ወጪ","actual spend"))+stat("Variance ETB",b.variance.toLocaleString(),$t("የቀረ / ከበጀት በላይ","remaining / overrun"),b.variance<0?"":"gold")+'</div>'+renderRecordsPanel("finance")+
 '<div class="notice info">'+$t("የተጠቀሱ ዋጋዎችን በደረሰኝና በተረጋገጠ የገበያ ዋጋ አረጋግጥ። ይህ ራስ-ሰር የክፍያ ወይም የባንክ ስርዓት አይደለም።","Verify estimates with quotes and receipts. This is not a payment or banking system.")+'</div>';
}
function renderSettings(){return pageHead("WORKSPACE SETTINGS","Settings & Project Data",$t("Backup፣ restore፣ local storage፣ ነባር ፕሮጀክት ማስገባትና የደህንነት መረጃ።","Backup, restore, local storage, import an existing project and review privacy."))+
 renderInstallPanel()+'<div class="grid grid-2">'+panel($t("Project","ፕሮጀክት"),'<p><b>'+esc(project.title)+'</b></p><p class="tiny">Schema v'+project.schemaVersion+' · '+esc(project.updatedAt)+'</p><div class="form-actions"><button class="button" data-export="json">↓ Export JSON</button><button class="button button-ghost" data-action="import">↑ Restore JSON</button></div>')+panel($t("Privacy and data","ግላዊነትና ውሂብ"),'<div class="notice info">'+$t("ውሂብ በIndexedDB ወይም fallback localStorage ይቀመጣል። ወደ server አይላክም። በየጊዜው JSON backup አውርድ።","Data stays in IndexedDB or fallback localStorage. It is not uploaded to a server. Export a JSON backup regularly.")+'</div>')+'</div>'+
 panel($t("Legacy project import","ነባር ፕሮጀክት ማስገባት"),'<p class="muted">'+$t("የቀድሞው Antenehe AI STUDIO JSON backup ወደ አዲሱ schema ይቀየራል።","The previous Antenehe AI STUDIO JSON backup is migrated into the new project schema.")+'</p><button class="button button-ghost" data-action="import">Choose JSON backup</button>')+
 panel($t("Reset local project","የፕሮጀክት መረጃ ማጥፋት"),'<div class="notice danger">'+$t("ይህ በዚህ browser ያለውን ፕሮጀክት ይተካል። ከመቀጠልህ በፊት backup አድርግ።","This replaces the project in this browser. Back up before continuing.")+'</div><button class="button button-danger" data-action="new-project">Create new project</button>');
}
function renderRecordsPanel(deptId){
 const d=DEPARTMENTS.find(x=>x.id===deptId),collection=d.collection,fields=FIELDS[collection]||FIELDS[deptId]||[],items=project.records[collection]||[];
 const current=editing?.collection===collection?items.find(x=>x.id===editing.id):null;
 const formFields=fields.map(field=>{
  const key=field.key==="scene"?"sceneId":field.key;
  const value=current?.[key]??(field.key==="scene"?"": "");
  let input="";
  if(field.key==="scene"){
   input=project.scenes.length?'<select name="sceneId" required>'+sceneOptions(value)+'</select>':'<select name="sceneId" disabled><option value="">'+$t("መጀመሪያ ትዕይንት ፍጠር","Create a scene first")+'</option></select>';
  }
  else if(field.type==="textarea")input='<textarea name="'+key+'">'+esc(value)+'</textarea>';
  else if(field.type==="select")input='<select name="'+key+'">'+field.options.map(o=>'<option '+(value===o?"selected":"")+'>'+esc(o)+'</option>').join("")+'</select>';
  else input='<input type="'+(field.type==="number"?"number":field.type==="date"?"date":"text")+'" name="'+key+'" value="'+esc(value)+'" '+(field.required?"required":"")+' step="'+(field.type==="number"?"0.01":"any")+'">';
  return '<div class="field '+(field.type==="textarea"?"full":"")+'"><label>'+field.label+(field.required?" *":"")+'</label>'+input+'</div>';
 }).join("");
 const recordCards=items.length?'<div class="list">'+items.slice().reverse().map(item=>{
  const main=item.name||item.task||item.title||item.item||item.scene||item.clip||item.effect||item.cue||item.beat||"Record";
  const sub=Object.entries(item).filter(([k,v])=>!["id","createdAt","status",fields[0]?.key].includes(k)&&v!==""&&v!==null&&k!=="sceneId").slice(0,4).map(([k,v])=>k+": "+v).join(" · ");
  const status=item.status||item.review||"planned";
  return '<div class="list-row"><div style="min-width:0"><strong>'+esc(main)+'</strong><small>'+esc(sub)+'</small><small class="mono">'+esc(item.id)+'</small></div><div class="list-actions"><select class="status-select" data-status-collection="'+collection+'" data-status-id="'+esc(item.id)+'">'+["planned","in progress","review","approved","complete","blocked"].map(s=>'<option '+(status===s?"selected":"")+'>'+s+'</option>').join("")+'</select><button class="button button-small button-ghost" data-edit="'+collection+'" data-edit-id="'+esc(item.id)+'">Edit</button><button class="button button-small button-danger" data-delete="'+collection+'" data-delete-id="'+esc(item.id)+'">×</button></div></div>';
 }).join("")+'</div>':'<div class="empty">'+$t("ገና መዝገብ የለም። ከላይ አንድ መዝገብ ጨምር።","No records yet. Add the first record above.")+'</div>';
 return panel($t("የክፍሉ መዝገብ","Department records")+' · '+items.length,'<form id="recordForm" data-collection="'+collection+'"><div class="field-grid">'+formFields+'</div><div class="form-actions"><button class="button" type="submit">'+(current?$t("ለውጥ አስቀምጥ","Save changes"):$t("መዝገብ ጨምር","Add record"))+'</button>'+(current?'<button class="button button-ghost" type="button" data-action="cancel-edit">Cancel edit</button>':"")+'</div></form><div class="divider"></div>'+recordCards);
}
function bindPage(){
 app.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(b.dataset.go));
 app.querySelectorAll("[data-project]").forEach(el=>el.addEventListener("input",()=>{project[el.dataset.project]=el.value;scheduleSave()}));
 app.querySelectorAll("[data-act]").forEach(el=>el.addEventListener("input",()=>{project.acts[Number(el.dataset.act)].summary=el.value;scheduleSave()}));
 const script=$("#screenplayEditor");if(script)script.addEventListener("input",()=>{project.screenplay=script.value;scheduleSave()});
 const sceneForm=$("#sceneForm");if(sceneForm)sceneForm.onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(sceneForm));try{createScene(project,data);editing=null;scheduleSave();render()}catch(err){toast(err.message)}};
 const recordForm=$("#recordForm");if(recordForm)recordForm.onsubmit=e=>{
  e.preventDefault();const collection=recordForm.dataset.collection,data=Object.fromEntries(new FormData(recordForm));
  if(["shots","storyboards"].includes(collection)&&!data.sceneId){toast($t("መጀመሪያ በProduction Manager ትዕይንት ፍጠር።","Create a scene in Production Manager first."));return;}
  if(editing?.collection===collection){const item=project.records[collection].find(x=>x.id===editing.id);if(item)Object.assign(item,data);editing=null;toast($t("ተዘምኗል","Updated"))}
  else{createRecord(project,collection,data);toast($t("መዝገብ ተጨምሯል","Record added"))}
  scheduleSave();render();
 };
 app.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{editing={collection:b.dataset.edit,id:b.dataset.editId};render()});
 app.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{if(confirm($t("ይህን መዝገብ ማጥፋት?","Delete this record?"))){deleteRecord(project,b.dataset.delete,b.dataset.deleteId);scheduleSave();render()}});
 app.querySelectorAll("[data-status-collection]").forEach(s=>s.onchange=()=>{const item=project.records[s.dataset.statusCollection].find(x=>x.id===s.dataset.statusId);if(item){item.status=s.value;scheduleSave()}});
 app.querySelectorAll("[data-delete-scene]").forEach(b=>b.onclick=()=>{if(confirm($t("ይህን ትዕይንት ማጥፋት?","Delete this scene?"))){const id=b.dataset.deleteScene;project.scenes=project.scenes.filter(s=>s.id!==id);scheduleSave();render()}});
 app.querySelectorAll("[data-qc]").forEach(el=>el.onchange=()=>{const key=el.dataset.qc,index=Number(el.dataset.index);project.qualityEvidence[key]??=[];project.qualityEvidence[key][index]=el.checked;scheduleSave();render()});
 app.querySelectorAll("[data-task]").forEach(b=>b.onclick=()=>{const prompt=buildDirectorPrompt(project,b.dataset.task,language);promptText=prompt;const host=$("#writerPrompt")||$("#screenplayPrompt")||$("#promptOutput");if(host){host.innerHTML='<div class="prompt-box">'+esc(prompt)+'</div><div class="form-actions"><button class="button button-ghost" data-copy-inline>Copy prompt</button></div>';host.querySelector("[data-copy-inline]").onclick=()=>copyText(prompt)}});
 app.querySelectorAll("[data-export]").forEach(b=>b.onclick=()=>exportData(b.dataset.export));
 app.querySelectorAll("[data-action]").forEach(b=>b.onclick=()=>action(b.dataset.action));
 const local=$("#localMedia");if(local)local.onchange=()=>previewLocalMedia(local.files[0],"localMediaPreview");
 const image=$("#storyboardImage");if(image)image.onchange=()=>previewLocalMedia(image.files[0],"storyboardPreview");
 const aiBuild=$("[data-action='build-director']");if(aiBuild)aiBuild.onclick=buildDirector;
}
function previewLocalMedia(file,targetId){
 if(!file)return;const host=$("#"+targetId);if(!host)return;
 if(mediaUrl)URL.revokeObjectURL(mediaUrl);mediaUrl=URL.createObjectURL(file);
 if(file.type.startsWith("video/"))host.innerHTML='<video class="media-preview" controls playsinline src="'+mediaUrl+'"></video>';
 else if(file.type.startsWith("image/"))host.innerHTML='<img class="media-preview" src="'+mediaUrl+'" alt="Local preview">';
 else if(file.type.startsWith("audio/"))host.innerHTML='<audio controls src="'+mediaUrl+'"></audio>';
 host.insertAdjacentHTML("beforeend",'<p class="tiny">'+esc(file.name)+' · '+(file.size/1024/1024).toFixed(1)+' MB · '+$t("ፋይሉ አልተጫነም","not uploaded")+'</p>');
}
function copyText(text){
 if(navigator.clipboard?.writeText){navigator.clipboard.writeText(text).then(()=>toast($t("ተቅድቷል","Copied"))).catch(()=>toast($t("እባክህ በእጅ ቅዳ","Please copy manually")))}
 else toast($t("Clipboard አይደገፍም","Clipboard unavailable"));
}
function buildDirector(){
 const task=$("#directorTask")?.value||"writers",lang=$("#directorLanguage")?.value||language;
 promptText=buildDirectorPrompt(project,task,lang)+($("#directorExtra")?.value?"\n\nADDITIONAL DIRECTOR DIRECTION:\n"+$("#directorExtra").value:"");
 const host=$("#directorOutput");if(host)host.textContent=promptText;
 toast($t("Prompt ተዘጋጅቷል፤ ይህ AI ውጤት አይደለም።","Prompt ready; this is not generated AI output."));
}
function exportData(kind){
 if(kind==="json"){backup();return}
 if(kind==="fountain")download(buildFountain(project),"text/plain;charset=utf-8",safeFilename(project.title)+".fountain");
 if(kind==="shots")download(buildShotCsv(project),"text/csv;charset=utf-8",safeFilename(project.title)+"-shots.csv");
 if(kind==="srt")download(buildSrt(project),"text/plain;charset=utf-8",safeFilename(project.title)+".srt");
 if(kind==="vtt")download(buildVtt(project),"text/vtt;charset=utf-8",safeFilename(project.title)+".vtt");
 if(kind==="prompt")download(promptText,"text/plain;charset=utf-8",safeFilename(project.title)+"-director-prompt.txt");
 if(kind==="qc")download(JSON.stringify({project:project.title,score:qualitySummary(project.qualityEvidence),evidence:project.qualityEvidence,rubric:QUALITY_RUBRIC},null,2),"application/json",safeFilename(project.title)+"-qc-report.json");
}
function loadSampleFilm(){
 try{
  const next=createSampleFilmProject(),validation=validateProject(next);
  if(!validation.valid)throw new Error(validation.errors.join(" "));
  project=next;pendingSampleLoad=false;editing=null;promptText="";
  scheduleSave();render();
  toast($t("ናሙናው ተጭኗል፤ ውሂቡ በዚህ መሣሪያ ላይ ተቀምጧል።","Sample project loaded and queued for local save."));
 }catch(error){
  pendingSampleLoad=false;render();
  toast($t("ናሙናው መጫን አልቻለም፦ ","Could not load sample: ")+error.message);
 }
}
function action(kind){
 if(kind.startsWith("go:")){go(kind.slice(3));return;}
 if(kind==="import")$("#restoreFile").click();
 if(kind==="cancel-edit"){editing=null;render()}
 if(kind==="load-sample"){
  if(isProjectEmpty(project))loadSampleFilm();
  else{pendingSampleLoad=true;render();app.querySelector('[data-action="cancel-load-sample"]')?.focus();}
  return;
 }
 if(kind==="confirm-load-sample"){loadSampleFilm();return;}
 if(kind==="cancel-load-sample"){pendingSampleLoad=false;render();return;}
 if(kind==="print-script")window.print();
 if(kind==="copy-prompt")copyText(promptText);
 if(kind==="export-qc")exportData("qc");
 if(kind==="new-project"&&confirm($t("የአሁኑን ፕሮጀክት በአዲስ መተካት? መጀመሪያ backup አድርግ።","Replace the current project? Export a backup first."))){project=createProject();editing=null;scheduleSave();go("overview")}
 if(kind==="build-director")buildDirector();
}
function setNavOpen(open){
 const sidebar=$("#sidebar"),button=$("#mobileMenu"),backdrop=$("#sidebarBackdrop");
 sidebar.classList.toggle("open",open);
 document.body.classList.toggle("nav-open",open);
 if(backdrop){backdrop.classList.toggle("is-visible",open);backdrop.hidden=!open;backdrop.setAttribute("aria-hidden",String(!open));}
 button?.setAttribute("aria-expanded",String(open));
 if(open)sidebar.querySelector('.nav-item[data-view]')?.focus();
 else if(sidebar.contains(document.activeElement))button?.focus();
}
function go(next){if(view==="editor"&&next!=="editor")destroyVideoEditor();view=next;editing=null;render();setNavOpen(false);window.scrollTo(0,0)}
function wireChrome(){
 void initStudioAuth().catch(error=>{if(navigator.onLine)console.error("Supabase account initialization failed:",error);});
 window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();deferredInstallPrompt=event;syncInstallControls();
 });
 window.addEventListener("appinstalled",()=>{
  appInstallCompleted=true;deferredInstallPrompt=null;syncInstallControls();
  toast($t("Antenehe AI STUDIO በስልክህ ላይ ተጭኗል።","Antenehe AI STUDIO was installed on this device."));
 });
 window.addEventListener("online",()=>{
  syncConnectionStatus();toast($t("Internet ተመልሷል።","Internet connection restored."));
 });
 window.addEventListener("offline",syncConnectionStatus);
 app.addEventListener("click",event=>{
  const button=event.target.closest("[data-install-app]");
  if(button){event.preventDefault();void requestAppInstall(button);}
 });
 syncConnectionStatus();
 document.addEventListener("keydown",event=>{
  if(event.key!=="Escape")return;
  if(pendingSampleLoad){pendingSampleLoad=false;render();app.querySelector('[data-action="load-sample"]')?.focus();return;}
  setNavOpen(false);
 });
 document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.onclick=()=>go(b.dataset.view));
 document.querySelectorAll("[data-mobile-go]").forEach(b=>b.onclick=()=>go(b.dataset.mobileGo));
 document.querySelector("[data-mobile-more]")?.addEventListener("click",()=>setNavOpen(!$("#sidebar").classList.contains("open")));
 $("#mobileMenu").onclick=()=>setNavOpen(!$("#sidebar").classList.contains("open"));
 $("#sidebarBackdrop").onclick=()=>setNavOpen(false);
 $("#exportProject").onclick=backup;
 $("#importButton").onclick=()=>$("#restoreFile").click();
 $("#restoreFile").onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{const imported=restoreProject(await file.text()),validation=validateProject(imported);if(!validation.valid)throw new Error(validation.errors.join(" "));project=imported;scheduleSave();go("overview");toast($t("ፕሮጀክቱ ተመልሷል","Project restored"))}
  catch(err){toast($t("Restore አልተሳካም፦ ","Restore failed: ")+err.message)}
  e.target.value="";
 };
 $("#langToggle").onclick=()=>{
  language=language==="am"?"en":"am";document.documentElement.lang=language;
  setStudioAuthLanguage(language);
  $("#langToggle").textContent=language==="am"?"EN":"አማ";
  document.querySelectorAll(".nav-item span[data-am]").forEach(el=>el.textContent=el.dataset[language]);
  document.querySelectorAll("[data-mobile-go] small[data-am]").forEach(el=>el.textContent=el.dataset[language]);
  render();
 };
}
async function boot(){
 project=await loadProject();wireChrome();render();
 if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js?v=20261213-pwa-v20",{updateViaCache:"none"}).catch(()=>{});
}
boot();
