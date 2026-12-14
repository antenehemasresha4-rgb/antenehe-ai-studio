# Antenehe AI STUDIO — ከDeployment በፊት የQA መመሪያ

## የአሁኑ ሁኔታ

የStudio v0.9.0 ሥራ በ `feature/platinum-film-studio-v1` branch ላይ ነው። የAndroid ስልክ፣ iPhone፣ tablet፣ laptop እና desktop ስክሪኖች በresponsive layout ይደገፋሉ። ወደ `main` አልተዋሃደም፤ GitHub Pages deployment በዚህ ደረጃ ተዘግቷል።

## የማን ሥራ እንደሆነ የሚያሳይ አጭር ሙከራ

1. Command Center ይክፈቱ፤ የፕሮጀክት ስምና ዘውግ ይለውጡ።
2. AI Writers' Room ውስጥ Logline፣ Synopsis እና Act I–III ያስገቡ።
3. Screenplay ውስጥ የአማርኛ ውይይት ይጻፉ፤ Fountain export ይፈትሹ።
4. Character Bible ውስጥ ገጸ ባህሪ ይጨምሩ፤ wardrobe/appearance continuity ይጻፉ።
5. Production Manager ውስጥ ትዕይንት ይጨምሩ።
6. Cinematography ውስጥ ቢያንስ አንድ shot ያክሉ፤ Shot CSV export ይፈትሹ።
7. Storyboard ውስጥ frame prompt ይጨምሩ።
8. Sound Department ውስጥ ambience/dialogue cue ይመዝግቡ።
9. Localization ውስጥ subtitle ይጨምሩ፤ SRT እና VTT export ይፈትሹ።
10. VFX፣ Locations፣ Marketing እና Finance ውስጥ ምሳሌ መዝገቦች ይጨምሩ።
11. Film Quality Control ላይ ያዩትን ነገር ብቻ በcheckbox ያረጋግጡ።
12. AI Film Director ውስጥ task ምረጡ፤ prompt አዘጋጁና ይቅዱ። ይህ AI ምላሽ አይደለም።
13. AI Movie Creator ውስጥ የአማርኛ concept ወይም screenplay ሙከራ አድርጉ፤ AI ውጤት ከመጣ Draft አስቀምጡ፣ ወደ Screenplay ከመጨመርዎ በፊት በራስዎ ያርሙ።
14. Prompt fallback ሲጠቀሙ በAI የተፈጠረ ውጤት እንዳልሆነ ያረጋግጡ።
15. በAI Movie Creator የVisual prompt ውጤት አውጡ፤ 'Use as image prompt' በመጫን ወደ AI Media Lab ያስተላልፉ፤ FLUX image አውርዱ፣ ከዚያ Wan2.2 ላይ source image በመምረጥ አጭር clip ፍጠሩ።
16. Audio Studio ውስጥ አጭር የአማርኛ ውይይት ወደ voice ቀይሩ። አማራጭ reference voice ከመጠቀምዎ በፊት ፈቃድ ያረጋግጡ።
17. MOSS በመጠቀም 5-second ambient/Foley sound ፍጠሩ፤ preview እና download ይፈትሹ።
18. JSON backup ያውርዱ። Refresh ካደረጉ በኋላ ውሂቡ እንዳልጠፋ ያረጋግጡ።
19. የቀድሞው v0.2 JSON backup ካለ በRestore ያስገቡ፤ የCharacter/Shot/Sound/Subtitle መረጃ መምጣቱን ይፈትሹ።
20. በChrome፣ Safari ወይም Firefox ላይ የስክሪን ስፋት 360–1440px በመቀየር ስክሪኑ እንዳልተቆረጠ፣ horizontal scroll እንደሌለ፣ button እንደሚሰራና አማርኛ ፊደል በትክክል እንደሚታይ ይፈትሹ።
21. በSettings ወይም browser menu በመጠቀም PWA-ውን Home Screen ላይ ጨምሩ፤ offline shell እና የተለያዩ የስርዓት Light/Dark themes ይፈትሹ።

## Automated checks

የCI workflow በGitHub Actions ላይ:
- `npm test`
- `npm run check`
- Required app files / local asset checks

