import { reserveStudioUsage } from "./studio-auth.js";
import { importGeneratedVideoToProject } from "./video-editor.js";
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
  // High-fidelity 22B two-stage model with native 24 FPS and synchronized audio.
  video: {
    id: "Lightricks/LTX-2.5",
    api: "/run",
    title: "LTX-2.5 Distilled",
    host: "https://lightricks-ltx-2-5.hf.space",
    mode: "Text and Image to Video",
    license: "LTX-2.x Community License",
    url: "https://huggingface.co/spaces/Lightricks/LTX-2.5"
  },
  // Keep the Apache-2.0 Wan2.2 route as a lighter fallback.
  videoWan: {
    id: "petrovic111/wanvideo-studio",
    api: "/generate_user_video",
    title: "Wan2.2 TI2V-5B",
    host: "https://petrovic111-wanvideo-studio.hf.space",
    mode: "Image to Video",
    license: "Apache-2.0",
    url: "https://huggingface.co/spaces/petrovic111/wanvideo-studio"
  }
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

export function getProvider(mode, videoEngine = "ltx25") {
  if (mode === "video") return videoEngine === "wan22" ? PROVIDERS.videoWan : PROVIDERS.video;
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

function providerText(mode, lang, videoEngine = "ltx25") {
  if (mode === "video" && videoEngine === "wan22") {
    return lang === "am"
      ? "Wan2.2 TI2V-5B · ፈጣን አማራጭ፤ 832×480 የምስል-to-video፣ 1–4 ሰከንድ። የመነሻ ምስል ያስፈልጋል።"
      : "Wan2.2 TI2V-5B · lighter fallback; 832×480 image-to-video, 1–4 seconds. A source image is required.";
  }
  if (mode === "video") {
    return lang === "am"
      ? "LTX-2.5 Distilled · 22B፣ 2-stage latent upscaling፣ 24 FPS፣ ከቪዲዮ ጋር የተመሳሰለ ድምፅ። Text-to-video እና image-to-video።"
      : "LTX-2.5 Distilled · 22B two-stage latent upscaling, native 24 FPS and synchronized audio. Text-to-video and image-to-video.";
  }
  return lang === "am"
    ? "FLUX.1 Schnell · ከጽሑፍ ወደ ምስል። 1024×1024 በ4 steps ይጀምራል።"
    : "FLUX.1 Schnell · text to image. Starts at 1024×1024 with 4 steps.";
}

export function renderCloudMediaLab(lang = "am", project = {}) {
  const am = lang === "am";
  return `
    <div class="page-head">
      <div><div class="eyebrow">CLOUD GENERATION · PROFESSIONAL WORKFLOW · ANDROID READY</div>
      <h1>AI Media Lab</h1>
      <p>${am ? "በስልክህ ላይ ብቻ ሆነህ ምስልና ቪዲዮ ፍጠር። የPC/GPU ግንኙነት አያስፈልግም።" : "Generate images and videos from your phone. No local PC or GPU connection required."}</p></div>
    </div>
    <div class="notice info"><strong>${am ? "Cloud processing:" : "Cloud processing:"}</strong>
      ${am ? "የምታስገባው prompt እና የምትጭነው ምስል ለማመንጨት ወደ ተዋቀረው የርቀት አገልግሎት ይላካሉ። የፊልም ፕሮጀክትህ ዳታቤዝ አይላክም።" : "Your prompt and any uploaded image are sent to the configured remote generation service. Your studio project database is not uploaded."}
    </div>
    <details class="panel cloud-auth">
      <summary class="panel-head" style="cursor:pointer;list-style:none"><h2>Advanced connection</h2><span id="cloudConnectionBadge" class="tag warn">${am ? "አልተገናኘም" : "Not connected"}</span></summary>
      <div class="field"><label for="cloudToken">${am ? "Hugging Face access token (read-only)" : "Hugging Face access token (read-only)"}</label>
        <input id="cloudToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="hf_••••••••••••••••">
        <small>${am ? "በBrowser memory ብቻ ይቆያል፤ localStorage ወይም Studio server ላይ አይቀመጥም። LTX-2.5 የራስህን read-only token ይፈልጋል። Wan fallback Space የread-only token ሊፈልግ ወይም ለጊዜው ላይገኝ ይችላል፤ status አረጋግጥ። Image ያለ token ሊሞከር ይችላል።" : "Held in browser memory only; never persisted or sent to the Studio backend. LTX-2.5 requires a read-only token. The Wan fallback Space may also require a read-only token or be temporarily unavailable; check its status. Image can be tried without a token."}</small>
      </div>
      <div class="row">
        <button class="button" id="cloudConnect">${am ? "ግንኙነት ፈትሽ" : "Connect & verify"}</button>
        <a class="button button-ghost" href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer">${am ? "Token አስተዳድር" : "Manage token"} ↗</a>
        <button class="button button-ghost" id="cloudForgetToken">${am ? "Token አጥፋ" : "Clear token"}</button>
      </div>
      <p id="cloudConnectionInfo" class="muted">${am ? "LTX-2.5 የራስህን HF quota ለመጠቀም read-only token ይፈልጋል። Wan fallback Space የread-only token ሊፈልግ ወይም ላይገኝ ይችላል። FLUX ያለ token ሊሞከር ይችላል።" : "LTX-2.5 needs a read-only token to use your account quota. The Wan fallback Space may also require a token or be temporarily unavailable; FLUX can be tried without one."}</p>
    </details>
    <div class="grid grid-2 cloud-model-grid">
      <section class="panel">
        <div class="panel-head"><h2>2. Generation mode</h2><span class="tag info">Cloud GPU</span></div>
        <div class="field"><label for="cloudMode">${am ? "የማመንጨት አይነት" : "Generation type"}</label>
          <select id="cloudMode"><option value="image">Image · FLUX.1 Schnell</option><option value="video">Video · LTX-2.5 High Quality</option></select>
        </div>
        <p id="cloudModeInfo" class="muted">${providerText("image", lang)}</p>
        <div class="field"><label for="cloudSeed">Seed</label><input id="cloudSeed" type="number" min="0" max="2147483647" value="42"></div>
        <div class="field" id="cloudImageSizeWrap"><label for="cloudImageSize">${am ? "የምስል መጠን" : "Image size"}</label><select id="cloudImageSize"><option value="1024">1024 × 1024</option><option value="768">768 × 768</option><option value="512">512 × 512</option></select></div>
        <div class="field" id="cloudVideoEngineWrap" hidden>
          <label for="cloudVideoEngine">${am ? "የቪዲዮ ሞዴል" : "Video engine"}</label>
          <select id="cloudVideoEngine"><option value="ltx25" selected>LTX-2.5 · High Quality</option><option value="wan22">Wan2.2 TI2V-5B · Lighter fallback</option></select>
          <small id="cloudVideoEngineInfo">${am ? "LTX-2.5 ሁለት-ደረጃ ጥራት ማሻሻያ እና ተመሳሰለ ድምፅ ይጠቀማል።" : "LTX-2.5 uses two-stage latent upscaling and synchronized audio."}</small>
        </div>
        <div class="field" id="cloudVideoDurationWrap" hidden>
          <label for="cloudDuration">${am ? "የቪዲዮ ርዝመት" : "Clip duration"}</label>
          <select id="cloudDuration"><option value="1">1 second</option><option value="2" selected>2 seconds</option><option value="3">3 seconds</option><option value="4">4 seconds</option><option value="5">5 seconds</option></select>
        </div>
        <div class="field" id="cloudVideoAspectWrap" hidden>
          <label for="cloudVideoAspect">${am ? "የፊልም ቅርጽ" : "Video aspect ratio"}</label>
          <select id="cloudVideoAspect"><option value="source" selected>${am ? "የመነሻ ምስሉን ተከተል" : "Follow source image"}</option><option value="landscape">16:9 · Landscape</option><option value="portrait">9:16 · Portrait</option></select>
        </div>
        <div id="cloudLtxControlsWrap" hidden>
          <div class="field">
            <label for="cloudLtxDecoder">${am ? "የVideo Decoder" : "Video decoder"}</label>
            <select id="cloudLtxDecoder"><option value="diffusion" selected>${am ? "Diffusion · የሞዴሉ ዋና decoder" : "Diffusion · native detail decoder"}</option><option value="conv">${am ? "Convolution · ፈጣን" : "Convolution · faster"}</option></select>
            <small>${am ? "Diffusion decoder የበለጠ ጥራት ይሰጣል፤ ተጨማሪ GPU quota ይጠቀማል።" : "The native LTX-2.5 diffusion decoder costs more GPU quota than the convolutional fallback."}</small>
          </div>
          <label class="check-row"><input id="cloudLtxEnhance" type="checkbox" checked><span>${am ? "Prompt በተጨማሪ AI አሻሽል" : "Enhance prompt with the auxiliary AI model"}<small>${am ? "Prompt-ን ያሻሽላል፤ ተጨማሪ queue ሊኖር ይችላል። ካልተሳካ የጻፍከውን ይጠቀማል።" : "Expands the prompt; may add a separate queue wait. If unavailable, your original prompt is used."}</small></span></label>
          <div class="notice info" id="cloudLtxTermsWrap">
            <label class="check-row"><input id="cloudLtxTerms" type="checkbox"><span>${am ? "የLTX-2.x Community License ሙሉ ውሎችን፣ Attachment A እና የአጠቃቀም ገደቦችን እቀበላለሁ።" : "I agree to the full LTX-2.x Community License, including Attachment A and all use restrictions."}</span></label>
            <p class="tiny">${am ? "የከፍተኛ ጥራት ሞዴሉ የHugging Face ዕለታዊ quota ይጠቀማል፤ የራስህን read-only token በAdvanced connection አስገባ።" : "High-quality generation uses your Hugging Face daily quota. Add your read-only token in Advanced connection."}</p>
            <a id="cloudLtxTokenLink" href="#cloudToken">${am ? "የHugging Face read token አስገባ" : "Add Hugging Face read token"}</a>
            <div class="tiny" style="margin-top:7px"><a href="https://github.com/Lightricks/LTX-2/blob/main/LICENSE-2_x" target="_blank" rel="noopener noreferrer">LTX-2.x License ↗</a></div>
            <small>${am ? "የድርጅት ዓመታዊ ገቢ 10 ሚሊዮን USD ወይም ከዚያ በላይ ከሆነ ለcommercial production የተለየ ፈቃድ ሊያስፈልግ ይችላል።" : "Commercial entities at or above US$10M annual revenue need a separate commercial agreement for commercial/production use."}</small>
          </div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>3. Creative prompt</h2><span class="tag good">${am ? "በስልክ የተስማማ" : "Mobile ready"}</span></div>
        <div class="field"><label for="cloudPrompt">${am ? "የምስል / ቪዲዮ መግለጫ" : "Image / video prompt"}</label>
          <textarea id="cloudPrompt" rows="5" maxlength="3000" placeholder="Cinematic Ethiopian drama, Addis Ababa at blue hour, realistic 35mm film, expressive lighting...">${html(project.pendingMediaPrompt || "")}</textarea>
        </div>
        <div class="field" id="cloudImageUploadWrap" hidden><label for="cloudSourceImage">${am ? "የመነሻ ምስል" : "Source image"}</label><input id="cloudSourceImage" type="file" accept="image/jpeg,image/png,image/webp"><small id="cloudSourceImageHelp">${am ? "LTX-2.5 ላይ ምስል አማራጭ ነው፤ Wan2.2 ግን ያስፈልገዋል። JPG/PNG/WebP፣ ከ10MB በታች።" : "Optional for LTX-2.5; required for Wan2.2. JPG/PNG/WebP, under 10 MB."}</small></div>
        <div class="form-actions"><button class="button" id="cloudGenerate">${am ? "✦ አሁን ፍጠር" : "✦ Generate now"}</button><button class="button button-ghost" id="cloudReset">${am ? "አጽዳ" : "Clear form"}</button></div>
      </section>
    </div>
    <section class="panel">
      <div class="panel-head"><h2>4. Generation status</h2><span id="cloudJobBadge" class="tag warn">${am ? "ዝግጁ" : "Ready"}</span></div>
      <div id="cloudStatus" class="notice info" role="status" aria-live="polite">${am ? "ከላይ ሞዴል ምረጥ፤ prompt አስገባና Generate ተጫን።" : "Choose a model, enter a prompt and tap Generate."}</div>
      <div id="cloudProgress" class="cloud-progress" hidden><div id="cloudProgressBar"></div></div>
      <div id="cloudOutput" class="empty">${am ? "የተፈጠረው ውጤት እዚህ ይታያል።" : "Your generated output will appear here."}</div>
      <p class="tiny">${am ? "ቪዲዮ ከተፈጠረ በኋላ “ወደ Final Video Editor ጨምር” የሚለውን ተጫን፤ ትዕይንቱ በአካባቢ IndexedDB ይቀመጣልና timeline ላይ ይጨመራል። ወይም MP4 አውርደህ በEditor ውስጥ Add media ተጠቀም።" : "After video generation, tap “Add scene to Final Video Editor” to save it in local IndexedDB and append it to the timeline. Or download the MP4 and use Add media in the editor."}</p>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Generation engine details</h2><span class="tag info">Capacity varies</span></div>
      <div class="grid grid-2">
        <div class="tool-card"><h3>FLUX.1 Schnell · Text to Image</h3><p>Apache-2.0 model weights. The hosted Space wrapper is MIT. 12B model; image generation runs on provider-managed inference infrastructure.</p><a href="https://huggingface.co/black-forest-labs/FLUX.1-schnell" target="_blank" rel="noopener noreferrer">Official model card ↗</a> · <a href="https://huggingface.co/spaces/AhmedAbdelrazik/FLUX.1-schnell" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
        <div class="tool-card"><h3>LTX-2.5 Distilled · 22B</h3><p>Two-stage video generation with x2 latent upscaling, native 24 FPS and synchronized audio. Supports text-to-video and image-to-video. Governed by the LTX-2.x Community License.</p><a href="https://huggingface.co/Lightricks/LTX-2.5-Diffusers" target="_blank" rel="noopener noreferrer">Official model ↗</a> · <a href="https://huggingface.co/spaces/Lightricks/LTX-2.5" target="_blank" rel="noopener noreferrer">Official hosted Space ↗</a> · <a href="https://github.com/Lightricks/LTX-2/blob/main/LICENSE-2_x" target="_blank" rel="noopener noreferrer">License ↗</a></div>
        <div class="tool-card"><h3>Wan2.2 TI2V-5B · Fallback</h3><p>Apache-2.0 model weights. Short 832×480 image-to-video path for cases where the high-quality model is unavailable or quota is limited.</p><a href="https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B" target="_blank" rel="noopener noreferrer">Official model card ↗</a> · <a href="https://huggingface.co/spaces/petrovic111/wanvideo-studio" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
      </div>
      <div class="notice">${am ? "LTX-2.5 ከፍተኛ የcompute መጠን ይጠቀማል። ከ2 ሰከንድ ጀምር፤ የዕለት ገደብና queue ሊኖር ይችላል።" : "LTX-2.5 uses a larger compute allocation. Start with a 2-second clip; provider daily limits and queue availability apply."}</div>
      <p class="muted">${am ? "የርቀት አገልግሎቱ ሊዘገይ ወይም ለጊዜው ሊቆም ይችላል። የተፈጠሩ ፋይሎችን በጊዜው አውርድና በመሣሪያህ ላይ አስቀምጥ።" : "Remote services may queue or temporarily fail. Download generated outputs promptly because hosted files may expire."}</p>
    </section>
    <section class="panel"><h2>Advanced local workflow (optional)</h2><p>${am ? "PC እና GPU ካለህ የቀድሞው ComfyUI workflow አሁንም በrepo ውስጥ አለ። ይህ የCloud mode አያስፈልገውም።" : "The original ComfyUI workflows remain in the repository for users with a GPU PC. They are not required for cloud mode."}</p><a href="https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/tree/feature/supabase-public-access/workflows" target="_blank" rel="noopener noreferrer">ComfyUI workflow files ↗</a></section>
  `;
}

export function bindCloudMediaLab(root, { language = "am", toast = () => {}, project = null, onChange = () => {}, onNavigate = () => {}, dbOpen } = {}) {
  const $ = selector => root.querySelector(selector);
  const mode = $("#cloudMode");
  const token = $("#cloudToken");
  token.value = hfToken;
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
    const options = enteredToken ? { token: enteredToken } : {};
    hfToken = enteredToken;
    const client = await Client.connect(provider.id, options);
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
    $("#cloudImageUploadWrap").hidden = !isVideo;
    sourceInput.required = isVideo && !isLtx;
    $("#cloudImageUploadWrap").querySelector("label").textContent = isLtx
      ? (am ? "የመነሻ ምስል (አማራጭ)" : "Source image (optional)")
      : (am ? "የመነሻ ምስል (አስፈላጊ)" : "Source image (required)");
    $("#cloudSourceImageHelp").textContent = isLtx
      ? (am ? "LTX-2.5 ጽሑፍ-ወደ-ቪዲዮ እና ምስል-ወደ-ቪዲዮ ይደግፋል። JPG/PNG/WebP፣ ከ10MB በታች።" : "LTX-2.5 supports text-to-video and image-to-video. JPG/PNG/WebP, under 10 MB.")
      : (am ? "Wan2.2 መነሻ ምስል ይፈልጋል። JPG/PNG/WebP፣ ከ10MB በታች።" : "Wan2.2 requires a source image. JPG/PNG/WebP, under 10 MB.");
    $("#cloudVideoEngineInfo").textContent = providerText("video", language, videoEngine.value);
    const fiveSeconds = $("#cloudDuration option[value='5']");
    fiveSeconds.hidden = !isLtx;
    if (!isLtx && Number($("#cloudDuration").value) > 4) $("#cloudDuration").value = "2";
    $("#cloudLtxTermsWrap").hidden = !isLtx;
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
    hfToken = "";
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
    const source = sourceInput.files[0];
    if (selectedMode === "video" && selectedEngine === "wan22" && !source) {
      setStatus(am ? "Wan2.2 ለመጠቀም መነሻ ምስል ጫን።" : "Upload a source image for Wan2.2.", "danger");
      return;
    }
    if (isLtxVideo && !token.value.trim()) {
      const advanced = token.closest("details");
      if (advanced) advanced.open = true;
      token.focus();
      setStatus(am
        ? "LTX-2.5 ለመጠቀም የHugging Face read-only token አስገባ። ቶከኑ በዚህ ገጽ ብቻ ይቆያል።"
        : "LTX-2.5 requires a Hugging Face read-only token. It remains in this page's memory only.", "danger");
      return;
    }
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
    try {
      const quota = await reserveStudioUsage(quotaFeature);
      if (!quota?.allowed) {
        if (quota?.reason === "signin") {
          throw new Error(am ? "AI ለመጠቀም ከላይ Account ፍጠር ወይም Sign in አድርግ።" : "Create an account or sign in before generating AI media.");
        }
        throw new Error(am ? "የዛሬ የAI አጠቃቀም ገደብህ ደርሷል። ነገ እንደገና ሞክር ወይም Account ፍጠር።" : "Your daily AI usage allowance has been reached. Try again tomorrow or sign in for a higher allowance.");
      }
      setStatus(am ? "Space ጋር በመገናኘት ላይ..." : "Connecting to the model Space...");
      const client = await connectClient(selectedMode);
      const parsedSeed = seed.value.trim() === "" ? 42 : Number(seed.value);
      const value = Number.isFinite(parsedSeed) ? Math.max(0, Math.min(2147483647, parsedSeed)) : 42;
      let inputs;
      if (selectedMode === "image") {
        const size = Number($("#cloudImageSize").value) || 1024;
        inputs = [prompt.value.trim(), value, false, size, size, 4];
      } else {
        const { handle_file } = await loadGradioClient();
        const duration = Number($("#cloudDuration").value) || 2;
        if (isLtxVideo) {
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
            prompt.value.trim(),
            imageFile,
            dimensions.height,
            dimensions.width,
            duration,
            value,
            decoder,
            false,
            false,
            $("#cloudLtxEnhance").checked
          ];
          setStatus("LTX-2.5 · " + dimensions.width + "×" + dimensions.height + " · 24 FPS · " +
            (decoder === "diffusion" ? "High-detail decoder" : "Fast decoder"));
        } else {
          const file = await handle_file(source);
          inputs = [
            file,
            prompt.value.trim(),
            "blurry, distorted, flickering, inconsistent appearance, unnatural movement, low quality",
            Math.min(4, duration),
            32,
            true
          ];
        }
      }
      setProgress(12);
      setStatus(am ? "GPU queue ላይ ተልኳል። እባክህ ጠብቅ..." : "Submitted to the GPU queue. Please wait...");
      const job = client.submit(provider.api, inputs);
      const resultPromise = job.result();
      let elapsed = 0;
      let finished = false;
      resultPromise.then(() => { finished = true; }, () => { finished = true; });
      while (!finished && elapsed < 600) {
        await delay(1800);
        elapsed += 1.8;
        try {
          const current = await job.status();
          const rank = current?.rank ?? current?.position;
          const eta = current?.eta;
          const detail = [rank != null ? "Queue " + rank : "", eta != null ? "ETA " + Math.round(eta) + "s" : ""].filter(Boolean).join(" · ");
          setStatus((am ? "በGPU ላይ በመስራት ላይ... " : "Generating on remote GPU... ") + detail + " · " + Math.round(elapsed) + "s");
          setProgress(Math.min(92, 12 + elapsed / 600 * 80));
        } catch {}
      }
      if (!finished) {
        try { job.cancel(); } catch {}
        throw new Error("Generation timed out after 10 minutes. Try again later.");
      }
      const result = await resultPromise;
      const file = findMediaFile(result?.data);
      if (!file) {
        const errorText = result?.data?.find?.(item => typeof item === "string" && item.trim());
        throw new Error(typeof errorText === "string" ? errorText.slice(0, 500) : "The Space returned no downloadable media file.");
      }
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
          if (isLtxVideo) {
            info.textContent = "LTX-2.5 · " + (result?.data?.[3] || (Number($("#cloudDuration").value) + " seconds")) +
              " · 24 FPS · seed " + (result?.data?.[2] ?? value) + " · synchronized audio";
          } else {
            info.textContent = "Wan2.2 TI2V-5B · 832×480 · 32 FPS output";
          }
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
      link.download = selectedMode === "video"
        ? (isLtxVideo ? "antenehe-ai-ltx25-video.mp4" : "antenehe-ai-wan22-video.mp4")
        : "antenehe-ai-image.png";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = am ? "↓ ውጤቱን አውርድ" : "↓ Download result";
      output.append(link);
      if (selectedMode === "video") {
        const importButton = document.createElement("button");
        importButton.type = "button";
        importButton.className = "button button-ghost";
        importButton.textContent = am ? "＋ ወደ Final Video Editor ጨምር" : "＋ Add scene to Final Video Editor";
        importButton.addEventListener("click", async () => {
          importButton.disabled = true;
          try {
            if (!project || typeof dbOpen !== "function") throw new Error("The local project database is not available. Download the MP4 and import it from Final Video Editor instead.");
            setStatus(am ? "ቪዲዮውን ወደ አካባቢ ፕሮጀክት በማስገባት ላይ..." : "Importing the generated MP4 into your local project...");
            const response = await fetch(fileUrl, { mode: "cors", credentials: "omit" });
            if (!response.ok) throw new Error("The hosted video could not be fetched (" + response.status + "). Download it and use Add media in the editor.");
            const blob = await response.blob();
            if (!blob.size || (blob.type && !blob.type.startsWith("video/"))) throw new Error("The provider did not return a valid video file. Download it and import manually.");
            await importGeneratedVideoToProject(project, blob, link.download, dbOpen);
            onChange();
            setStatus(am ? "ትዕይንቱ በFinal Video Editor timeline ላይ ተጨምሯል።" : "Scene added to the Final Video Editor timeline.", "good");
            toast(am ? "ቪዲዮው ወደ Editor ተጨምሯል።" : "Generated scene added to the editor.");
            onNavigate("editor");
          } catch (error) {
            setStatus(error.message || String(error), "danger");
            toast(error.message || "Could not import generated scene.");
            importButton.disabled = false;
          }
        });
        output.append(importButton);
      }
      setProgress(100);
      setStatus(am ? "ማመንጨቱ ተጠናቋል። ውጤቱን አውርድ።" : "Generation complete. Download your output.", "good");
      toast(am ? "ውጤት ተፈጥሯል።" : "Generation completed.");
    } catch (error) {
      setStatus(error.message || String(error), "danger");
      toast(error.message || "Generation failed.");
    } finally {
      generate.disabled = false;
      connect.disabled = false;
    }
  });
  syncMode();
}
