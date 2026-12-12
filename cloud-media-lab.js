import { reserveStudioUsage, releaseStudioUsage } from "./studio-auth.js";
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
  video: {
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

export function getProvider(mode) {
  return PROVIDERS[mode] ?? null;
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
    const type = mime.startsWith("video/") || /\\.(mp4|webm|mov)(?:$|\\?)/i.test(path) ? "video" : "image";
    return { ...value, mediaType: type };
  }
  for (const item of Object.values(value)) {
    const found = findMediaFile(item, depth + 1);
    if (found) return found;
  }
  return null;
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
    gradioModulePromise = import("https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js");
  }
  return gradioModulePromise;
}

function providerText(mode, lang) {
  if (mode === "video") {
    return lang === "am"
      ? "Wan2.2 TI2V-5B · ምስልን ወደ አጭር ቪዲዮ ይቀይራል። የመነሻ ምስል ያስፈልጋል።"
      : "Wan2.2 TI2V-5B · turns an uploaded image into a short video. A source image is required.";
  }
  return lang === "am"
    ? "FLUX.1 Schnell · ከጽሑፍ ወደ ምስል። 1024×1024 በ4 steps ይጀምራል።"
    : "FLUX.1 Schnell · text to image. Starts at 1024×1024 with 4 steps.";
}