Automated tests የvideo quality፣ የAmharic voice quality፣ የተዋናይ ትወና ወይም የፊልም የጥበብ ጥራት አያረጋግጡም። እነዚህ የተለየ የሰው ግምገማ ይፈልጋሉ።

## AI / open-source ገደቦች

- Gemma 4 Mobile QAT የApache-2.0 open-weight ሞዴል ነው፤ በዚህ browser app ውስጥ አልተሰራም።
- Amharic OmniVoice እና MMS TTS የሙከራ እጩዎች ናቸው፤ የድምፅ ተፈጥሯዊነት፣ ዘዬና የንግግር ጥራት ሰው መፈተሽ አለበት።
- Wan2.1 T2V 1.3B የApache-2.0 open model ነው፤ የሞዴሉ መመሪያ 8.19 GB VRAM ያስፈልጋል ይላል። በAndroid ስልክ ወይም GitHub Pages ላይ የተረጋገጠ generation አይደለም።
- Hugging Face Spaces እና hosted inference ሊተኙ፣ queue/quota ሊኖራቸው ወይም hardware ሊጠይቁ ይችላሉ። "Free forever/unlimited" አይደሉም።
- ምንም API token በpublic browser code ወይም repository ውስጥ አታስገቡ።

## AI Movie Creator — v0.6.0

- የText generation መጠይቅ በ `/.netlify/functions/movie-ai` በኩል ወደ public Gemma 4 E4B Space ይሄዳል።
- Netlify Environment Variables ውስጥ optional `HF_TOKEN` (read-only) በ **Functions scope** ማስቀመጥ ይቻላል። Token-ን በChat፣ browser local storage ወይም GitHub source ውስጥ አታስገቡ።
- `HF_TOKEN` ካልተዘጋጀ የanonymous/shared quota ይጠቀማል። Hugging Face ZeroGPU free account በአሁኑ docs 5 minutes/day እና anonymous 2 minutes/day ይጠቀማሉ፤ queue እና availability ይለዋወጣሉ።
- Netlify synchronous Function 60 seconds ገደብ አለው፤ function 54 seconds ውስጥ timeout ያደርጋል። ጊዜ ካለፈ Prompt fallback ይጠቀሙ።
- Audio Studio በApp ውስጥ OmniVoice Amharic Specialist TTS እና MOSS v2.0 Sound FX ይያዛል። የVoiceover ጽሑፍ ወደ EPFL LIGHT Lab public Space፣ Reference voice ከተጫነ ደግሞ የድምፅ ናሙና ይላካል። Sound FX prompt ወደ public MOSS Space ይሄዳል። ፈቃድ የሌለውን የሰው ድምፅ አትጠቀም። final film assembly ግን በvideo editor ይፈልጋል።
- በbranch preview ላይ የAmharic output፣ project save/restore፣ timeout፣ no-token/with-token test አድርጉ።

## Deployment

Deployment እስኪፈቀድ ድረስ Pages workflow እንደ approval gate ተዘጋጅቷል። የAmharic QA፣ restore/backup፣ mobile usability እና automated checks ከተጠናቀቁ በኋላ ብቻ merge/deploy ይወሰናል።


## Android Cloud Media Lab — v0.5.0

1. Open the Netlify Deploy Preview only after it is ready; sign in if the existing team SSO screen appears.
2. On Android Chrome, open AI Media Lab and confirm the page fits the screen without horizontal scrolling.
3. Create a Hugging Face read-only token with inference access; do not use a write token.
4. Paste the token, tap Connect & verify, then clear it and confirm the field empties. Reload and confirm the token is not restored.
5. Select FLUX.1 Schnell, enter a short test prompt and generate one image. Confirm preview and download work.
6. Select LTX-Video, upload a small test image, enter a short motion prompt and generate one short video. Confirm preview and download work.
7. Test once without a token only if willing to use the shared anonymous quota.
8. Confirm the app never uploads the studio project JSON; only the prompt and selected source image are sent to the Hugging Face Space.
9. Test offline app-shell launch after first load; generation should clearly report that internet is required.
10. Record the device, browser version, Space status, queue time, success/failure and actual output quality.

**Release gate:** CI passing is not proof of model inference. Do not merge or deploy production until the Android owner-side image and video generation tests both succeed and outputs are reviewed.


## Final Video Editor — v0.9.0

