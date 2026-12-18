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

export function getProvider(mode) {
  if (mode === "video") return PROVIDERS.video;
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

function providerText(mode, lang) {
  if (mode === "video") {
    return lang === "am"
      ? "LTX-2.5 Distilled · 22B፣ 2-stage latent upscaling፣ 24 FPS፣ ከቪዲዮ ጋር የተመሳሰለ ድምፅ። Text-to-video እና image-to-video። የአማርኛ ንግግር በAudio Studio OmniVoice በተለየ ይመነጫል፤ በራሱ lip-sync አያደርግም።"
      : "LTX-2.5 Distilled · 22B two-stage latent upscaling, native 24 FPS and synchronized audio. Text-to-video and image-to-video. Amharic spoken dialogue is generated separately with OmniVoice in Audio Studio; automatic lip-sync is not provided.";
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
    <div class="notice info">${am ? "LTX-2.5 የተመሳሰለ soundtrack ያመነጫል፤ የአማርኛ ንግግርና narration ግን በAudio Studio OmniVoice በተለየ ይመነጫል። Automatic lip-sync አይደገፍም።" : "LTX-2.5 returns a synchronized soundtrack, but spoken Amharic dialogue must be generated separately in Audio Studio with OmniVoice. Automatic lip-sync is not included."}</div>
    <details class="panel cloud-auth">
      <summary class="panel-head" style="cursor:pointer;list-style:none"><h2>Advanced connection</h2><span id="cloudConnectionBadge" class="tag warn">${am ? "አልተገናኘም" : "Not connected"}</span></summary>
      <div class="field"><label for="cloudToken">${am ? "Hugging Face access token (read-only)" : "Hugging Face access token (read-only)"}</label>
        <input id="cloudToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="hf_••••••••••••••••">
        <small>${am ? "Read-only token በዚህ tab memory ብቻ ይቆያል፤ localStorage/IndexedDB/Studio database አይቀመጥም። AI Movie Creator ሲጠቀም በHTTPS ወደ Supabase generation function ይላካል እና Hugging Face ላይ የእርስዎን free ZeroGPU quota ለመጠቀም ይተላለፋል። በStudio ውስጥ አይመዘገብም። Free quota ውስን ነው፤ በቂ GPU seconds ካልቀሩ ሞዴሉ ጥያቄውን ሊከለክል ይችላል።" : "A read-only token stays in this tab memory only. It is not saved to localStorage, IndexedDB or the Studio database. AI Movie Creator sends it over HTTPS to the Supabase generation function, which forwards it to Hugging Face to use your own free ZeroGPU quota. The Studio does not persist it. Free quota is limited; a request may be rejected when too few GPU seconds remain."}</small>
      </div>
      <div class="row">
        <button class="button" id="cloudConnect">${am ? "ግንኙነት ፈትሽ" : "Connect & verify"}</button>
        <a class="button button-ghost" href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer">${am ? "Token አስተዳድር" : "Manage token"} ↗</a>
        <button class="button button-ghost" id="cloudForgetToken">${am ? "Token አጥፋ" : "Clear token"}</button>
      </div>
      <p id="cloudConnectionInfo" class="muted">${am ? "LTX-2.5 ያለ token ሊሞከር ይችላል፤ optional read-only token የAccount ግንኙነትን ሊያሻሽል ይችላል። FLUX ያለ token ይሰራል።" : "LTX-2.5 can be tried without a token; an optional read-only token may associate requests with your account. FLUX can also be tried anonymously."}</p>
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
          <select id="cloudVideoEngine" aria-label="Video model"><option value="ltx25" selected>LTX-2.5 · High Quality</option></select>
          <small id="cloudVideoEngineInfo">${am ? "LTX-2.5 ሁለት-ደረጃ ጥራት ማሻሻያ እና ተመሳሰለ ድምፅ ይጠቀማል።" : "LTX-2.5 uses two-stage latent upscaling and synchronized audio."}</small>
        </div>
        <div class="field" id="cloudVideoDurationWrap" hidden>
          <label for="cloudDuration">${am ? "የቪዲዮ ርዝመት" : "Clip duration"}</label>
          <select id="cloudDuration"><option value="1">1 second</option><option value="2" selected>2 seconds</option><option value="3">3 seconds</option><option value="4">4 seconds</option><option value="5">5 seconds</option></select>
        </div>
        <label class="field" id="cloudAutoLengthWrap"><span>${am ? 'AI ቆይታ ይምረጥ (እስከ 15 ሰከንድ)' : 'Let AI choose the duration (up to 15 seconds)'}</span><span class="row"><input id="cloudAutoLength" type="checkbox"> <small>${am ? 'የLTX-2.5 duration head በprompt መሰረት ቆይታ ይመርጣል። ይህ ሙሉ 15 ሰከንድ GPU quota ሊያስይዝ ይችላል።' : 'LTX-2.5 duration head chooses a length from the prompt. The provider may reserve GPU quota for the full 15-second maximum.'}</small></span></label>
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
            <p class="tiny">${am ? "LTX-2.5 የshared Hugging Face ZeroGPU capacity ይጠቀማል፤ queue እና የvisitor quota ሊኖር ይችላል። Read-only token አማራጭ ነው።" : "LTX-2.5 uses shared Hugging Face ZeroGPU capacity; queues and per-visitor quotas apply. A read-only token is optional."}</p>
            <a id="cloudLtxTokenLink" href="#cloudToken">${am ? "Optional Hugging Face read token" : "Optional Hugging Face read token"}</a>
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
        <div class="field" id="cloudImageUploadWrap" hidden><label for="cloudSourceImage">${am ? "የመነሻ ምስል" : "Source image"}</label><input id="cloudSourceImage" type="file" accept="image/jpeg,image/png,image/webp"><small id="cloudSourceImageHelp">${am ? "ለLTX-2.5 የመነሻ ምስል አማራጭ ነው። JPG/PNG/WebP፣ ከ10MB በታች።" : "A source image is optional for LTX-2.5. JPG/PNG/WebP, under 10 MB."}</small></div>
        <div class="form-actions"><button class="button" id="cloudGenerate">${am ? "✦ አሁን ፍጠር" : "✦ Generate now"}</button><button class="button button-ghost" id="cloudReset">${am ? "አጽዳ" : "Clear form"}</button></div>
      </section>
    </div>
    <section class="panel">
      <div class="panel-head"><h2>4. Generation status</h2><span id="cloudJobBadge" class="tag warn">${am ? "ዝግጁ" : "Ready"}</span></div>
      <div id="cloudStatus" class="notice info" role="status" aria-live="polite">${am ? "ከላይ ሞዴል ምረጥ፤ prompt አስገባና Generate ተጫን።" : "Choose a model, enter a prompt and tap Generate."}</div>
      <div id="cloudProgress" class="cloud-progress" hidden><div id="cloudProgressBar"></div></div>
      <div id="cloudOutput" class="empty">${am ? "የተፈጠረው ውጤት እዚህ ይታያል።" : "Your generated output will appear here."}</div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Generation engine details</h2><span class="tag info">Capacity varies</span></div>
      <div class="grid grid-2">
        <div class="tool-card"><h3>FLUX.1 Schnell · Text to Image</h3><p>Apache-2.0 model weights. The hosted Space wrapper is MIT. 12B model; image generation runs on provider-managed inference infrastructure.</p><a href="https://huggingface.co/black-forest-labs/FLUX.1-schnell" target="_blank" rel="noopener noreferrer">Official model card ↗</a> · <a href="https://huggingface.co/spaces/AhmedAbdelrazik/FLUX.1-schnell" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
        <div class="tool-card"><h3>LTX-2.5 Distilled · 22B</h3><p>Two-stage video generation with x2 latent upscaling, native 24 FPS and synchronized audio. Supports text-to-video and image-to-video. Governed by the LTX-2.x Community License.</p><a href="https://huggingface.co/Lightricks/LTX-2.5-Diffusers" target="_blank" rel="noopener noreferrer">Official model ↗</a> · <a href="https://huggingface.co/spaces/Lightricks/LTX-2.5" target="_blank" rel="noopener noreferrer">Official Lightricks ZeroGPU Space ↗</a> · <a href="https://github.com/Lightricks/LTX-2/blob/main/LICENSE-2_x" target="_blank" rel="noopener noreferrer">License ↗</a></div>
        <div class="tool-card"><h3>Multi-shot film workflow</h3><p>Generate short LTX-2.5 scenes, keep the same approved character reference images, then assemble the clips in Final Video Editor or the optional Kaggle workflow. No secondary hosted fallback is currently enabled.</p><a href="https://huggingface.co/spaces/Lightricks/LTX-2.5" target="_blank" rel="noopener noreferrer">LTX-2.5 hosted model ↗</a></div>
      </div>
      <div class="notice">${am ? "LTX-2.5 ከፍተኛ የcompute መጠን ይጠቀማል። ከ2 ሰከንድ ጀምር፤ የዕለት ገደብና queue ሊኖር ይችላል።" : "LTX-2.5 uses a larger compute allocation. Start with a 2-second clip; provider daily limits and queue availability apply."}</div>
      <p class="muted">${am ? "የርቀት አገልግሎቱ ሊዘገይ ወይም ለጊዜው ሊቆም ይችላል። የተፈጠሩ ፋይሎችን በጊዜው አውርድና በመሣሪያህ ላይ አስቀምጥ።" : "Remote services may queue or temporarily fail. Download generated outputs promptly because hosted files may expire."}</p>
    </section>
    <section class="panel"><h2>Advanced local workflow (optional)</h2><p>${am ? "PC እና GPU ካለህ የቀድሞው ComfyUI workflow አሁንም በrepo ውስጥ አለ። ይህ የCloud mode አያስፈልገውም።" : "The original ComfyUI workflows remain optional local experiments for users with a GPU PC. They are not required for cloud mode."}</p><a href="https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/tree/feature/supabase-public-access/workflows" target="_blank" rel="noopener noreferrer">ComfyUI workflow files ↗</a></section>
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
    const client = await Client.connect(provider.id, options);
    activeClients.set(key, client);
    $("#cloudConnectionBadge").textContent = am ? "ተገናኝቷል" : "Connected";
    $("#cloudConnectionBadge").className = "tag good";
    $("#cloudConnectionInfo").textContent = am ? "የርቀት AI አገልግሎት ጋር ግንኙነት ተፈጥሯል።" : "Connected to the selected AI service.";
    return client;
  };
  const syncVideoEngine = () => {
    const isVideo = mode.value === "video";
    const isLtx = true;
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
      : (am ? "LTX-2.5 ምስል አማራጭ ነው። JPG/PNG/WebP፣ ከ10MB በታች።" : "A source image is optional for LTX-2.5. JPG/PNG/WebP, under 10 MB.");
    $("#cloudVideoEngineInfo").textContent = providerText("video", language);
    const fiveSeconds = $("#cloudDuration option[value='5']");
    fiveSeconds.hidden = !isLtx;
    $("#cloudAutoLengthWrap").hidden = !isVideo || !isLtx;
    if (!isLtx && Number($("#cloudDuration").value) > 4) $("#cloudDuration").value = "2";
    $("#cloudLtxTermsWrap").hidden = !isLtx;
    $("#cloudConnectionBadge").textContent = am ? "ሞዴል ይምረጡ" : "Select a model";
    $("#cloudConnectionBadge").className = "tag warn";
  };
  const syncMode = () => {
    const isVideo = mode.value === "video";
    $("#cloudModeInfo").textContent = providerText(mode.value, language);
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
    const source = sourceInput.files[0];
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
          info.textContent = "LTX-2.5 · " + (result?.data?.[3] || (Number($("#cloudDuration").value) + " seconds")) +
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
      link.download = selectedMode === "video" ? "antenehe-ai-ltx25-video.mp4" : "antenehe-ai-image.png";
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
            name: kind === "video" ? "antenehe-ai-ltx25-video.mp4" : "antenehe-ai-flux-image.png",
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
      setStatus(error.message || String(error), "danger");
      toast(error.message || "Generation failed.");
    } finally {
      generate.disabled = false;
      connect.disabled = false;
    }
  });
  syncMode();
}
