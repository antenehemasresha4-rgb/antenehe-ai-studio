# Antenehe AI STUDIO — ከDeployment በፊት የQA መመሪያ

## የአሁኑ ሁኔታ

ይህ የPlatinum v0.3.0 ሥራ በ `feature/platinum-film-studio-v1` branch ላይ ነው። ወደ `main` አልተዋሃደም፤ GitHub Pages deployment በዚህ ደረጃ ተዘግቷል።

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
13. JSON backup ያውርዱ። Refresh ካደረጉ በኋላ ውሂቡ እንዳልጠፋ ያረጋግጡ።
14. የቀድሞው v0.2 JSON backup ካለ በRestore ያስገቡ፤ የCharacter/Shot/Sound/Subtitle መረጃ መምጣቱን ይፈትሹ።
15. በAndroid Chrome ላይ ስክሪኑ እንዳልተቆረጠ፣ button እንደሚሰራና የአማርኛ ፊደል በትክክል እንደሚታይ ይፈትሹ።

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

## Deployment

Deployment እስኪፈቀድ ድረስ Pages workflow እንደ approval gate ተዘጋጅቷል። የAmharic QA፣ restore/backup፣ mobile usability እና automated checks ከተጠናቀቁ በኋላ ብቻ merge/deploy ይወሰናል።