1. Open Final Video Editor in the Post-production navigation.
2. Tap **Check device**. Continue only when WebCodecs and H.264/AAC are ready.
3. Import a short MP4 H.264 clip, one JPG/PNG image and a short MP3/M4A file.
4. Add Amharic title/subtitle text and confirm Ethiopic glyphs render in the preview.
5. Adjust Start, Source IN, Duration and Volume. Use ↑ / ↓ to reorder, then Split at playhead to divide a clip.
6. Preview the edit and verify audio/video.
7. Export a 5–15 second MP4 test and play it from Android Gallery/Files.
8. Refresh the app and confirm edit metadata persists. Source media remains in the same browser profile's IndexedDB.
9. Download SRT and verify Amharic text and timing.
10. Do not attempt a feature-length export until the short test passes and free phone storage/power are sufficient.

**Important:** This is a browser-based lightweight editor, not a full desktop NLE. WebCodecs codec support varies by device. CI checks syntax/tests/build only; an actual MP4 render must be tested on the owner's Android phone. JSON backup contains timeline metadata, not the original video/audio/image bytes.


## Cloudflare Pages Private Preview (ነፃ አማራጭ)

Netlify team በoperational credits እጥረት ምክንያት deploy ስለቆመ Cloudflare Pages እንጠቀማለን። ይህ የProduction release አይደለም፤ private QA preview ነው።

1. Cloudflare ላይ ነፃ account ፍጠር/ግባ፤ Workers & Pages ክፈት።
2. Create application → Pages → Connect to Git.
3. GitHub አገናኝ፤ ለ ant enehe-ai-studio ብቻ ፈቃድ ስጥ። ሙሉ GitHub account አትመርጥ።
4. Private repository antenehemasresha4-rgb/antenehe-ai-studio ምረጥ።
5. Production branch = cloudflare-production-hold አድርግ። ይህ branch የStudio-ውን ፋይሎች አይዘረጋም፤ አንድ ገለልተኛ holding page ብቻ ያሳያል።
6. Framework preset = None፤ Build command = npm run test && npm run check && npm run build፤ Build output directory = dist፤ Root directory = / ወይም ባዶ። Node version = 22።
7. Save and Deploy። የProduction project.pages.dev አድራሻው የholding page ብቻ እንደሚያሳይ ፈትሽ።
8. Workers & Pages → Project → Settings → General → Enable access policy በማብራት preview deployment-ዎችን ጠብቅ። የሚፈጠረውን random hash preview URL ብቻ ተጠቀም።
9. Deployments ውስጥ feature/platinum-film-studio-v1 የሚለውን Preview deployment ፈልግ። የrandom hash URL ከAccess ጋር መስራቱን አረጋግጥ።
10. ያንን URL በIncognito ክፈት፤ በቅድሚያ መግቢያ/Email verification መጠየቅ አለበት። Access ካልጠየቀ አትጠቀም፣ የpreview link ለማንም አትላክ።

ጥንቃቄ: Cloudflare Access በዚህ ቅንብር random preview URLs ላይ ብቻ ይሰራል፤ default *.pages.dev እና custom domains አይጠብቅም። ስለዚህ default production URL የholding page ብቻ ነው እንጂ Studio አይደለም። Official docs: https://developers.cloudflare.com/pages/configuration/preview-deployments/