export function renderCloudMediaLab(lang = "am", project = {}) {
  const am = lang === "am";
  return `
    <div class="page-head">
      <div><div class="eyebrow">CLOUD GENERATION · HUGGING FACE · ANDROID READY</div>
      <h1>AI Media Lab</h1>
      <p>${am ? "በስልክህ ላይ ብቻ ሆነህ ምስልና ቪዲዮ ፍጠር። የPC/GPU ግንኙነት አያስፈልግም።" : "Generate images and videos from your phone. No local PC or GPU connection required."}</p></div>
    </div>
    <div class="notice info"><strong>${am ? "Cloud processing:" : "Cloud processing:"}</strong>
      ${am ? "የምትጭነው ምስልና prompt ወደ Hugging Face Space ይላካሉ። የፊልም ፕሮጀክትህ ውሂብ በዚህ ተግባር አይላክም።" : "Your prompt and any uploaded image are sent to the selected Hugging Face Space. Your studio project database is not uploaded."}
    </div>
    <section class="panel cloud-auth">
      <div class="panel-head"><h2>1. Hugging Face connection</h2><span id="cloudConnectionBadge" class="tag warn">${am ? "አልተገናኘም" : "Not connected"}</span></div>
      <div class="field"><label for="cloudToken">${am ? "Hugging Face access token (አማራጭ)" : "Hugging Face access token (optional)"}</label>
        <input id="cloudToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="hf_••••••••••••••••">
        <small>${am ? "በRAM ብቻ ይቆያል፤ localStorage ወይም server ላይ አይቀመጥም። Read-only token ብቻ ተጠቀም።" : "Held in memory only; never saved to localStorage or sent to Netlify. Use a read-only token."}</small>
      </div>
      <div class="row">
        <button class="button" id="cloudConnect">${am ? "ግንኙነት ፈትሽ" : "Connect & verify"}</button>
        <a class="button button-ghost" href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer">${am ? "Token ፍጠር" : "Create token"} ↗</a>
        <button class="button button-ghost" id="cloudForgetToken">${am ? "Token አጥፋ" : "Clear token"}</button>
      </div>
      <p id="cloudConnectionInfo" class="muted">${am ? "Token ካልገባህ ያለ authentication መሞከር ትችላለህ፤ የquota ገደብ ይኖራል።" : "You can try without a token; anonymous usage has stricter limits."}</p>
    </section>
    <div class="grid grid-2 cloud-model-grid">
      <section class="panel">
        <div class="panel-head"><h2>2. Generation mode</h2><span class="tag info">Cloud GPU</span></div>
        <div class="field"><label for="cloudMode">${am ? "የማመንጨት አይነት" : "Generation type"}</label>
          <select id="cloudMode"><option value="image">Image · FLUX.1 Schnell</option><option value="video">Video · Wan2.2 Image-to-Video</option></select>
        </div>
        <p id="cloudModeInfo" class="muted">${providerText("image", lang)}</p>
        <div class="field"><label for="cloudSeed">Seed</label><input id="cloudSeed" type="number" min="0" max="2147483647" value="42"></div>
        <div class="field" id="cloudImageSizeWrap"><label for="cloudImageSize">${am ? "የምስል መጠን" : "Image size"}</label><select id="cloudImageSize"><option value="1024">1024 × 1024</option><option value="768">768 × 768</option><option value="512">512 × 512</option></select></div>
        <div class="field" id="cloudVideoDurationWrap" hidden><label for="cloudDuration">${am ? "የቪዲዮ ርዝመት" : "Video duration"}</label><select id="cloudDuration"><option value="1">1 second</option><option value="2">2 seconds</option><option value="3">3 seconds</option><option value="4">4 seconds</option></select></div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>3. Creative prompt</h2><span class="tag good">${am ? "በስልክ የተስማማ" : "Mobile ready"}</span></div>
        <div class="field"><label for="cloudPrompt">${am ? "የምስል / ቪዲዮ መግለጫ" : "Image / video prompt"}</label>
          <textarea id="cloudPrompt" rows="5" maxlength="3000" placeholder="Cinematic Ethiopian drama, Addis Ababa at blue hour, realistic 35mm film, expressive lighting...">${html(project.pendingMediaPrompt || "")}</textarea>
        </div>
        <div class="field" id="cloudImageUploadWrap" hidden><label for="cloudSourceImage">${am ? "የመነሻ ምስል (አስፈላጊ)" : "Source image (required)"}</label><input id="cloudSourceImage" type="file" accept="image/jpeg,image/png,image/webp"><small>${am ? "JPG/PNG/WebP፤ ከ10MB በታች ይሁን።" : "JPG/PNG/WebP; keep it under 10 MB."}</small></div>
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
      <div class="panel-head"><h2>Open models & usage</h2><span class="tag info">Free quota varies</span></div>
      <div class="grid grid-2">
        <div class="tool-card"><h3>FLUX.1 Schnell · Text to Image</h3><p>Apache-2.0 model weights. The hosted Space wrapper is MIT. 12B model; image generation runs on the Space owner's ZeroGPU.</p><a href="https://huggingface.co/black-forest-labs/FLUX.1-schnell" target="_blank" rel="noopener noreferrer">Official model card ↗</a> · <a href="https://huggingface.co/spaces/AhmedAbdelrazik/FLUX.1-schnell" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
        <div class="tool-card"><h3>Wan2.2 TI2V-5B · Image to Video</h3><p>Apache-2.0 model weights. The selected Space is currently running ZeroGPU and exposes a short image-to-video workflow.</p><a href="https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B" target="_blank" rel="noopener noreferrer">Official model card ↗</a> · <a href="https://huggingface.co/spaces/petrovic111/wanvideo-studio" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
      </div>
      <div class="notice">${am ? "Hugging Face ነፃ መለያ ZeroGPU በቀን 5 ደቂቃ ያህል የGPU ጊዜ ይሰጣል፤ anonymous ጥያቄዎች 2 ደቂቃ ያህል ናቸው። ይህ የquota ገደብ ነው፣ unlimited አይደለም።" : "Hugging Face documents about 5 minutes/day of ZeroGPU for free accounts and about 2 minutes/day for anonymous users. This is a quota, not unlimited compute."}</div>
      <p class="muted">${am ? "የSpace አገልግሎት ሊቆም፣ queue ሊኖር ወይም quota ሊሞላ ይችላል። ውጤቱን አውርደህ በራስህ መሣሪያ ላይ አስቀምጥ።" : "Spaces can sleep, queue requests or exhaust quota. Download outputs to keep them on your own device."}</p>
    </section>
    <section class="panel"><h2>Advanced local workflow (optional)</h2><p>${am ? "PC እና GPU ካለህ የቀድሞው ComfyUI workflow አሁንም በrepo ውስጥ አለ። ይህ የCloud mode አያስፈልገውም።" : "The original ComfyUI workflows remain in the repository for users with a GPU PC. They are not required for cloud mode."}</p><a href="https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/tree/feature/platinum-film-studio-v1/workflows" target="_blank" rel="noopener noreferrer">ComfyUI workflow files ↗</a></section>
  `;
}

