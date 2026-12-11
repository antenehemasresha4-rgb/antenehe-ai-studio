export const MODEL_ID = "google/gemma-4-E2B-it-qat-mobile-transformers";
export const QUALITY_RUBRIC = [
  {id:"story",label:"Story and screenplay",max:20,checks:["The story has a clear dramatic question and stakes.","Characters make consequential choices.","Dialogue sounds natural when read aloud."]},
  {id:"performance",label:"Performance and emotion",max:15,checks:["Performance direction is playable, not abstract.","Emotional beats are earned and restrained.","Casting and blocking are culturally credible."]},
  {id:"cinematography",label:"Cinematography",max:15,checks:["Every shot has a clear visual intention.","Lens, movement and lighting support the story.","Exposure, focus and composition are controlled."]},
  {id:"continuity",label:"Character and visual continuity",max:10,checks:["Character appearance and wardrobe match the bible.","Props, screen direction and time of day match.","Locations and geography remain consistent."]},
  {id:"language",label:"Amharic dialogue and sound",max:10,checks:["Amharic spelling and idiom were reviewed by a fluent speaker.","Dialogue is intelligible and naturally paced.","Pronunciation, room tone and levels are consistent."]},
  {id:"edit",label:"Editing and pacing",max:10,checks:["Cuts preserve screen direction and eyelines.","Scene rhythm supports tension and clarity.","No accidental jumps, flashes or black frames."]},
  {id:"sound",label:"Sound design and music",max:10,checks:["Dialogue is clean and balanced.","Music supports rather than overwhelms the scene.","Ambience, effects and transitions are intentional."]},
  {id:"culture",label:"Ethiopian cultural authenticity",max:5,checks:["Names, behavior, places and details are researched.","Cultural details are specific, respectful and not stereotyped."]},
  {id:"delivery",label:"Color and final delivery",max:5,checks:["Color and skin tones are consistent.","Exports play correctly with correct aspect ratio and audio sync."]}
];
export function createProject(){
 return {schemaVersion:2,id:crypto.randomUUID?.()||String(Date.now()),title:"አዲስ ፊልም",language:"am",genre:"ድራማ",format:"Short film",logline:"",premise:"",synopsis:"",theme:"",acts:[{name:"Act I",summary:""},{name:"Act II",summary:""},{name:"Act III",summary:""}],screenplay:"",characters:[],scenes:[],shots:[],assets:[],soundCues:[],subtitles:[],productionTasks:[],qualityChecks:{},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
}
export function normalizeProject(input){
 const base=createProject(); if(!input||typeof input!=="object") throw new Error("Invalid project file");
 const p={...base,...input};
 for(const k of ["characters","scenes","shots","assets","soundCues","subtitles","productionTasks","acts"]) if(!Array.isArray(p[k])) p[k]=base[k];
 if(!p.qualityChecks||typeof p.qualityChecks!=="object") p.qualityChecks={};
 if(typeof p.screenplay!=="string") p.screenplay="";
 return p;
}
export function validateProject(p){
 const errors=[];
 if(!p||typeof p.title!=="string"||!p.title.trim()) errors.push("Project title is required.");
 if(!Array.isArray(p.scenes)||!Array.isArray(p.characters)||!Array.isArray(p.shots)) errors.push("Project collections are invalid.");
 const ids=new Set((p.scenes||[]).map(s=>s.id));
 for(const shot of p.shots||[]) if(!ids.has(shot.sceneId)) errors.push("Shot "+shot.id+" refers to a missing scene.");
 return {valid:errors.length===0,errors};
}
export function buildScreenplay(project){return project.screenplay||"";}
export function buildFountain(project){
 const title=(project.title||"Untitled").trim();
 return "Title: "+title+"\nCredit: Written in Antenehe AI STUDIO\n\n"+(project.screenplay||"");
}
export function buildShotCsv(project){
 const esc=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 const rows=[["Scene","Shot","Shot size","Lens","Movement","Action","Audio","Continuity"]];
 for(const shot of project.shots||[]){
  const scene=(project.scenes||[]).find(s=>s.id===shot.sceneId)||{};
  rows.push([scene.name,shot.number,shot.size,shot.lens,shot.movement,shot.action,shot.audio,shot.continuity]);
 }
 return rows.map(r=>r.map(esc).join(",")).join("\r\n");
}
export function buildSrt(subtitles){
 return subtitles.map((s,i)=>String(i+1)+"\n"+s.start+" --> "+s.end+"\n"+s.text+"\n").join("\n");
}
export function buildProductionPrompt(project,task="scene"){
 const chars=(project.characters||[]).map(c=>c.name+": "+c.description+"; wardrobe: "+c.wardrobe).join("\n");
 const scenes=(project.scenes||[]).map(s=>s.number+". "+s.name+" — "+s.location+", "+s.timeOfDay+"; purpose: "+s.purpose).join("\n");
 const base="You are a careful Ethiopian film development collaborator. Work in fluent, idiomatic Amharic unless asked otherwise. Do not translate names or alter locked character facts. Ask clarifying questions instead of inventing cultural facts. Return practical, production-ready material and label assumptions.";
 const prompts={
  story:"Develop the story without changing its core premise. Give logline options, dramatic question, character wants/needs, stakes, and a three-act beat sheet.",
  screenplay:"Write a screenplay scene in Amharic with playable action, subtext-rich dialogue, concise visual descriptions and clear scene headings. Avoid exposition dumps.",
  continuity:"Audit continuity across the character bible and scene list. Report contradictions with exact character/scene references. Never silently rewrite locked facts.",
  storyboard:"Create a shot-by-shot storyboard prompt pack. For each shot include subject, action, framing, lens, camera movement, light, color, composition, duration and continuity locks. No text in generated frames.",
  production:"Create a practical low-budget production breakdown: cast, locations, props, wardrobe, sound risks, schedule dependencies and safety notes.",
  sound:"Create a dialogue recording plan, ambience list, sound effects cue sheet and music direction. Do not imitate a living artist.",
  edit:"Create an edit decision list with scene order, cut motivation, pacing notes, transitions and audio bridge suggestions.",
  quality:"Act as a strict film quality reviewer. Identify story, performance, cinematography, continuity, sound, edit, cultural authenticity and delivery risks. Do not give a score without evidence."
 };
 return base+"\n\nTASK: "+(prompts[task]||prompts.story)+"\n\nPROJECT: "+project.title+"\nGENRE: "+project.genre+"\nLOGLINE: "+project.logline+"\nPREMISE: "+project.premise+"\nSYNOPSIS: "+project.synopsis+"\nTHEME: "+project.theme+"\n\nCHARACTER BIBLE:\n"+chars+"\n\nSCENES:\n"+scenes+"\n\nSCREENPLAY EXCERPT:\n"+project.screenplay.slice(0,7000);
}
export function scoreQuality(checks){
 let earned=0,total=0,done=0,all=0;
 for(const group of QUALITY_RUBRIC){
  const list=checks?.[group.id]||[]; const n=group.checks.length;
  const ratio=list.filter(Boolean).length/n; earned+=group.max*ratio; total+=group.max; done+=list.filter(Boolean).length; all+=n;
 }
 return {score:Math.round(earned),total,done,all,percent:Math.round(done/all*100)};
}
export function qualityStatus(score){
 if(score<60)return "Not ready";
 if(score<75)return "Development review";
 if(score<90)return "Production review";
 return "Ready for final human review";
}
export function readiness(project){
 const items=[
  ["story","Logline and synopsis",Boolean(project.logline?.trim()&&project.synopsis?.trim())],
  ["characters","At least one character",project.characters.length>0],
  ["screenplay","Screenplay draft",project.screenplay.trim().length>0],
  ["scenes","Scene breakdown",project.scenes.length>0],
  ["shots","Shot list",project.shots.length>0],
  ["sound","Sound cues or subtitle plan",project.soundCues.length>0||project.subtitles.length>0],
  ["review","Quality review",scoreQuality(project.qualityChecks).done>0]
 ];
 return {items,done:items.filter(x=>x[2]).length,total:items.length,percent:Math.round(items.filter(x=>x[2]).length/items.length*100)};
}
export function createScene(project,data){
 const number=project.scenes.length+1;
 const scene={id:"sc_"+Date.now()+"_"+number,number,name:data.name||"Scene "+number,location:data.location||"",timeOfDay:data.timeOfDay||"Day",purpose:data.purpose||"",characters:[],props:"",status:"planned"};
 project.scenes.push(scene); return scene;
}
export function createShot(project,sceneId,data){
 if(!project.scenes.some(s=>s.id===sceneId)) throw new Error("Choose a valid scene first.");
 const shot={id:"sh_"+Date.now()+"_"+(project.shots.length+1),sceneId,number:project.shots.filter(s=>s.sceneId===sceneId).length+1,size:data.size||"Medium",lens:data.lens||"35mm",movement:data.movement||"Static",action:data.action||"",audio:data.audio||"",continuity:data.continuity||""};
 project.shots.push(shot); return shot;
}
export function exportBackup(project){return JSON.stringify({...project,updatedAt:new Date().toISOString()},null,2);}
export function restoreBackup(text){return normalizeProject(JSON.parse(text));}
export function safeFilename(name){return (name||"antenehe-project").normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu,"-").replace(/^-|-$/g,"").slice(0,70)||"antenehe-project";}