### Cloudflare Pages API
- functions/api/movie-ai.js ወደ /api/movie-ai route ይሄዳል።
- Netlify host ላይ /.netlify/functions/movie-ai፤ Pages preview ላይ /api/movie-ai ይጠቀማል።
- API በfeature/platinum-film-studio-v1 branch ላይ ብቻ ንቁ ነው፤ በproduction/hold branch ላይ 404 ይመልሳል።
- CF_ACCESS_TEAM_DOMAIN (https://your-team.cloudflareaccess.com) እና CF_ACCESS_AUD (Access Application የAudience Tag) በSettings → Variables and Secrets → Preview ላይ አስገባ። እነዚህ የAccess JWT ማረጋገጫ ያስፈልጋሉ።\n- አማራጭ HF_TOKEN እንደ Cloudflare Pages Preview Secret ማስገባት ይቻላል፤ ለመጀመር ግን አስፈላጊ አይደለም። Token በምንጭ ኮድ ወይም GitHub ውስጥ አታስቀምጥ።\n- ጠቃሚ: GitHub repo አሁን PUBLIC ነው፤ Cloudflare Access የPreview URL-ን ብቻ ይጠብቃል፣ source code-ን አይደብቅም። የsource ግልነት ካስፈለገ GitHub Settings → General → Danger Zone → Change repository visibility → Private በእጅ ቀይር።


## Kaggle Film Factory — v0.9.0 QA

1. Settings ውስጥ **Kaggle AI Film Pipeline** ክፈት።
2. **Export Kaggle Project ZIP** ጫን። የፕሮጀክት መረጃ፣ Fountain፣ storyboard prompts፣ dialogue/ADR መስመሮች፣ shots እና subtitles ይካተታሉ። የስልክህ ትላልቅ የሚዲያ ፋይሎችና ሚስጥራዊ መለያዎች አይካተቱም።
3. Kaggle → Datasets → New Dataset ላይ ZIP-ውን upload አድርግ፤ በKaggle Notebook ውስጥ Add Input በመጠቀም ያክለው።
4. `kaggle/antenehe_film_factory.ipynb` ክፈት። Notebook Settings → Accelerator = GPU፣ Internet = ON አድርግ።
5. መጀመሪያ `MAX_SHOTS=3` እንደሆነ ተወው፤ ሙከራውን አስኪድ። `MAX_SHOTS=0` ማለት ሁሉንም prompts ለመስራት ነው፤ ኮታን እና የGPU ማህደረ ትውስታን በቅድሚያ አረጋግጥ።
6. በተፈጠረው `final.mp4` ላይ ድምፅና ንዑስ ጽሑፍ አረጋግጥ፤ በአማርኛ ድምፅ ሞዴሉን ለመጠቀም `ENABLE_AMHARIC_TTS=True` በኋላ አብራ።
7. Kaggle Save Version → Save & Run All አድርግ፤ Output ውስጥ `final.mp4` ወይም `antenehe-kaggle-result.zip` አውርድ።
8. ወደ Studio → Final Video Editor → Add media ግባና `final.mp4` አስገባ።

**አስፈላጊ:** Kaggle GPU quota የስራ ጊዜ ነው፤ የፊልም ርዝመት አይደለም። 30 ደቂቃ ፊልምን ሙሉ በሙሉ በAI motion video ማመንጨት በነፃ የGPU ኮታ ውስጥ በየቀኑ ይሳካል ብለን አናረጋግጥም። ብዙ ትዕይንቶች በstill-image motion፣ በvoiceover እና በFFmpeg ማቀናጀት መሙላት ይችላሉ። ለረጅም ስራ checkpoint ተጠቀም።


## Original Sample Film — v0.9.0

- ዋና ማዕከል ላይ **ናሙና ፊልም ጫን / Load sample film** የሚለውን ተጠቀም። ነባር ፕሮጀክት ላይ ከሆነ በገጹ ውስጥ የማረጋገጫ መስኮት ይመጣል፤ Cancel ወይም Escape ማለት ነባሩን መረጃ እንደነበረ ይተዋል።
- ከመተካትህ በፊት Settings → Export JSON Backup አውርድ። የbrowser ውሂብን አታጥፋ።
- ናሙናው 5 ትዕይንቶች፣ 3 ምናባዊ ገጸ ባህሪያት፣ 8 storyboard frames፣ 8 shots፣ dialogue/ambience፣ 8 Amharic subtitles እና 20,200 ETB የእቅድ በጀት አለው። በጀቱ ግምታዊ ምሳሌ ነው፤ የአቅራቢ ዋጋ አይደለም።
- Subtitle timing ለሙከራ ነው፤ ከተጨረሰው edit ጋር አስተካክል። የQC ምልክቶች አልተመረጡም፤ እውነተኛ footage/audio ከተመረመረ በኋላ ብቻ አረጋግጥ።
- Settings → Export Kaggle Project ZIP ሲያደርግ የsample የtarget duration 8 minutes ይወጣል። Media Lab notebook ላይ መጀመሪያ `MAX_SHOTS=3` ብቻ ፈትሽ። Kaggle GPU ላይ እስኪሮጥ ድረስ generation ውጤት አልተረጋገጠም።