export function bindCloudMediaLab(root, { language = "am", toast = () => {}, project = null, onChange = () => {} } = {}) {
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
  const connectClient = async selectedMode => {
    const provider = getProvider(selectedMode);
    if (!provider) throw new Error("Unknown model provider.");
    const enteredToken = token.value.trim();
    if (enteredToken !== hfToken) activeClients.clear();
    const key = selectedMode + ":" + enteredToken;
    if (activeClients.has(key)) return activeClients.get(key);
    const { Client } = await loadGradioClient();
    const options = enteredToken ? { token: enteredToken } : {};
    hfToken = enteredToken;
    const client = await Client.connect(provider.id, options);
    activeClients.set(key, client);
    $("#cloudConnectionBadge").textContent = am ? "ተገናኝቷል" : "Connected";
    $("#cloudConnectionBadge").className = "tag good";
    $("#cloudConnectionInfo").textContent = am ? "Hugging Face Space ጋር ግንኙነት ተፈጥሯል።" : "Connected to the selected Hugging Face Space.";
    return client;
  };

  mode.addEventListener("change", () => {
    const video = mode.value === "video";
    $("#cloudModeInfo").textContent = providerText(mode.value, language);
    $("#cloudImageSizeWrap").hidden = video;
    $("#cloudVideoDurationWrap").hidden = !video;
    $("#cloudImageUploadWrap").hidden = !video;
    $("#cloudImageUploadWrap").querySelector("input").required = video;
    $("#cloudGenerate").textContent = video ? (am ? "✦ ቪዲዮ ፍጠር" : "✦ Generate video") : (am ? "✦ ምስል ፍጠር" : "✦ Generate image");
    $("#cloudConnectionBadge").textContent = am ? "ሞዴል ይምረጡ" : "Select a model";
    $("#cloudConnectionBadge").className = "tag warn";
  });
  connect.addEventListener("click", async () => {
    connect.disabled = true;
    try {
      await connectClient(mode.value);
      setStatus(am ? "የHugging Face ግንኙነት ተሳክቷል።" : "Hugging Face connection successful.", "good");
    } catch (error) {
      if (quotaReserved && !generationSucceeded) {
        try { await releaseStudioUsage(quotaFeature); } catch (refundError) { console.error("Could not restore AI quota:", refundError); }
      }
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
    const provider = getProvider(selectedMode);
    const source = $("#cloudSourceImage").files[0];
    if (selectedMode === "video" && !source) {
      setStatus(am ? "ለVideo መነሻ ምስል ጫን።" : "Upload a source image for video generation.", "danger");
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
    let quotaReserved = false;
    let generationSucceeded = false;
    try {
      const quota = await reserveStudioUsage(quotaFeature);
      if (!quota?.allowed) {
        if (quota?.reason === "signin") {
          throw new Error(am ? "AI ለመጠቀም ከላይ Account ፍጠር ወይም Sign in አድርግ።" : "Create an account or sign in before generating AI media.");
        }
        throw new Error(am ? "የዛሬ ነፃ ገደብህ ተጠቅመሃል። ነገ እንደገና ሞክር።" : "Your free daily limit is used. Try again tomorrow.");
      }
      quotaReserved = true;
      setStatus(am ? "Space ጋር በመገናኘት ላይ..." : "Connecting to the model Space...");
      const client = await connectClient(selectedMode);
      const value = Math.max(0, Math.min(2147483647, Number(seed.value) || 42));
      let inputs;
      if (selectedMode === "image") {
        const size = Number($("#cloudImageSize").value) || 1024;
        inputs = [prompt.value.trim(), value, false, size, size, 4];
      } else {
        const { handle_file } = await loadGradioClient();
        const file = await handle_file(source);
        inputs = [file, prompt.value.trim(), "blurry, distorted, flickering, inconsistent appearance, unnatural movement, low quality", Number($("#cloudDuration").value) || 1, 16, true];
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
      const file = selectedMode === "image" ? findMediaFile(result?.data?.[0]) : findMediaFile(result?.data?.[1]);
      if (!file) {
        const textResult = result?.data?.[0];
        throw new Error(typeof textResult === "string" ? textResult.slice(0, 500) : "The Space returned no downloadable media file.");
      }
      const rawUrl = file.url || file.path;
      const fileUrl = rawUrl.startsWith("http://") || rawUrl.startsWith("https://") ? rawUrl : rawUrl.startsWith("/") ? new URL(rawUrl, provider.host).href : new URL("/gradio_api/file=" + rawUrl, provider.host).href;
      output.innerHTML = "";
      if (file.mediaType === "video") {
        const video = document.createElement("video");
        video.className = "cloud-output-media";
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = fileUrl;
        output.append(video);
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
      link.download = selectedMode === "video" ? "antenehe-ai-video.mp4" : "antenehe-ai-image.png";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = am ? "↓ ውጤቱን አውርድ" : "↓ Download result";
      output.append(link);
      setProgress(100);
      generationSucceeded = true;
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
  mode.dispatchEvent(new Event("change"));
}
