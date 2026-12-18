export const APP_VERSION = "0.14.3";
export const MODEL_CATALOG = {
  llm: {
    id:"google/gemma-4-e4b-it",
    license:"Apache-2.0",
    size:"4.5B effective parameters (8B including embeddings)",
    status:"active hosted writing model through the Supabase studio-generate function"
  },
  tts: [
    {
      id:"gabar-tech/chatterbox-amharic",
      license:"CC-BY-SA-4.0 adapter + MIT base",
      size:"~194 MB adapter plus separately downloaded Chatterbox base weights",
      status:"Kaggle Film Factory Amharic TTS; attribution/share-alike obligations apply; default voice available; optional voice cloning requires informed consent; PerTh watermark retained; Kaggle runtime not yet verified"
    },
    {
      id:"Lab-et/omnivoice-amharic",
      license:"Apache-2.0 fine-tune metadata; upstream k2-fsa/OmniVoice base CC-BY-NC-4.0",
      size:"~2.45 GB checkpoint",
      status:"Audio Studio preview only; non-commercial QA; commercial rights not cleared"
    }
  ],
  video: {
    id:"SJTU-DENG-Lab/WaveForcing-1.3B",
    space:"hugging-apps/wave-forcing",
    license:"Apache-2.0",
    vram:"Shared Hugging Face ZeroGPU A10G; 4-step/5-step distilled 1.3B model",
    status:"default hosted text-to-video engine; 832×480, 16 FPS, 3.75–12 second clips; queue/quota varies; no soundtrack",
    highQualityAlternative:{
      id:"Lightricks/LTX-2.5",
      license:"LTX-2.x Community License",
      vram:"Hosted Hugging Face ZeroGPU xlarge; uses more shared quota",
      status:"optional 22B text/image-to-video with synchronized soundtrack and native 24 FPS"
    },
    localFallback:{
      id:"Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
      license:"Apache-2.0",
      vram:"8.19 GB VRAM (model card)",
      status:"Kaggle free-GPU Film Factory workflow; text-to-video, then Chatterbox Amharic narration and FFmpeg assembly"
    }
  }
};
export const QUALITY_RUBRIC = [
  {id:"story",label:"Story / ታሪክ",max:20,checks:["የታሪኩ ዋና ጥያቄና ግጭት ግልጽ ነው።","የገጸ ባህሪያት ውሳኔ ውጤት ያመጣል።","ውይይቱ ተፈጥሯዊ ሲነበብ ይሰማል።"]},
  {id:"performance",label:"Performance / ትወና",max:15,checks:["የዳይሬክተር መመሪያ በተግባር ሊተወን ይችላል።","ስሜታዊ ለውጦች በታሪኩ የተደገፉ ናቸው።","Blocking እና የተዋናይ እንቅስቃሴ ግልጽ ነው።"]},
  {id:"cinematography",label:"Cinematography / ሲኒማቶግራፊ",max:15,checks:["እያንዳንዱ shot የተወሰነ የታሪክ ዓላማ አለው።","Lens፣ camera movement እና lighting ተስማሚ ናቸው።","Exposure፣ focus እና composition ተቆጣጥረዋል።"]},
  {id:"continuity",label:"Continuity / ቀጣይነት",max:10,checks:["መልክና ልብስ ከCharacter Bible ጋር ይዛመዳሉ።","Props፣ screen direction እና የቀን ጊዜ ይጣጣማሉ።"]},
  {id:"language",label:"Amharic / አማርኛ",max:10,checks:["የፊደል አጻጻፍና ሰዋሰው በቋንቋ ባለሙያ ተመርምረዋል።","ውይይቱ ተፈጥሯዊና ግልጽ ነው።"]},
  {id:"editing",label:"Editing / ኤዲቲንግ",max:10,checks:["Cuts የscreen direction እና eyelines ይጠብቃሉ።","Scene rhythm የታሪኩን ፍጥነት ይደግፋል።"]},
  {id:"sound",label:"Sound / ድምፅ",max:10,checks:["Dialogue ንጹህና ሚዛናዊ ነው።","Ambience፣ effects እና music በትክክል ተቀላቅለዋል።"]},
  {id:"culture",label:"Cultural authenticity / ባህላዊ ትክክለኛነት",max:5,checks:["የኢትዮጵያ ቦታ፣ ቋንቋና ባህሪ በጥናት ተደግፈዋል።"]},
  {id:"delivery",label:"Delivery / የመጨረሻ ውጤት",max:5,checks:["Color፣ subtitles፣ audio sync እና export ተፈትሸዋል።"]}
];
export const DEPARTMENTS = [
 {id:"writers",icon:"✎",name:"AI Writers' Room",am:"የታሪክ ጸሐፊዎች ክፍል",desc:"Story research, beats, character motivation and dramatic structure.",collection:"storyBeats",prompt:"writers"},
 {id:"screenplay",icon:"▤",name:"Screenplay",am:"የፊልም ስክሪፕት",desc:"Amharic screenplay, dialogue, scene headings and Fountain export.",collection:null,prompt:"screenplay"},
 {id:"characters",icon:"◉",name:"Character Bible",am:"የገጸ ባህሪ መዝገብ",desc:"Cast, appearance, wardrobe, motivations and continuity locks.",collection:"characters",prompt:"characters"},
 {id:"storyboard",icon:"▧",name:"Storyboard & Previs",am:"ስቶሪቦርድ",desc:"Frame concepts, visual prompts, shot order and continuity references.",collection:"storyboards",prompt:"storyboard"},
 {id:"cinematography",icon:"◈",name:"Cinematography",am:"ሲኒማቶግራፊ",desc:"Shot design, lens, camera movement, exposure and lighting plans.",collection:"shots",prompt:"cinematography"},
 {id:"locations",icon:"⌖",name:"Locations & Set Design",am:"ቦታና ሴት ዲዛይን",desc:"Location scouting, art direction, props, wardrobe and permissions.",collection:"locations",prompt:"locations"},
 {id:"production",icon:"▦",name:"Production Manager",am:"የቀረጻ አስተዳደር",desc:"Scene breakdown, call sheets, schedule, cast, crew and logistics.",collection:"productionTasks",prompt:"production"},
 {id:"sound",icon:"♫",name:"Sound Department",am:"የድምፅ ክፍል",desc:"Dialogue, ambience, Foley, music cues and recording notes.",collection:"soundCues",prompt:"sound"},
 {id:"post",icon:"◩",name:"Post-production",am:"የድህረ-ቀረጻ ሥራ",desc:"Edit decisions, media review, timeline notes and delivery masters.",collection:"editNotes",prompt:"post"},
 {id:"vfx",icon:"✧",name:"VFX & Motion Graphics",am:"የምስል ተፅዕኖዎች",desc:"Compositing, motion graphics, cleanup and effects planning.",collection:"vfxShots",prompt:"vfx"},
 {id:"localization",icon:"文",name:"Localization & Subtitles",am:"ትርጉምና ንዑስ ጽሑፍ",desc:"Amharic / English subtitle preparation, SRT and VTT export.",collection:"subtitles",prompt:"localization"},
 {id:"quality",icon:"✓",name:"Film Quality Control",am:"የፊልም ጥራት ቁጥጥር",desc:"Evidence-based review across story, performance, craft and delivery.",collection:"qualityReviews",prompt:"quality"},
 {id:"marketing",icon:"◎",name:"Marketing & Distribution",am:"ማስታወቂያና ስርጭት",desc:"Poster, trailer, campaign, festival and distribution planning.",collection:"campaigns",prompt:"marketing"},
 {id:"finance",icon:"₿",name:"Budget & Finance",am:"በጀትና ፋይናንስ",desc:"ETB budget, actual spend, variance and cost tracking.",collection:"budgetItems",prompt:"finance"}
];
export const FIELDS = {
 writers:[{key:"beat",label:"የታሪክ ደረጃ / Beat",type:"select",options:["Opening image","Inciting incident","First turning point","Midpoint","Crisis","Climax","Resolution"]},{key:"decision",label:"የገጸ ባህሪ ውሳኔ",type:"textarea"},{key:"stakes",label:"Stakes / የሚያጣው ወይም የሚያገኘው",type:"textarea"},{key:"scene",label:"የተያያዘ ትዕይንት",type:"text"}],
 characters:[{key:"name",label:"ስም",type:"text",required:true},{key:"role",label:"በታሪኩ ውስጥ ሚና",type:"text"},{key:"age",label:"ዕድሜ",type:"text"},{key:"appearance",label:"የአካል መልክ / Appearance",type:"textarea"},{key:"wardrobe",label:"ልብስ / Wardrobe lock",type:"textarea"},{key:"personality",label:"ባህሪና ውስጣዊ ግጭት",type:"textarea"},{key:"arc",label:"Character arc / የባህሪ ለውጥ",type:"textarea"},{key:"voice",label:"የድምፅና የንግግር ባህሪ",type:"textarea"}],
 storyboard:[{key:"scene",label:"Scene / ትዕይንት",type:"text"},{key:"frame",label:"Frame number",type:"number"},{key:"visual",label:"የምስሉ መግለጫ",type:"textarea",required:true},{key:"camera",label:"Camera / lens / movement",type:"text"},{key:"lighting",label:"Lighting / ብርሃን",type:"text"},{key:"continuity",label:"Character / prop continuity",type:"textarea"},{key:"prompt",label:"Image prompt (prompt only)",type:"textarea"}],
 shots:[{key:"scene",label:"Scene",type:"text"},{key:"shot",label:"Shot number",type:"text"},{key:"size",label:"Shot size",type:"select",options:["Extreme wide","Wide","Medium","Close-up","Extreme close-up","Over-the-shoulder","POV","Insert"]},{key:"lens",label:"Lens",type:"select",options:["18mm","24mm","35mm","50mm","85mm","100mm macro","Anamorphic"]},{key:"angle",label:"Camera angle",type:"select",options:["Eye level","Low angle","High angle","Dutch angle","Overhead","Ground level"]},{key:"movement",label:"Camera movement",type:"select",options:["Locked","Pan","Tilt","Dolly in","Dolly out","Tracking","Handheld","Crane","Gimbal"]},{key:"lighting",label:"Lighting plan",type:"textarea"},{key:"color",label:"Color palette / grade",type:"text"},{key:"purpose",label:"የshot ድራማዊ ዓላማ",type:"textarea"}],
 locations:[{key:"name",label:"የቦታ ስም",type:"text",required:true},{key:"district",label:"አካባቢ / ከተማ",type:"text"},{key:"kind",label:"Interior / Exterior",type:"select",options:["Interior","Exterior","Studio","Virtual set"]},{key:"time",label:"የቀን ጊዜ",type:"select",options:["Dawn","Morning","Day","Golden hour","Blue hour","Night"]},{key:"art",label:"Art direction / set dressing",type:"textarea"},{key:"props",label:"Props and dressing",type:"textarea"},{key:"permission",label:"Permit / ፈቃድ ሁኔታ",type:"select",options:["Not checked","Requested","Approved","Not required"]},{key:"notes",label:"Scout notes / ማስታወሻ",type:"textarea"}],
 productionTasks:[{key:"task",label:"የሥራ ተግባር",type:"text",required:true},{key:"department",label:"የሥራ ክፍል",type:"select",options:["Direction","Cast","Camera","Lighting","Sound","Art","Transport","Safety","Locations","Other"]},{key:"date",label:"የቀረጻ ቀን",type:"date"},{key:"call",label:"Call time",type:"text"},{key:"scene",label:"Scene / Unit",type:"text"},{key:"owner",label:"Responsible person",type:"text"},{key:"notes",label:"Logistics / safety notes",type:"textarea"}],
 soundCues:[{key:"type",label:"Cue type",type:"select",options:["Dialogue","Room tone","Ambience","Foley","Sound effect","Music","ADR"]},{key:"scene",label:"Scene / timecode",type:"text"},{key:"cue",label:"የድምፅ መግለጫ",type:"textarea",required:true},{key:"recording",label:"Recording / microphone plan",type:"text"},{key:"rights",label:"Music / sound rights",type:"select",options:["Original / owned","Licensed","Public domain","Not checked","Not applicable"]}],
 editNotes:[{key:"clip",label:"Clip / Scene ID",type:"text"},{key:"in",label:"In timecode",type:"text"},{key:"out",label:"Out timecode",type:"text"},{key:"edit",label:"Edit decision / የcut ምክንያት",type:"textarea",required:true},{key:"audio",label:"Audio bridge / sound notes",type:"textarea"},{key:"review",label:"Review state",type:"select",options:["To review","Select","Approved","Reject","Picture lock"]}],
 vfxShots:[{key:"shot",label:"Shot / Scene ID",type:"text"},{key:"effect",label:"Effect type",type:"select",options:["Cleanup","Roto","Compositing","Green screen","Tracking","Environment extension","CGI","Motion graphics"]},{key:"description",label:"VFX brief",type:"textarea",required:true},{key:"plate",label:"Plate / reference file name",type:"text"},{key:"complexity",label:"Complexity",type:"select",options:["Low","Medium","High","Research required"]},{key:"reviewStage",label:"VFX review stage",type:"select",options:["Planned","In progress","Review","Approved"]}],
 subtitles:[{key:"language",label:"Target language",type:"select",options:["Amharic","English","Oromo","Tigrinya","Arabic","Other"]},{key:"start",label:"Start (HH:MM:SS,mmm)",type:"text",required:true},{key:"end",label:"End (HH:MM:SS,mmm)",type:"text",required:true},{key:"text",label:"Subtitle text",type:"textarea",required:true},{key:"review",label:"Linguistic review",type:"select",options:["Not reviewed","Proofread","Approved"]}],
 campaigns:[{key:"asset",label:"Asset type",type:"select",options:["Poster","Teaser","Trailer","Synopsis","Press kit","Social post","Festival submission","Distribution package"]},{key:"title",label:"Asset / campaign name",type:"text",required:true},{key:"channel",label:"Channel / festival",type:"text"},{key:"copy",label:"Copy / brief",type:"textarea"},{key:"date",label:"Release / submission date",type:"date"},{key:"releaseStage",label:"Release / campaign stage",type:"select",options:["Idea","Draft","In review","Approved","Published","Submitted"]}],
 budgetItems:[{key:"item",label:"የወጪ ዓይነት",type:"text",required:true},{key:"category",label:"Category",type:"select",options:["Pre-production","Cast","Crew","Equipment","Locations","Art / Props","Transport","Catering","Post-production","Marketing","Distribution","Contingency","Other"]},{key:"planned",label:"Planned ETB",type:"number"},{key:"actual",label:"Actual ETB",type:"number"},{key:"notes",label:"Invoice / notes",type:"textarea"}]
};
export function uid(prefix="item"){return prefix+"_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,8)}
export function createProject(){
 const records={}; for(const d of DEPARTMENTS)if(d.collection)records[d.collection]=[];
 return {schemaVersion:5,videoEdit:{version:1,assets:[],settings:{width:1280,height:720,fps:24,bitrate:2600000}},id:uid("project"),title:"አዲስ ፊልም",language:"am",genre:"ድራማ",format:"Short film",logline:"",premise:"",synopsis:"",theme:"",acts:[{name:"Act I",summary:""},{name:"Act II",summary:""},{name:"Act III",summary:""}],screenplay:"",scenes:[],records,qualityEvidence:{},aiDrafts:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
}
export function migrateProject(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("የፕሮጀክት ፋይሉ ትክክል አይደለም።");
 const fresh=createProject(),p={...fresh,...input}; p.schemaVersion=5;
 p.aiDrafts=Array.isArray(input.aiDrafts)?input.aiDrafts.filter(d=>d&&typeof d==="object"&&typeof d.id==="string"&&typeof d.content==="string"):[];
 p.scenes=Array.isArray(input.scenes)?input.scenes:[];
 p.acts=Array.isArray(input.acts)&&input.acts.length?input.acts:fresh.acts;
 p.records={...fresh.records,...(input.records||{})};
 if(Array.isArray(input.characters))p.records.characters=[...p.records.characters,...input.characters.map(c=>({...c,id:c.id||uid("character")}))];
 if(Array.isArray(input.shots))p.records.shots=[...p.records.shots,...input.shots.map(s=>({...s,id:s.id||uid("shot")}))];
 if(Array.isArray(input.soundCues))p.records.soundCues=[...p.records.soundCues,...input.soundCues.map(s=>({...s,id:s.id||uid("sound")}))];
 if(Array.isArray(input.subtitles))p.records.subtitles=[...p.records.subtitles,...input.subtitles.map(s=>({...s,id:s.id||uid("subtitle")}))];
 for(const [key,arr] of Object.entries(p.records))if(!Array.isArray(arr))p.records[key]=[];
 p.qualityEvidence=input.qualityEvidence&&typeof input.qualityEvidence==="object"?input.qualityEvidence:{};
 p.videoEdit=input.videoEdit&&typeof input.videoEdit==="object"?input.videoEdit:fresh.videoEdit;
 p.videoEdit={version:1,assets:Array.isArray(p.videoEdit.assets)?p.videoEdit.assets:[],settings:p.videoEdit.settings&&typeof p.videoEdit.settings==="object"?p.videoEdit.settings:fresh.videoEdit.settings};
 return p;
}
export function createRecord(project,collection,data){
 if(!Object.hasOwn(project.records,collection))throw new Error("Unknown production department.");
 const item={id:uid(collection),status:"planned",createdAt:new Date().toISOString(),...data};
 project.records[collection].push(item); project.updatedAt=new Date().toISOString(); return item;
}
export function deleteRecord(project,collection,id){
 if(!Object.hasOwn(project.records,collection))return false;
 const before=project.records[collection].length; project.records[collection]=project.records[collection].filter(x=>x.id!==id); return before!==project.records[collection].length;
}
export function createScene(project,data){
 const scene={id:uid("scene"),number:project.scenes.length+1,name:String(data.name||"").trim(),location:data.location||"",time:data.time||"Day",summary:data.summary||"",cast:data.cast||"",props:data.props||"",status:"planned"};
 if(!scene.name)throw new Error("የትዕይንቱን ስም ያስገቡ።"); project.scenes.push(scene);return scene;
}
export function validateProject(p){
 const errors=[]; if(!p||typeof p.title!=="string"||!p.title.trim())errors.push("Project title is required.");
 if(!Array.isArray(p.scenes)||!p.records||typeof p.records!=="object")errors.push("Project data structure is invalid.");
 const ids=new Set((p.scenes||[]).map(s=>s.id));
 for(const x of p.records?.shots||[])if(x.sceneId&&!ids.has(x.sceneId))errors.push("Shot "+x.id+" points to a missing scene.");
 for(const x of p.records?.storyboards||[])if(x.sceneId&&!ids.has(x.sceneId))errors.push("Storyboard "+x.id+" points to a missing scene.");
 return {valid:errors.length===0,errors};
}
export function buildFountain(p){return "Title: "+(p.title||"Untitled")+"\nCredit: Written with Antenehe AI STUDIO\n\n"+(p.screenplay||"")}
const csvEscape=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
export function buildShotCsv(p){const rows=[["Scene","Shot","Size","Lens","Angle","Movement","Lighting","Color","Purpose"]];for(const s of p.records?.shots||[])rows.push([s.scene,s.shot,s.size,s.lens,s.angle,s.movement,s.lighting,s.color,s.purpose]);return rows.map(r=>r.map(csvEscape).join(",")).join("\r\n")}
export function buildSrt(p){return (p.records?.subtitles||[]).map((s,i)=>(i+1)+"\n"+s.start+" --> "+s.end+"\n"+s.text+"\n").join("\n")}
export function buildVtt(p){return "WEBVTT\n\n"+(p.records?.subtitles||[]).map(s=>s.start.replace(",",".")+" --> "+s.end.replace(",",".")+"\n"+s.text+"\n").join("\n")}
export function budgetSummary(p){const a=p.records?.budgetItems||[],planned=a.reduce((n,x)=>n+Number(x.planned||0),0),actual=a.reduce((n,x)=>n+Number(x.actual||0),0);return {planned,actual,variance:planned-actual,currency:"ETB"}}
export function qualitySummary(e={}){let earned=0,total=0,checked=0,count=0;for(const g of QUALITY_RUBRIC){const v=e[g.id]||[],n=g.checks.length,pass=v.filter(Boolean).length;earned+=g.max*(pass/n);total+=g.max;checked+=pass;count+=n}return {score:Math.round(earned),total,checked,count,percent:Math.round(checked/count*100)}}
export function getReadiness(p){const a=[["story","Logline and synopsis",Boolean(p.logline?.trim()&&p.synopsis?.trim())],["screenplay","Screenplay draft",Boolean(p.screenplay?.trim())],["characters","Character bible",(p.records.characters||[]).length>0],["scenes","Scene breakdown",p.scenes.length>0],["storyboard","Storyboard",(p.records.storyboards||[]).length>0],["cinematography","Shot plan",(p.records.shots||[]).length>0],["production","Production tasks",(p.records.productionTasks||[]).length>0],["sound","Sound design",(p.records.soundCues||[]).length>0],["localization","Subtitle plan",(p.records.subtitles||[]).length>0],["quality","Human QC review",qualitySummary(p.qualityEvidence).checked>0]];return {items:a,done:a.filter(x=>x[2]).length,total:a.length,percent:Math.round(a.filter(x=>x[2]).length/a.length*100)}}
const TASKS={writers:"Develop the premise, logline, theme, stakes, three-act beats, character wants/needs and reversals.",screenplay:"Write one production-ready screenplay scene in fluent Amharic (Ethiopic script), with INT./EXT. headings, visual action and subtext-rich dialogue.",characters:"Build a character bible with identifiers, wardrobe lock, vocal traits, wants/needs, contradiction, relationships and arc.",storyboard:"Create a shot-by-shot storyboard plan with subject, action, composition, aspect ratio, camera, lens, lighting, color and continuity. Do not claim image generation.",cinematography:"Create a cinematic shot list and camera plan. Explain lens, angle, movement, exposure and lighting choices.",locations:"Build a location and production-design breakdown: access, permits, safety, ambience, dressing, props and cultural authenticity.",production:"Create a realistic low-budget Ethiopian production plan, schedule, call sheet, cast/crew dependencies, equipment and safety.",sound:"Create dialogue recording, room tone, ambience, Foley, music cue and sound-effects plans. Flag rights and pronunciation issues.",post:"Build an edit decision list, scene assembly order, pacing notes, transitions, audio bridges, color reference and export checks.",vfx:"Create VFX shot briefs with plates, tracking, cleanup, compositing, motion graphics, review stages and dependencies.",localization:"Prepare subtitle review guidance, line breaks, reading speed and timed SRT/VTT. Never invent unknown timing.",quality:"Perform strict evidence-based film QC. Separate observed facts from assumptions. Do not award a score without evidence.",marketing:"Create a festival-ready synopsis, tagline, poster brief, trailer beats, press kit and audience-specific launch campaign.",finance:"Create an ETB budget with contingency, actual-vs-planned, dependencies and transparent assumptions."};
export function buildDirectorPrompt(p,task="writers",language="am"){
 const chars=(p.records.characters||[]).map(c=>"- "+c.name+": "+c.appearance+"; wardrobe: "+c.wardrobe+"; arc: "+c.arc).join("\n");
 const scenes=(p.scenes||[]).map(s=>"- "+s.number+". "+s.name+" ("+s.location+", "+s.time+"): "+s.summary).join("\n");
 const shots=(p.records.shots||[]).map(s=>"- "+s.scene+" "+s.shot+" "+s.size+"/"+s.lens+" "+s.movement+": "+s.purpose).join("\n");
 const am="በተፈጥሯዊና ትክክለኛ አማርኛ (በኢትዮጵያ ፊደል) መልስ። ስሞችንና የተቆለፉ የገጸ ባህሪ መረጃዎችን አትቀይር። የማታውቀውን ባህላዊ እውነታ አትፍጠር፤ assumptions ብለህ ለይ። ሙያዊ ቃላትን በEnglish መጠቀም ይቻላል።";
 const en="Respond in professional English. Preserve locked facts, names and continuity. Do not invent cultural facts; label assumptions.";
 return ["ROLE: You are the AI Film Director coordinating Ethiopian film production departments.",language==="am"?am:en,"QUALITY: specific, emotionally coherent, producible on an independent Ethiopian film budget. Separate creative ideas from verified facts.","TASK: "+(TASKS[task]||TASKS.writers),"PROJECT: "+p.title+" | Genre: "+p.genre+" | Format: "+p.format,"LOGLINE: "+p.logline,"PREMISE: "+p.premise,"SYNOPSIS: "+p.synopsis,"THEME: "+p.theme,"ACTS: "+(p.acts||[]).map(a=>a.name+": "+a.summary).join("\n"),"CHARACTER BIBLE:\n"+chars,"SCENE LIST:\n"+scenes,"SHOT PLAN:\n"+shots,"SCREENPLAY EXCERPT:\n"+(p.screenplay||"").slice(0,9000),"OUTPUT RULE: use concise headings, numbered production actions, continuity checks and risks. Do not claim audio, images or video were rendered."].join("\n\n");
}
export function serializeProject(p){return JSON.stringify({...p,schemaVersion:5,updatedAt:new Date().toISOString()},null,2)}
export function restoreProject(text){return migrateProject(JSON.parse(text))}
export function safeFilename(name){return (name||"antenehe-film").normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu,"-").replace(/^-|-$/g,"").slice(0,70)||"antenehe-film"}
