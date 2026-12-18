import { createProject, createRecord, createScene } from "./core.js";

/** Original IP-free Amharic sample: fictional characters, locations and events. */
export function createSampleFilmProject() {
  const project = createProject();
  project.title = "የተመለሰው ቁልፍ";
  project.genre = "ድራማ";
  project.format = "Short film";
  project.language = "am";
  project.targetDurationMinutes = 8;
  project.logline = "ከዝናብ በኋላ የተገኘ ቁልፍ ሦስት ሰዎችን ወደ ተዘጋ የአካባቢ ንባብ ክፍል ይመራል፤ ቁልፉ የሚከፍተው በር ብቻ አይደለም።";
  project.premise = "በዝናብ ምሽት የተገኘ ቁልፍ የተዘጋ የማኅበረሰብ ንባብ ክፍልን እንደገና ለመክፈት ዕድል ይፈጥራል።";
  project.synopsis = "ያሬድ የማታ የdelivery ሥራውን እየጨረሰ ከአውቶቡስ ማቆሚያ አጠገብ ትንሽ ቁልፍ ያገኛል። ጓደኛው ዳዊት ቁልፉን ለመተው ቢመክረውም፣ በቀለበቱ ላይ ያለውን የንባብ ክፍል ምልክት አይተው ባለቤቱን ይፈልጋሉ። ቁልፉ ወደ ክፍሉ ጠባቂ ወደሆነችው የቀድሞ መምህር ሙሉ ይመራቸዋል። ሙሉ በተስፋ መቁረጥ ክፍሉን ለመዝጋት አስባ ነበር፤ ያሬድና ዳዊት በትንሽ እገዛ እንደገና እንዲከፈት ይረዷታል።";
  project.theme = "ትንሽ የተመለሰ ነገር አንድ ማኅበረሰብ እንደገና እንዲተማመን ሊያደርግ ይችላል።";
  project.acts = [
    { name: "Act I", summary: "ያሬድ ቁልፉን ያገኛል፤ ዳዊት መመለሱ አስፈላጊ እንዳልሆነ ይናገራል።" },
    { name: "Act II", summary: "ቁልፉ ወደ ተዘጋው የንባብ ክፍል ይመራቸዋል፤ ሙሉ ተስፋ እንደቆረጠች ትገልጣለች።" },
    { name: "Act III", summary: "ሁለቱ ወዳጆች ክፍሉን ያጸዳሉ፤ ሙሉ በሩን ትከፍታለች፤ ሦስቱ አዲስ ጅማሬ ያደርጋሉ።" }
  ];
  project.screenplay = `Title: የተመለሰው ቁልፍ

EXT. የአካባቢ አውቶቡስ ማቆሚያ - EVENING
ዝናቡ እየቀነሰ ነው። ያሬድ በመሬት ላይ የሚያበራ ቁልፍ ያያል።
ያሬድ
ይህ ቁልፍ አንድ በር እየፈለገ ነው።

INT. ትንሽ የሻይ ቤት - NIGHT
ዳዊት ቁልፉን በጥርጣሬ ይመለከታል።
ዳዊት
ቁልፍ ነው እንጂ የጠፋ ሰው አይደለም።
ያሬድ
የሚፈልገው ሰው ግን ዛሬ ማታ በሩን መክፈት አይችልም።

EXT. የአካባቢ ንባብ ክፍል - MORNING
ሙሉ የመጽሐፍ ሳጥን እያስቀመጠች ነው።
ያሬድ
ይቅርታ። ይህ ቁልፍ የእርስዎ ነው?
ሙሉ
ቁልፉን አጣሁ ብዬ አስቤ ነበር፤ እውነቱ ግን ሰዎቹን ነው ያጣሁት።

INT. የንባብ ክፍል - MORNING
ቁልፉ በቀስታ ይዞራል። በሩ ይከፈታል። ዳዊት ወንበሮችን ያስተካክላል።
ዳዊት
መጽሐፍ ከመጨረሻ ገጹ ነው የማነበው። መጀመሪያውን እዚህ እንጀምር?
ሙሉ
እያንዳንዱ ጥሩ ታሪክ እንደገና የሚጀምርበት ቦታ አለው።

INT. የንባብ ክፍል - LATER
ሦስቱ በአንድ ጠረጴዛ ዙሪያ ተቀምጠዋል። ያሬድ አዲስ ገጽ ያነባል።
ያሬድ
አንድ በር ለመክፈት ቁልፍ ያስፈልጋል፤ አንድ ቦታ ለመክፈት ግን ሰው ያስፈልጋል።
CUT TO BLACK.`;

  const scenes = [
    ["EXT. የአካባቢ አውቶቡስ ማቆሚያ - EVENING", "የፈጠራ የአካባቢ ማቆሚያ፣ አዲስ አበባ", "Evening", "ያሬድ ከዝናብ በኋላ ቁልፍ ያገኛል።", "ያሬድ", "ቁልፍ፣ የዝናብ ጃኬት"],
    ["INT. ትንሽ የሻይ ቤት - NIGHT", "የፈጠራ የሻይ ቤት፣ አዲስ አበባ", "Night", "ዳዊትና ያሬድ ቁልፉን መመለስ እንዳለባቸው ይከራከራሉ።", "ያሬድ፣ ዳዊት", "ሁለት የሻይ ብርጭቆዎች፣ ቁልፍ"],
    ["EXT. የአካባቢ ንባብ ክፍል - MORNING", "ምናባዊ የንባብ ክፍል፣ አዲስ አበባ", "Morning", "ያሬድ ቁልፉን ለሙሉ ይመልሳል።", "ያሬድ፣ ሙሉ", "የመዝጊያ ማስታወቂያ፣ የመጽሐፍ ሳጥን"],
    ["INT. የንባብ ክፍል - MORNING", "ምናባዊ የንባብ ክፍል፣ አዲስ አበባ", "Morning", "በሩ ይከፈታል፤ ዳዊት ወንበሮችን ያስተካክላል።", "ያሬድ፣ ዳዊት፣ ሙሉ", "ቁልፍ፣ መጽሐፍት፣ ወንበሮች"],
    ["INT. የንባብ ክፍል - LATER", "ምናባዊ የንባብ ክፍል፣ አዲስ አበባ", "Day", "ሦስቱ በአንድ ጠረጴዛ ላይ አዲስ ገጽ ይጀምራሉ።", "ያሬድ፣ ዳዊት፣ ሙሉ", "ክፍት መጽሐፍ፣ የእንጨት ጠረጴዛ"]
  ];
  const sceneRecords = scenes.map(([name, location, time, summary, cast, props]) =>
    createScene(project, { name, location, time, summary, cast, props })
  );

  [
    ["ያሬድ", "Fictional Ethiopian man, medium-brown skin, short tightly curled black hair, attentive dark eyes.", "Dark charcoal rain jacket over a muted grey hoodie, dark jeans, practical black shoes; identical in all scenes.", "ጸጥተኛ፣ ታዛቢ፣ የሌሎችን ጉዳይ የሚያስብ።", "ከዝምታ ወደ ተነሳሽነት፤ ትንሽ ውሳኔ ለሌሎች ቦታ እንደሚከፍት ይማራል።", "Low-mid register, measured Amharic, thoughtful phrasing."],
    ["ዳዊት", "Fictional Ethiopian man, warm-brown skin, close-cropped hair, expressive eyebrows, quick smile.", "Dusty-blue overshirt over a plain black T-shirt, dark trousers and worn trainers; same look throughout.", "ቀልደኛ፣ ፈጣን ንግግር ያለው፣ በውስጡ ግን ደግ ልብ አለው።", "ከመተቸት ወደ ተሳትፎ፤ ማገዝ ከመናገር በላይ መሆኑን ይገነዘባል።", "Bright mid register, quick conversational rhythm, gentle humor."],
    ["ሙሉ", "Fictional Ethiopian woman in her early sixties, kind lined face, silver strands in dark hair, steady eyes.", "Cream knitted cardigan, deep-green scarf, long charcoal skirt and flat shoes; same wardrobe throughout.", "ትዕግሥተኛ፣ ትሑት፣ አሁን ግን ደክሟታል።", "ከተስፋ መቁረጥ ወደ መተማመን፤ እገዛን መቀበል ይማራል።", "Warm low-mid register, deliberate pace, reassuring teacher-like diction."]
  ].forEach(([name, appearance, wardrobe, personality, arc, voice], i) =>
    createRecord(project, "characters", { name, role: ["ዋና ገጸ ባህሪ፤ delivery ሹፌር", "የያሬድ ጓደኛ፤ የስልክ ጥገና ባለሙያ", "የንባብ ክፍል ጠባቂ፤ የቀድሞ መምህር"][i], appearance, wardrobe, personality, arc, voice })
  );

  const boards = [
    [0, 1, "የዝናብ ጠብታዎች በመሬት ላይ ይበራሉ።", "Wide cinematic establishing shot of a fictional Addis Ababa bus shelter after rain, Yared in charcoal rain jacket and muted grey hoodie, wet pavement, natural street lamps, Ethiopian urban details, 35mm film still, restrained teal and amber palette, no text, no watermark.", "24mm locked wide", "Wet pavement reflections, soft practical street lights", "Yared rain jacket and grey hoodie; evening rain continuity."],
    [0, 2, "ያሬድ ትንሹን ቁልፍ ከውሃ አጠገብ ያነሳል።", "Cinematic close-up of a hand lifting a small brass key ring from wet pavement, blank paper tag, rain droplets, shallow depth of field, realistic 35mm film still, no readable lettering, precise framing, natural composition, no text, no watermark.", "85mm low close-up", "Small specular highlights, cool ambient fill", "Same brass key and blank tag across scenes 1-3."],
    [1, 1, "ዳዊት ቁልፉን በጥርጣሬ ይመለከታል።", "Interior of a modest fictional Ethiopian tea shop at night, Dawit in dusty-blue overshirt and Yared in charcoal rain jacket sit across a wooden table with two tea glasses and a brass key, warm tungsten practical lighting, cinematic medium two-shot, 35mm texture, no text, no watermark.", "35mm eye-level two-shot", "Warm practical tungsten, soft window shadow", "Dawit blue overshirt; Yared rain jacket; two tea glasses and same key."],
    [1, 2, "ዳዊት ቁልፉን ወደ ያሬድ ይመልሳል።", "Emotional close two-shot in an Ethiopian tea shop, Dawit gently slides a brass key toward Yared, playful expression softens into concern, tea steam, restrained performance, shallow depth of field, natural skin detail, careful framing, no text, no watermark.", "50mm over-the-shoulder", "Warm soft key light, gentle shadows", "Same key ring and unchanged clothing."],
    [2, 1, "ሙሉ በበሩ ፊት የመዝጊያ ወረቀት ታስተካክላለች።", "Morning exterior of a small fictional Addis Ababa reading room, Mulu in cream cardigan and deep-green scarf beside a wooden door, Yared approaches with brass key, soft overcast daylight, cinematic wide shot, no readable text, no watermark.", "35mm eye-level tracking", "Soft overcast daylight, warm bounce", "Mulu cream cardigan and green scarf; Yared rain jacket."],
    [3, 1, "ቁልፉ በበሩ ውስጥ ሲዞር ብርሃን ይገባል።", "Close-up of a small brass key turning in an old wooden reading-room lock, door opens to bookshelves, shaft of morning window light, realistic wood and metal, cinematic detail shot, precise focus, natural color, no text, no watermark.", "85mm insert shot", "Natural window beam, soft bounce", "Same brass key and wooden door; no electronic lock."],
    [3, 2, "ዳዊት ወንበሮችን ያስተካክላል።", "Inside a small neighborhood reading room, Dawit in dusty-blue overshirt straightens wooden chairs while Yared and Mulu stand near bookshelves, understated hopeful moment, natural morning light, cinematic medium-wide shot, clear subject separation, natural skin texture, no text, no watermark.", "24mm locked medium-wide", "Natural window light, warm reflected fill", "Maintain locked wardrobe for all three leads."],
    [4, 1, "ሦስቱ በአንድ ጠረጴዛ ላይ መጽሐፍ ከፍተው ይነባሉ።", "Quiet emotional final frame in a modest Ethiopian reading room, Yared, Dawit and Mulu seated around a wooden table with an open book, soft morning sun, sincere restrained smiles, realistic 35mm film still, no text, no watermark.", "50mm gentle push-in", "Soft warm sunlight, low contrast", "All lead characters retain locked wardrobe; open book is the final motif."]
  ];
  boards.forEach(([sceneIndex, frame, visual, prompt, camera, lighting, continuity]) =>
    createRecord(project, "storyboards", { sceneId: sceneRecords[sceneIndex].id, scene: sceneRecords[sceneIndex].name, frame, visual, prompt, camera, lighting, continuity })
  );

  const shots = [
    [0, "01A", "Wide", "24mm", "Locked", "Establish the rainy bus stop and found key."],
    [0, "01B", "Insert", "85mm", "Dolly in", "Make the ordinary brass key feel significant."],
    [1, "02A", "Medium", "35mm", "Locked", "Introduce Dawit's humor and the moral disagreement."],
    [1, "02B", "Close-up", "50mm", "Dolly in", "Capture Dawit's shift from joking to concern."],
    [2, "03A", "Wide", "35mm", "Tracking", "Reveal the closed reading room and Mulu."],
    [3, "04A", "Insert", "85mm", "Tilt", "Show the key turning and the door opening."],
    [3, "04B", "Medium", "24mm", "Locked", "Show Dawit helping through action."],
    [4, "05A", "Medium", "50mm", "Dolly in", "End on shared reading and a new beginning."]
  ];
  shots.forEach(([i, shot, size, lens, movement, purpose]) =>
    createRecord(project, "shots", { sceneId: sceneRecords[i].id, scene: sceneRecords[i].name, shot, size, lens, angle: "Eye level", movement, lighting: "Soft practical or natural key with gentle fill", color: "Muted teal and amber, natural skin tones", purpose })
  );

  const dialogue = [
    [0, "ያሬድ", "ይህ ቁልፍ አንድ በር እየፈለገ ነው።"],
    [1, "ዳዊት", "ቁልፍ ነው እንጂ የጠፋ ሰው አይደለም።"],
    [1, "ያሬድ", "የሚፈልገው ሰው ግን ዛሬ ማታ በሩን መክፈት አይችልም።"],
    [2, "ያሬድ", "ይቅርታ። ይህ ቁልፍ የእርስዎ ነው?"],
    [2, "ሙሉ", "እውነቱ ግን ሰዎቹን ነው ያጣሁት ብዬ ነው።"],
    [3, "ዳዊት", "መጀመሪያውን እዚህ እንጀምር?"],
    [3, "ሙሉ", "እያንዳንዱ ጥሩ ታሪክ እንደገና የሚጀምርበት ቦታ አለው።"],
    [4, "ያሬድ", "አንድ በር ለመክፈት ቁልፍ ያስፈልጋል። አንድ ቦታ ለመክፈት ግን ሰው ያስፈልጋል።"]
  ];
  dialogue.forEach(([i, speaker, text]) =>
    createRecord(project, "soundCues", { type: "Dialogue", sceneId: sceneRecords[i].id, scene: sceneRecords[i].name, speaker, cue: text, text, voiceType: "Dialogue", recording: "Boom plus isolated lavalier; record clean room tone and backup.", rights: "Original dialogue written for this sample.", notes: "Review Amharic pronunciation and performance." })
  );
  [
    [0, "Ambience", "የዝናብ መቀነስ፣ የሩቅ ትራፊክ እና የእግር ድምፅ።"],
    [1, "Foley", "የሻይ ብርጭቆ በጠረጴዛ ላይ መቀመጥ፣ ወንበር መንቀሳቀስ።"],
    [2, "Ambience", "የጠዋት ወፎች፣ ሩቅ የከተማ ድምፅ፣ የወረቀት መንቀሳቀስ።"],
    [3, "Foley", "ቁልፍ በመቆለፊያ መዞር፣ የበር ጩኸት፣ ወንበር መጎተት።"],
    [4, "Ambience", "የገጽ መገልበጥ፣ የክፍል room tone፣ ቀላል ነፋስ።"]
  ].forEach(([i, type, cue]) =>
    createRecord(project, "soundCues", { type, sceneId: sceneRecords[i].id, scene: sceneRecords[i].name, cue, notes: "Original sound direction; record locally with location permission." })
  );

  [
    ["00:00:08,000", "00:00:11,000", "ይህ ቁልፍ አንድ በር እየፈለገ ነው።", 0],
    ["00:01:42,000", "00:01:45,000", "ቁልፍ ነው እንጂ የጠፋ ሰው አይደለም።", 1],
    ["00:02:03,000", "00:02:07,000", "የሚፈልገው ሰው ግን ዛሬ ማታ በሩን መክፈት አይችልም።", 1],
    ["00:03:18,000", "00:03:21,000", "ይቅርታ። ይህ ቁልፍ የእርስዎ ነው?", 2],
    ["00:03:29,000", "00:03:34,000", "እውነቱ ግን ሰዎቹን ነው ያጣሁት ብዬ ነው።", 2],
    ["00:05:02,000", "00:05:06,000", "መጀመሪያውን እዚህ እንጀምር?", 3],
    ["00:05:18,000", "00:05:22,000", "እያንዳንዱ ጥሩ ታሪክ እንደገና የሚጀምርበት ቦታ አለው።", 3],
    ["00:07:06,000", "00:07:11,000", "አንድ ቦታ ለመክፈት ሰው ያስፈልጋል።", 4]
  ].forEach(([start, end, text, i]) =>
    createRecord(project, "subtitles", { language: "Amharic", start, end, text, sceneId: sceneRecords[i].id, review: "Not reviewed; conform to final edit." })
  );

  [
    ["የአካባቢ አውቶቡስ ማቆሚያ", "Addis Ababa — fictional neighborhood", "Exterior", "Evening", "Wet pavement, modest shelter, practical street lighting.", "Key ring, rain jacket, small paper tag."],
    ["ትንሽ የሻይ ቤት", "Addis Ababa — fictional tea shop", "Interior", "Night", "Warm tea shop with wooden table and street-facing window.", "Two tea glasses, kettle, chairs."],
    ["የአካባቢ ንባብ ክፍል", "Addis Ababa — fictional community room", "Interior", "Morning", "Simple reading room, shelves, wood door and one window.", "Books, key, chairs, cleaning cloth, table."]
  ].forEach(([name, district, kind, time, art, props]) =>
    createRecord(project, "locations", { name, district, kind, time, art, props, permission: "Not checked", notes: "Fictional sample location. Obtain permission for any real site." })
  );

  [
    ["Confirm location access and a rain-safe backup", "Locations", "All scenes", "Producer", "Never film on a live roadway; get written permission."],
    ["Lock wardrobe and continuity references", "Cast", "Scenes 1-5", "Director", "Use performer-approved reference photos only."],
    ["Prepare key, tag, books and tea-shop dressing", "Art", "Scenes 1-5", "Art lead", "Keep hero prop identical across close-ups."],
    ["Record clean dialogue and separate room tone", "Sound", "Scenes 1-5", "Sound recordist", "Check Amharic pronunciation; capture room tone."],
    ["Shoot eight planned shots and maintain screen direction", "Camera", "Scenes 1-5", "DoP", "Keep wardrobe, key and lighting continuity."],
    ["Conform Amharic subtitle timings", "Post-production", "All scenes", "Editor", "Sample timings must be conformed to the final edit."],
    ["Review rough cut, sound balance, consent and credits", "Direction", "All scenes", "Director", "Do not mark QC complete until human review."]
  ].forEach(([task, department, scene, owner, notes]) =>
    createRecord(project, "productionTasks", { task, department, scene, owner, notes })
  );

  [
    ["Crew planning allowance", "Crew", 6000],
    ["Camera and basic lighting", "Equipment", 4500],
    ["Local transport", "Transport", 1500],
    ["Meals and water", "Catering", 1000],
    ["Location support and cleaning", "Locations", 1000],
    ["Props and set dressing", "Art / Props", 700],
    ["Edit, sound mix and subtitles", "Post-production", 3500],
    ["Contingency", "Contingency", 2000]
  ].forEach(([item, category, planned]) =>
    createRecord(project, "budgetItems", { item, category, planned: String(planned), actual: "0", notes: "Sample planning estimate only, not a supplier quote." })
  );

  [
    ["Opening image", "የዝናብ ማቆሚያ ላይ ትንሽ ቁልፍ ይበራል።", "ያሬድ ቁልፉን የሚመልስ ሰው መሆኑን ማሳየት።"],
    ["Inciting incident", "ቁልፉ የንባብ ክፍል መለያ ይይዛል።", "ባለቤቱን መፈለግ የታሪኩ ግብ ይሆናል።"],
    ["First turning point", "ዳዊት ቁልፉን ለመመለስ ይስማማል።", "ሁለቱ በጋራ ይንቀሳቀሳሉ።"],
    ["Midpoint", "ሙሉ ክፍሉን ለመዝጋት እንደወሰነች ትገልጣለች።", "ችግሩ ወደ ተስፋ መቁረጥ ይሰፋል።"],
    ["Crisis", "ዳዊት ሰዎች እንደማይመለሱ ያስባል።", "የእገዛ ውሳኔው ስሜታዊ ምርጫ ይሆናል።"],
    ["Resolution", "ሦስቱ ንባብ ይጀምራሉ።", "በሩ ይከፈታል፤ ማኅበረሰቡ እንደገና ይጀምራል።"]
  ].forEach(([beat, decision, stakes]) =>
    createRecord(project, "storyBeats", { beat, decision, stakes, scene: project.title })
  );

  project.updatedAt = new Date().toISOString();
  return project;
}

export function isProjectEmpty(project) {
  if (!project || typeof project !== "object") return true;
  const defaultTitle = !project.title || project.title.trim() === "አዲስ ፊልም";
  const textFields = [project.logline, project.premise, project.synopsis, project.theme, project.screenplay];
  const hasText = textFields.some(value => typeof value === "string" && value.trim().length > 0);
  const hasActs = (project.acts || []).some(act => typeof act.summary === "string" && act.summary.trim());
  const hasScenes = (project.scenes || []).length > 0;
  const hasRecords = Object.values(project.records || {}).some(items => Array.isArray(items) && items.length > 0);
  const hasDrafts = (project.aiDrafts || []).length > 0;
  const hasEvidence = Object.values(project.qualityEvidence || {}).some(items => Array.isArray(items) && items.some(Boolean));
  const hasMedia = (project.videoEdit?.assets || []).length > 0;
  return defaultTitle && !hasText && !hasActs && !hasScenes && !hasRecords && !hasDrafts && !hasEvidence && !hasMedia;
}
