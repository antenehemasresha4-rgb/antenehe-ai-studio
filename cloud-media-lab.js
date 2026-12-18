import { reserveStudioUsage } from "./studio-auth.js";
const PROVIDERS = {
  image: {
    id: "AhmedAbdelrazik/FLUX.1-schnell",
    api: "/infer",
    title: "FLUX.1 Schnell",
    host: "https://ahmedabdelrazik-flux-1-schnell.hf.space",
    mode: "Text to Image",
    license: "Model: Apache-2.0 · Space wrapper: MIT",
    url: "https://huggingface.co/spaces/AhmedAbdelrazik/FLUX.1-schnell"
  },
  // Free Apache-2.0 1.3B streaming video model; default for low-quota production.
  video: {
    id: "hugging-apps/wave-forcing",
    api: "/generate",
    title: "WaveForcing 1.3B · 4-step",
    host: "https://hugging-apps-wave-forcing.hf.space",
    mode: "Text to Video",
    license: "Apache-2.0",
    url: "https://huggingface.co/spaces/hugging-apps/wave-forcing"
  },
  // Higher-fidelity 22B alternative; shared ZeroGPU xlarge uses more quota.
  videoLtx25: {
    id: "Lightricks/LTX-2.5",
    api: "/run",
    title: "LTX-2.5 Distilled",
    host: "https://lightricks-ltx-2-5.hf.space",
    mode: "Text and Image to Video",
    license: "LTX-2.x Community License",
    url: "https://huggingface.co/spaces/Lightricks/LTX-2.5"
  },
};

let hfToken = "";
let activeClients = new Map();
let gradioModulePromise;

export function getHuggingFaceToken() { return hfToken; }
export function setHuggingFaceToken(value = "") {
  const next = String(value || "").trim();
  if (next !== hfToken) activeClients.clear();
  hfToken = next;
  return hfToken;
}

export function validateCloudPrompt(value) {
  const prompt = String(value ?? "").trim();
  if (!prompt) return "Prompt is required.";
  if (prompt.length > 3000) return "Prompt must be 3,000 characters or fewer.";
  return "";
}

export function getProvider(mode, engine = "wave4") {
  if (mode === "video") return engine === "ltx25" ? PROVIDERS.videoLtx25 : PROVIDERS.video;
  return PROVIDERS[mode] ?? null;
}

export function getLtxDimensions(imageWidth = 16, imageHeight = 9, aspect = "source") {
  const minimumSide = 832;
  const maximumSide = 1536;
  const snap = value => Math.min(maximumSide, Math.max(minimumSide, Math.round(value / 64) * 64));
  let ratio = Number(imageWidth) > 0 && Number(imageHeight) > 0
    ? Number(imageWidth) / Number(imageHeight)
    : 16 / 9;
  if (aspect === "landscape") ratio = 16 / 9;
  if (aspect === "portrait") ratio = 9 / 16;
  if (ratio >= 1) return { height: minimumSide, width: snap(minimumSide * ratio) };
  return { height: snap(minimumSide / ratio), width: minimumSide };
}

export function findMediaFile(value, depth = 0) {
  if (!value || depth > 5) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findMediaFile(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value !== "object") return null;
  if (typeof value.url === "string" || typeof value.path === "string") {
    const mime = String(value.mime_type ?? value.mimeType ?? "");
    const path = String(value.path ?? value.url ?? "");
    const type = mime.startsWith("video/") || /\.(mp4|webm|mov)(?:$|[?#])/i.test(path) ? "video" : "image";
    return { ...value, mediaType: type };
  }
  for (const item of Object.values(value)) {
    const found = findMediaFile(item, depth + 1);
    if (found) return found;
  }
  return null;
}


export function resolveGradioFileUrl(path, host) {
  const raw = String(path ?? "");
  if (!raw) throw new Error("The model returned an empty file path.");
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("/gradio_api/file=")) return new URL(raw, host).href;
  const filePath = raw.startsWith("/") ? raw : "/" + raw;
  return new URL("/gradio_api/file=" + filePath, host).href;
}

function html(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function loadGradioClient() {
  if (!gradioModulePromise) {
    gradioModulePromise = import("https://cdn.jsdelivr.net/npm/@gradio/client@2.8.0/dist/index.min.js");
  }
  return gradioModulePromise;
}

export async function waitForGradioJob(job, onStatus = () => {}, timeoutSeconds = 600) {
  if (!job || typeof job[Symbol.asyncIterator] !== "function") {
    throw new TypeError("The Gradio job did not return an async iterator.");
  }

  let latestData;
  let receivedData = false;
  let timeoutId;
  const streamPromise = (async () => {
    for await (const event of job) {
      if (event?.type === "status") {
        const status = event.status && typeof event.status === "object" ? event.status : event;
        onStatus(status);
        if (status.stage === "error" || (status.success === false && status.stage !== "complete")) {
          throw new Error(status.message || "The hosted AI service reported a queue error.");
        }
      } else if (event?.type === "data") {
        latestData = event.data;
        receivedData = true;
      }
    }
    if (!receivedData) {
      throw new Error("The hosted AI service finished without returning data.");
    }
    return { data: latestData };
  })();

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error("Remote generation timed out after " + timeoutSeconds + " seconds. Try again later.")),
      Math.max(1, Number(timeoutSeconds) || 600) * 1000
    );
  });

  try {
    return await Promise.race([streamPromise, timeoutPromise]);
  } catch (error) {
    try { await job.cancel?.(); } catch { /* best-effort cancellation */ }
    throw error;
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

function providerText(mode, lang, engine = "wave4") {
  if (mode === "video") {
    if (engine === "ltx25") return lang === "am"
      ? "LTX-2.5 · 22B፣ 24 FPS፣ soundtrack እና image-to-video። Community License እና ከፍተኛ ZeroGPU quota ይተገበራሉ። የአማርኛ ንግግር በተለየ TTS ይፈጠራል፤ lip-sync አይደገፍም።"
      : "LTX-2.5 · 22B, native 24 FPS, synchronized soundtrack and image-to-video. Community License applies and shared xlarge ZeroGPU uses more quota. Amharic speech is generated separately; no automatic lip-sync.";
    return lang === "am"
      ? "WaveForcing-1.3B · Apache-2.0፣ 832×480፣ 16 FPS፣ 4-step። 3.75–12 ሰከንድ text-to-video፤ soundtrack የለውም። የአማርኛ ድምፅ በተለየ TTS ይፈጠራል።"
      : "WaveForcing-1.3B · Apache-2.0, 832×480, 16 FPS, 4-step. Text-to-video clips from 3.75–12 seconds, no soundtrack. Generate Amharic speech separately with TTS.";
  }
  return lang === "am"
    ? "FLUX.1 Schnell · ከጽሑፍ ወደ ምስል። 1024×1024 በ4 steps ይጀምራል።"
    : "FLUX.1 Schnell · text to image. Starts at 1024×1024 with 4 steps.";
}

export function renderCloudMediaLab(language = "am", project = {}) {
  const am = language === "am";
  return `
    <div class="page-head media-page-head">
      <div><div class="eyebrow">ANTENEHE AI STUDIO · CREATE</div>
        <h1>${am ? "ምስል እና ቪዲዮ ፍጠር" : "Create images and videos"}</h1>
        <p>${am ? "ሀሳብህን ጻፍ፣ ምስል ወይም አጭር ቪዲዮ ፍጠር፣ ውጤቱንም ወደ Editor አስገባ።" : "Describe your idea, generate an image or a short video, then send the result to the editor."}</p>
      </div>
    </div>
    <section class="panel media-create-panel">
      <div class="media-create-intro">
        <div><div class="eyebrow">${am ? "አንድ ቀላል የሥራ ፍሰት" : "ONE SIMPLE WORKFLOW"}</div>
          <h2>${am ? "ምን መፍጠር ትፈልጋለህ?" : "What would you like to create?"}</h2>
        </div>
        <span class="tag good">${am ? "በስልክ የተስማማ" : "Mobile ready"}</span>
      </div>
      <div class="field media-mode-field">
        <label for="cloudMode">${am ? "የውጤት አይነት" : "Create type"}</label>
        <select id="cloudMode"><option value="image">${am ? "ምስል" : "Image"}</option><option value="video">${am ? "ቪዲዮ" : "Video"}</option></select>
      </div>
      <p id="cloudModeInfo" class="sr-only" aria-hidden="true">${providerText("image", language)}</p>
      <div class="field media-prompt-field">
        <label for="cloudPrompt">${am ? "ምን እንዲፈጠር ትፈልጋለህ?" : "Describe what you want to create"}</label>
        <textarea id="cloudPrompt" rows="5" maxlength="3000" placeholder="${am ? "ለምሳሌ፦ በአዲስ አበባ የሚካሄድ የሲኒማ ድራማ፣ የምሽት ብርሃን፣ ተፈጥሯዊ ትወና..." : "Example: A cinematic Ethiopian drama in Addis Ababa at blue hour, realistic 35mm film, expressive lighting..."}">${html(project.pendingMediaPrompt || "")}</textarea>
        <small>${am ? "ግልጽ የEnglish cinematic description መጠቀም ብዙ ጊዜ የተሻለ ውጤት ያመጣል።" : "A clear English cinematic description may produce more reliable visual results."}</small>
      </div>
      <div class="field media-upload-field" id="cloudImageUploadWrap" hidden>
        <label for="cloudSourceImage">${am ? "የመነሻ ምስል (አማራጭ)" : "Reference image (optional)"}</label>
        <input id="cloudSourceImage" type="file" accept="image/jpeg,image/png,image/webp">
        <small id="cloudSourceImageHelp">${am ? "ለቪዲዮ የመነሻ ምስል አማራጭ ነው። JPG/PNG/WebP፣ ከ10MB በታች።" : "An optional starting image for video. JPG, PNG or WebP, under 10 MB."}</small>
      </div>
      <div class="media-license" id="cloudLtxTermsWrap" hidden>
        <label class="check-row"><input id="cloudLtxTerms" type="checkbox">
          <span><strong>${am ? "የLTX-2.x የአጠቃቀም ፈቃድን አንብቤ ተቀብያለሁ።" : "I agree to the full LTX-2.x Community License, including Attachment A and all use restrictions."}</strong>
            <small><a id="cloudLtxTokenLink" href="#cloudToken">${am ? "የHugging Face read token (አማራጭ)" : "Optional Hugging Face read token"}</a> · <a href="https://github.com/Lightricks/LTX-2/blob/main/LICENSE-2_x" target="_blank" rel="noopener noreferrer">${am ? "ፈቃዱን አንብብ" : "Read the license"} ↗</a> · <span>${am ? "ቪዲዮው የተመሳሰለ soundtrack ይይዛል፤ የአማርኛ ንግግር በAudio Studio በተለየ ይፈጠራል።" : "Video includes synchronized soundtrack; Amharic speech is generated separately in Audio Studio."}</span></small>
          </span>
        </label>
      </div>
      <details class="cloud-advanced-options">
        <summary>${am ? "ተጨማሪ ቅንብሮች" : "More settings"}</summary>
        <div class="field-grid cloud-advanced-grid">
          <div class="field" id="cloudImageSizeWrap">
            <label for="cloudImageSize">${am ? "የምስል ጥራት" : "Image resolution"}</label>
            <select id="cloudImageSize"><option value="1024" selected>1024 × 1024 · ${am ? "ከፍተኛ" : "High"}</option><option value="768">768 × 768 · ${am ? "መካከለኛ" : "Medium"}</option><option value="512">512 × 512 · ${am ? "ፈጣን" : "Fast"}</option></select>
          </div>
          <div class="field" id="cloudVideoDurationWrap" hidden>
            <label for="cloudDuration">${am ? "የቪዲዮ ርዝመት" : "Video duration"}</label>
            <select id="cloudDuration"><option value="15" selected>3.75 ${am ? "ሰከንድ · 60 frames" : "seconds · 60 frames"}</option><option value="24">6 ${am ? "ሰከንድ · 96 frames" : "seconds · 96 frames"}</option><option value="33">8.25 ${am ? "ሰከንድ · 132 frames" : "seconds · 132 frames"}</option><option value="48">12 ${am ? "ሰከንድ · 192 frames" : "seconds · 192 frames"}</option></select>
          </div>
          <div class="field" id="cloudVideoAspectWrap" hidden>
            <label for="cloudVideoAspect">${am ? "የቪዲዮ ቅርጽ" : "Video format"}</label>
            <select id="cloudVideoAspect"><option value="portrait" selected>9:16 · ${am ? "ስልክ / TikTok" : "Portrait / mobile"}</option><option value="landscape">16:9 · ${am ? "ሰፊ ስክሪን" : "Landscape"}</option><option value="source">${am ? "የመነሻ ምስሉን ተከተል" : "Follow source image"}</option></select>
          </div>
          <div class="field" id="cloudAutoLengthWrap" hidden>
            <label class="check-row"><input id="cloudAutoLength" type="checkbox"><span>${am ? "AI የቪዲዮውን ርዝመት ይወስን" : "Let AI choose the duration"}<small>${am ? "እስከ 15 ሰከንድ፤ ተጨማሪ GPU quota ሊጠቀም ይችላል።" : "Up to 15 seconds; may use more GPU quota."}</small></span></label>
          </div>
          <div class="field" id="cloudSeedWrap">
            <label for="cloudSeed">Seed <span class="muted">(${am ? "የላቀ" : "advanced"})</span></label>
            <input id="cloudSeed" type="number" min="0" max="2147483647" value="42">
          </div>
          <div class="field" id="cloudVideoEngineWrap" hidden>
            <label for="cloudVideoEngine">${am ? "የቪዲዮ ሞዴል" : "Video model"}</label>
            <select id="cloudVideoEngine" aria-label="Video model"><option value="wave4" selected>WaveForcing 1.3B · ${am ? "ፈጣን" : "Fast"} / Apache-2.0</option><option value="ltx25">LTX-2.5 22B · ${am ? "ከፍተኛ ጥራት" : "Higher quality"} / Community License</option></select>
            <small id="cloudVideoEngineInfo">${providerText("video", language)}</small>
          </div>
          <div id="cloudLtxControlsWrap" class="field full" hidden>
            <label for="cloudLtxDecoder">${am ? "የቪዲዮ ጥራት እና ፍጥነት" : "Video quality and speed"}</label>
            <select id="cloudLtxDecoder"><option value="diffusion" selected>${am ? "ከፍተኛ ጥራት" : "Higher quality"}</option><option value="conv">${am ? "ፈጣን ማመንጨት" : "Faster generation"}</option></select>
            <label class="check-row"><input id="cloudLtxEnhance" type="checkbox" checked><span>${am ? "Prompt-ን በAI አሻሽል" : "Improve the prompt with AI"}<small>${am ? "ካልተሳካ የጻፍከው መግለጫ ይጠቀማል።" : "Uses your original prompt if enhancement is unavailable."}</small></span></label>
          </div>
        </div>
      </details>
      <div class="media-action-row">
        <button class="button media-generate-button" id="cloudGenerate">${am ? "✦ ምስል ፍጠር" : "✦ Generate image"}</button>
        <button class="button button-ghost media-reset-button" id="cloudReset" type="button">${am ? "አጽዳ" : "Clear"}</button>
      </div>
      <p class="media-local-note">${am ? "የፊልም ፕሮጀክትህ በዚህ መሣሪያ ላይ ይቀመጣል። ለማመንጨት prompt እና የምትጭነው ምስል ወደ cloud service ይላካሉ።" : "Your film project stays on this device. Prompts and uploaded reference images are sent to the cloud service for generation."}</p>
    </section>
    <section class="panel media-result-panel">
      <div class="panel-head"><h2>${am ? "የተፈጠረው ውጤት" : "Your result"}</h2><span id="cloudJobBadge" class="tag warn">${am ? "ዝግጁ" : "Ready"}</span></div>
      <div id="cloudStatus" class="notice info" role="status" aria-live="polite">${am ? "Prompt አስገባና ፍጠርን ተጫን።" : "Enter a prompt and tap Generate."}</div>
      <div id="cloudProgress" class="cloud-progress" hidden><div id="cloudProgressBar"></div></div>
      <div id="cloudOutput" class="empty">${am ? "የተፈጠረው ምስል ወይም ቪዲዮ እዚህ ይታያል።" : "Your generated image or video will appear here."}</div>
    </section>
    <details class="panel cloud-auth">
      <summary class="cloud-details-summary"><strong>${am ? "የAI መለያ ግንኙነት (አማራጭ)" : "AI account connection (optional)"}</strong><span id="cloudConnectionBadge" class="tag warn">${am ? "አማራጭ" : "Optional"}</span></summary>
      <div class="field">
        <label for="cloudToken">Hugging Face read-only token</label>
        <input id="cloudToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="hf_••••••••••••••••">
        <small>${am ? "Token-ው በዚህ tab memory ብቻ ይቆያል፤ localStorage/IndexedDB/Studio database አይቀመጥም። ለMovie Creator በHTTPS ወደ Supabase ይላካል እና Hugging Face ZeroGPU quota ለመጠቀም ይተላለፋል።" : "The read-only token stays in this tab's memory; it is not saved to localStorage/IndexedDB/Studio database. Movie Creator sends it to Supabase over HTTPS, which forwards it to Hugging Face."}</small>
      </div>
      <div class="row cloud-auth-actions">
        <button class="button" id="cloudConnect">${am ? "ግንኙነት ፈትሽ" : "Connect & verify"}</button>
        <a class="button button-ghost" href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer">${am ? "Read token ፍጠር" : "Create read token"} ↗</a>
        <button class="button button-ghost" id="cloudForgetToken">${am ? "Token አጥፋ" : "Clear token"}</button>
      </div>
      <p id="cloudConnectionInfo" class="muted">${am ? "አማራጭ ነው። የfree ZeroGPU quota ውስን ነው፤ የማመንጨት ጥያቄ ሊጠብቅ ወይም ሊከለከል ይችላል።" : "A read-only token is optional. Free ZeroGPU quota is limited; requests may queue or be refused."}</p>
    </details>
    <details class="panel cloud-reference">
      <summary class="cloud-details-summary">${am ? "ስለ ሞዴሎች፣ ግላዊነት እና የአጠቃቀም ገደቦች" : "About models, privacy and usage limits"}</summary>
      <p>${am ? "Prompt እና የምትጭነው reference image ለማመንጨት ወደ የርቀት አገልግሎት ይላካሉ፤ የStudio project database ግን አይላክም።" : "Your prompt and uploaded reference image are sent to the remote service for generation; your Studio project database is not uploaded."}</p>
      <p>${am ? "WaveForcing ዝምተኛ 832×480 ቪዲዮ ይፈጥራል። የአማርኛ ንግግር በChatterbox TTS በተለየ ይፈጠራል። LTX-2.5 አማራጭ ከፍተኛ ጥራትና soundtrack ያለው ሞዴል ነው፤ automatic lip-sync ግን አይደገፍም።" : "WaveForcing creates silent 832×480 clips; generate Amharic dialogue separately with the Chatterbox Amharic TTS workflow. LTX-2.5 is an optional higher-quota alternative with synchronized soundtrack. Automatic lip-sync is not included."}</p>
      <div class="grid grid-2">
        <div class="tool-card"><h3>FLUX.1 Schnell · Image</h3><p>Apache-2.0 model weights. Hosted Space: MIT wrapper. Capacity is provider-managed.</p><a href="https://huggingface.co/black-forest-labs/FLUX.1-schnell" target="_blank" rel="noopener noreferrer">Official model card ↗</a></div>
        <div class="tool-card"><h3>WaveForcing-1.3B · Video</h3><p>Apache-2.0 weights and Space code. 832×480, 16 FPS, 4/5-step distilled generation, 3.75–12-second text-to-video clips. Free shared ZeroGPU A10G capacity; queue/quota limits apply.</p><a href="https://huggingface.co/SJTU-DENG-Lab/WaveForcing-1.3B" target="_blank" rel="noopener noreferrer">Official weights ↗</a> · <a href="https://huggingface.co/spaces/hugging-apps/wave-forcing" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
        <div class="tool-card"><h3>LTX-2.5 Distilled · Video</h3><p>22B model, two-stage upscaling, native 24 FPS and synchronized audio. LTX-2.x Community License applies; shared ZeroGPU xlarge consumes more quota.</p><a href="https://huggingface.co/Lightricks/LTX-2.5-Diffusers" target="_blank" rel="noopener noreferrer">Official model ↗</a> · <a href="https://huggingface.co/spaces/Lightricks/LTX-2.5" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
      </div>
      <p class="tiny">${am ? "የድርጅት ዓመታዊ ገቢ 10 ሚሊዮን USD ወይም ከዚያ በላይ ከሆነ ለcommercial production የተለየ ፈቃድ ሊያስፈልግ ይችላል።" : "Commercial entities at or above US$10M annual revenue may need a separate commercial agreement."}</p>
      <div class="divider"></div><h3>${am ? "ሌሎች የላቁ መሣሪያዎች" : "Other advanced workflows"}</h3>
      <p>${am ? "ComfyUI የሚፈልጉ የPC/GPU ተጠቃሚዎች የworkflow ፋይሎችን እዚህ ማግኘት ይችላሉ።" : "ComfyUI workflow files remain available for users with a local GPU workstation."}</p>
      <a href="https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/tree/ux/smart-simple-studio-v0-14-0/workflows" target="_blank" rel="noopener noreferrer">ComfyUI workflow files ↗</a>
    </details>
  `;
}

export function bindCloudMediaLab(root, { language = "am", toast = () => {}, project = null, onChange = () => {}, onGeneratedMedia = null, onOpenEditor = null } = {}) {
  const $ = selector => root.querySelector(selector);
  const mode = $("#cloudMode");
  const token = $("#cloudToken");
  token.value = hfToken;
  token.addEventListener("input", () => setHuggingFaceToken(token.value));
  const connect = $("#cloudConnect");
  const generate = $("#cloudGenerate");
  const prompt = $("#cloudPrompt");
  if (project?.pendingMediaPrompt) {
    prompt.value = String(project.pendingMediaPrompt).slice(0, 3000);
    project.pendingMediaPrompt = "";
    onChange();
  }
  const seed = $("#cloudSeed");
  const status = $("#cloudStatus");
  const badge = $("#cloudJobBadge");
  const output = $("#cloudOutput");
  const am = language === "am";
  const setStatus = (message, kind = "info") => {
    status.textContent = message;
    status.className = "notice " + (kind === "danger" ? "danger" : kind === "good" ? "cloud-good" : "info");
    badge.textContent = kind === "good" ? (am ? "ተጠናቋል" : "Complete") : kind === "danger" ? (am ? "ስህተት" : "Error") : (am ? "በሂደት ላይ" : "Working");
    badge.className = "tag " + (kind === "good" ? "good" : kind === "danger" ? "off" : "warn");
  };
  const setProgress = value => {
    const wrap = $("#cloudProgress");
    const bar = $("#cloudProgressBar");
    wrap.hidden = false;
    bar.style.width = Math.max(4, Math.min(100, value)) + "%";
  };
  const videoEngine = $("#cloudVideoEngine");
  const sourceInput = $("#cloudSourceImage");
  const connectClient = async selectedMode => {
    const selectedEngine = selectedMode === "video" ? videoEngine.value : "";
    const provider = getProvider(selectedMode, selectedEngine);
    if (!provider) throw new Error("Unknown model provider.");
    const enteredToken = token.value.trim();
    if (enteredToken !== hfToken) activeClients.clear();
    const key = provider.id + ":" + enteredToken;
    if (activeClients.has(key)) return activeClients.get(key);
    const { Client } = await loadGradioClient();
    const options = { events: ["data", "status"], ...(enteredToken ? { token: enteredToken } : {}) };
    setHuggingFaceToken(enteredToken);
    let client;
    try {
      // Prefer the public Gradio origin to avoid a separate Hub metadata lookup.
      // Keep the Space ID as a compatibility fallback for Hub-managed routing.
      client = await Client.connect(provider.host, options);
    } catch (hostError) {
      try {
        client = await Client.connect(provider.id, options);
      } catch (spaceError) {
        throw new Error("Could not connect to the hosted AI service. Direct Space URL: " +
          (hostError?.message || "failed") + ". Space metadata fallback: " +
          (spaceError?.message || "failed"));
      }
    }
    activeClients.set(key, client);
    $("#cloudConnectionBadge").textContent = am ? "ተገናኝቷል" : "Connected";
    $("#cloudConnectionBadge").className = "tag good";
    $("#cloudConnectionInfo").textContent = am ? "የርቀት AI አገልግሎት ጋር ግንኙነት ተፈጥሯል።" : "Connected to the selected AI service.";
    return client;
  };
  const syncVideoEngine = () => {
    const isVideo = mode.value === "video";
    const isLtx = videoEngine.value === "ltx25";
    $("#cloudVideoEngineWrap").hidden = !isVideo;
    $("#cloudVideoDurationWrap").hidden = !isVideo;
    $("#cloudVideoAspectWrap").hidden = !isVideo || !isLtx;
    $("#cloudLtxControlsWrap").hidden = !isVideo || !isLtx;
    $("#cloudImageUploadWrap").hidden = !isVideo || !isLtx;
    sourceInput.disabled = !isVideo || !isLtx;
    sourceInput.required = false;
    $("#cloudImageUploadWrap").querySelector("label").textContent = isLtx
      ? (am ? "የመነሻ ምስል (አማራጭ)" : "Source image (optional)")
      : (am ? "የመነሻ ምስል (አስፈላጊ)" : "Source image (required)");
    $("#cloudSourceImageHelp").textContent = isLtx
      ? (am ? "LTX-2.5 ጽሑፍ-ወደ-ቪዲዮ እና ምስል-ወደ-ቪዲዮ ይደግፋል። JPG/PNG/WebP፣ ከ10MB በታች።" : "LTX-2.5 supports text-to-video and image-to-video. JPG/PNG/WebP, under 10 MB.")
      : (am ? "WaveForcing ጽሑፍ-ወደ-ቪዲዮ ብቻ ነው። 832×480 / 16 FPS፤ ለ9:16 በEditor crop አድርግ።" : "WaveForcing is text-to-video only at 832×480 / 16 FPS; crop to 9:16 in the Editor if needed.");
    $("#cloudVideoEngineInfo").textContent = providerText("video", language, videoEngine.value);
    const duration = $("#cloudDuration");
    const previousDuration = duration.value;
    const durationOptions = isLtx
      ? [[1,am ? "1 ሰከንድ" : "1 second"],[2,am ? "2 ሰከንድ" : "2 seconds"],[3,am ? "3 ሰከንድ" : "3 seconds"],[4,am ? "4 ሰከንድ" : "4 seconds"],[5,am ? "5 ሰከንድ" : "5 seconds"]]
      : [[15,am ? "3.75 ሰከንድ · 60 frames" : "3.75 seconds · 60 frames"],[24,am ? "6 ሰከንድ · 96 frames" : "6 seconds · 96 frames"],[33,am ? "8.25 ሰከንድ · 132 frames" : "8.25 seconds · 132 frames"],[48,am ? "12 ሰከንድ · 192 frames" : "12 seconds · 192 frames"]];
    duration.innerHTML = durationOptions.map(([value,label]) => '<option value="' + value + '">' + label + '</option>').join("");
    duration.value = durationOptions.some(([value]) => String(value) === previousDuration)
      ? previousDuration : String(isLtx ? 2 : 15);
    $("#cloudAutoLengthWrap").hidden = !isVideo || !isLtx;
    $("#cloudLtxTermsWrap").hidden = !isVideo || !isLtx;
    $("#cloudConnectionBadge").textContent = am ? "ሞዴል ይምረጡ" : "Select a model";
    $("#cloudConnectionBadge").className = "tag warn";
  };
  const syncMode = () => {
    const isVideo = mode.value === "video";
    $("#cloudModeInfo").textContent = providerText(mode.value, language, videoEngine.value);
    $("#cloudImageSizeWrap").hidden = isVideo;
    syncVideoEngine();
    $("#cloudGenerate").textContent = isVideo ? (am ? "✦ ቪዲዮ ፍጠር" : "✦ Generate video") : (am ? "✦ ምስል ፍጠር" : "✦ Generate image");
  };
  mode.addEventListener("change", syncMode);
  videoEngine.addEventListener("change", syncVideoEngine);
  $("#cloudLtxTokenLink").addEventListener("click", event => {
    event.preventDefault();
    const advanced = token.closest("details");
    if (advanced) advanced.open = true;
    token.focus();
    token.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  connect.addEventListener("click", async () => {
    connect.disabled = true;
    try {
      await connectClient(mode.value);
      setStatus(am ? "የAI አገልግሎት ግንኙነት ተሳክቷል።" : "AI service connection successful.", "good");
    } catch (error) {
      setStatus(error.message || String(error), "danger");
    } finally {
      connect.disabled = false;
    }
  });
  $("#cloudForgetToken").addEventListener("click", () => {
    setHuggingFaceToken("");
    token.value = "";
    activeClients.clear();
    $("#cloudConnectionBadge").textContent = am ? "Token ተሰርዟል" : "Token cleared";
    $("#cloudConnectionBadge").className = "tag warn";
    $("#cloudConnectionInfo").textContent = am ? "Token ከmemory ተወግዷል።" : "Token cleared from this page's memory.";
    setStatus(am ? "Token ተወግዷል።" : "Token cleared.");
  });
  $("#cloudReset").addEventListener("click", () => {
    prompt.value = "";
    $("#cloudSourceImage").value = "";
    output.textContent = am ? "የተፈጠረው ውጤት እዚህ ይታያል።" : "Your generated output will appear here.";
    setStatus(am ? "ቅጹ ተጽድቷል።" : "Form cleared.");
  });
  generate.addEventListener("click", async () => {
    const message = validateCloudPrompt(prompt.value);
    if (message) {
      setStatus(am ? "Prompt አስገባ።" : message, "danger");
      prompt.focus();
      return;
    }
    const selectedMode = mode.value;
    const selectedEngine = selectedMode === "video" ? videoEngine.value : "";
    const provider = getProvider(selectedMode, selectedEngine);
    const isLtxVideo = selectedMode === "video" && selectedEngine === "ltx25";
    const isWaveVideo = selectedMode === "video" && selectedEngine === "wave4";
    const source = isLtxVideo ? sourceInput.files[0] : null;
    const autoLength = isLtxVideo && $("#cloudAutoLength").checked;
    if (isLtxVideo && !$("#cloudLtxTerms").checked) {
      setStatus(am ? "LTX-2.x License መመሪያዎችን አንብበህ መቀበል አለብህ።" : "Review and accept the LTX-2.x Community License before using this model.", "danger");
      return;
    }
    if (source && !/^image\/(jpeg|png|webp)$/i.test(source.type)) {
      setStatus(am ? "JPG፣ PNG ወይም WebP ምስል ብቻ ተጠቀም።" : "Use a JPG, PNG or WebP source image.", "danger");
      return;
    }
    if (source && source.size > 10 * 1024 * 1024) {
      setStatus(am ? "ምስሉ ከ10MB በላይ ነው።" : "Image exceeds the 10 MB upload limit.", "danger");
      return;
    }
    generate.disabled = true;
    connect.disabled = true;
    output.textContent = "";
    setProgress(5);
    setStatus(am ? "የAccount እና የዕለት quota በማረጋገጥ ላይ..." : "Checking account and daily usage...");
    const quotaFeature = selectedMode === "video" ? "video" : "image";
    let quotaAttemptCounted = false;
    try {
      const quota = await reserveStudioUsage(quotaFeature);
      if (!quota?.allowed) {
        if (quota?.reason === "signin") {
          throw new Error(am ? "AI ለመጠቀም ከላይ Account ፍጠር ወይም Sign in አድርግ።" : "Create an account or sign in before generating AI media.");
        }
        throw new Error(am ? "የዛሬ የAI አጠቃቀም ገደብህ ደርሷል። ነገ እንደገና ሞክር ወይም Account ፍጠር።" : "Your daily AI usage allowance has been reached. Try again tomorrow or sign in for a higher allowance.");
      }
      quotaAttemptCounted = true;
      setStatus(am ? "Space ጋር በመገናኘት ላይ..." : "Connecting to the model Space...");
      const client = await connectClient(selectedMode);
      const parsedSeed = seed.value.trim() === "" ? 42 : Number(seed.value);
      const value = Number.isFinite(parsedSeed) ? Math.max(0, Math.min(2147483647, parsedSeed)) : 42;
      let inputs;
      if (selectedMode === "image") {
        const size = Number($("#cloudImageSize").value) || 1024;
        inputs = [prompt.value.trim(), value, false, size, size, 4];
      } else {
        const duration = Number($("#cloudDuration").value) || (isWaveVideo ? 15 : 2);
        if (isWaveVideo) {
          inputs = [prompt.value.trim(), "4-step", duration, value];
        } else if (isLtxVideo) {
          const { handle_file } = await loadGradioClient();
          let imageFile = null;
          let sourceWidth = 16;
          let sourceHeight = 9;
          if (source) {
            imageFile = await handle_file(source);
            try {
              const bitmap = await createImageBitmap(source);
              sourceWidth = bitmap.width;
              sourceHeight = bitmap.height;
              bitmap.close?.();
            } catch {
              // The selected aspect preset remains a safe fallback if image metadata cannot be read.
            }
          }
          const dimensions = getLtxDimensions(sourceWidth, sourceHeight, $("#cloudVideoAspect").value);
          const decoder = $("#cloudLtxDecoder").value;
          inputs = [
            prompt.value.trim(), imageFile, dimensions.height, dimensions.width,
            duration, value, decoder, autoLength, false, $("#cloudLtxEnhance").checked
          ];        }
      }
      setProgress(12);
      setStatus(am ? "GPU queue ላይ ተልኳል። እባክህ ጠብቅ..." : "Submitted to the GPU queue. Please wait...");
      const job = client.submit(provider.api, inputs);
      const result = await waitForGradioJob(job, state => {
        const rank = state?.position ?? state?.rank;
        const eta = state?.eta;
        const detail = [
          rank != null ? "Queue " + rank : "",
          eta != null ? "ETA " + Math.round(eta) + "s" : ""
        ].filter(Boolean).join(" · ");
        const label = state?.stage === "generating"
          ? (am ? "በGPU ላይ በመስራት ላይ..." : "Generating on remote GPU...")
          : (am ? "GPU queue ላይ..." : "GPU queue...");
        setStatus(label + (detail ? " " + detail : ""));
        if (state?.stage === "generating") setProgress(60);
      }, 600);
      const file = findMediaFile(result?.data);
      if (!file) {
        const errorText = result?.data?.find?.(item => typeof item === "string" && item.trim());
        throw new Error(typeof errorText === "string" ? errorText.slice(0, 500) : "The Space returned no downloadable media file.");
      }
      quotaAttemptCounted = false;
      const rawUrl = file.url || file.path;
      const fileUrl = resolveGradioFileUrl(rawUrl, provider.host);
      output.innerHTML = "";
      if (file.mediaType === "video") {
        const video = document.createElement("video");
        video.className = "cloud-output-media";
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = fileUrl;
        output.append(video);
        if (selectedMode === "video") {
          const info = document.createElement("p");
          info.className = "tiny";
          info.textContent = isWaveVideo
            ? String(result?.data?.[1] || "WaveForcing-1.3B · 832×480 · 16 FPS · 4-step")
            : "LTX-2.5 · " + (result?.data?.[3] || (Number($("#cloudDuration").value) + " seconds")) +
              " · 24 FPS · seed " + (result?.data?.[2] ?? value) + " · synchronized audio";
          output.append(info);
        }
      } else {
        const image = document.createElement("img");
        image.className = "cloud-output-media";
        image.alt = "AI generated image";
        image.src = fileUrl;
        output.append(image);
      }
      const link = document.createElement("a");
      link.className = "button";
      link.href = fileUrl;
      const generatedName = selectedMode === "video"
        ? (isWaveVideo ? "antenehe-ai-waveforging-video.mp4" : "antenehe-ai-ltx25-video.mp4")
        : "antenehe-ai-image.png";
      link.download = generatedName;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = am ? "↓ ውጤቱን አውርድ" : "↓ Download result";
      output.append(link);
      if (typeof onGeneratedMedia === "function") {
        const editorButton = document.createElement("button");
        editorButton.type = "button";
        editorButton.className = "button button-ghost";
        editorButton.textContent = am ? "በFinal Editor ውስጥ አስቀምጥ" : "Save to Final Editor";
        editorButton.disabled = true;
        editorButton.textContent = am ? "ወደ Editor በማስቀመጥ ላይ..." : "Saving to Editor...";
        output.append(editorButton);
        try {
          const response = await fetch(fileUrl);
          if (!response.ok) throw new Error("Generated media download returned HTTP " + response.status);
          const blob = await response.blob();
          if (!blob.size) throw new Error("Generated media file is empty.");
          const kind = file.mediaType === "video" ? "video" : "image";
          await onGeneratedMedia(blob, {
            name: kind === "video" ? generatedName : "antenehe-ai-flux-image.png",
            kind,
            mime: blob.type || (kind === "video" ? "video/mp4" : "image/png")
          });
          editorButton.disabled = false;
          editorButton.textContent = am ? "🎞 Editor ክፈት" : "🎞 Open Final Editor";
          editorButton.onclick = () => onOpenEditor?.();
          setStatus(am ? "AI ውጤቱ ተፈጥሯል፣ በProject ተቀምጧል እና ወደ Editor timeline ገብቷል።" : "AI output generated, saved locally and added to the Editor timeline.", "good");
        } catch (saveError) {
          editorButton.disabled = true;
          editorButton.textContent = am ? "Auto-save አልተሳካም፤ Download አድርግ" : "Auto-save unavailable — download the file";
          editorButton.title = saveError.message || String(saveError);
          setStatus(am
            ? "AI ውጤቱ ተፈጥሯል፤ ግን ወደ Editor auto-save አልተሳካም። ፋይሉን Download አድርገህ በEditor አስገባ።"
            : "AI output generated, but automatic Editor storage failed. Download it and import it manually.", "good");
        }
      } else {
        setStatus(am ? "ማመንጨቱ ተጠናቋል። ውጤቱን አውርድ።" : "Generation complete. Download your output.", "good");
      }
      setProgress(100);
      toast(am ? "ውጤት ተፈጥሯል።" : "Generation completed.");
    } catch (error) {
      let message = error.message || String(error);
      if (quotaAttemptCounted) message += am ? " ይህ የማመንጨት ሙከራ በዛሬው ገደብ ውስጥ ተቆጥሯል።" : " This generation attempt counts toward today’s allowance.";
      setStatus(message, "danger");
      toast(message);
    } finally {
      generate.disabled = false;
      connect.disabled = false;
    }
  });
  syncMode();
}
