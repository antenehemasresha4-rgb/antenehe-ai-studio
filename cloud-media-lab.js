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
    id: "Shimti/shimti-ltx-video",
    api: "/text_to_video",
    imageApi: "/image_to_video",
    title: "LTX-Video · Hosted fallback",
    host: "https://shimti-shimti-ltx-video.hf.space",
    mode: "Optional quota-limited fallback",
    license: "Hosted community Space · verify model card terms before commercial use",
    url: "https://huggingface.co/spaces/Shimti/shimti-ltx-video"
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

export function getProviderApi(mode, { hasSourceImage = false } = {}) {
  const provider = getProvider(mode);
  if (!provider) return null;
  return mode === "video" && hasSourceImage ? provider.imageApi : provider.api;
}

export function buildLtxVideoInputs({ prompt, sourceFile = "", ratio = "portrait", duration = 2, seed = 42 } = {}) {
  const dimensions = ratio === "landscape" ? [512, 896] : ratio === "square" ? [512, 512] : [896, 512];
  const [height, width] = dimensions;
  const negativePrompt = "blurry, jittery, distorted face, inconsistent appearance, unnatural movement, low quality, text, subtitles, watermark, flicker";
  return [
    String(prompt || "").trim(), negativePrompt, sourceFile || "", "",
    height, width, sourceFile ? "image-to-video" : "text-to-video",
    Math.max(0.3, Math.min(8.5, Number(duration) || 2)), 9,
    Math.max(0, Math.min(2147483647, Math.trunc(Number(seed) || 0))),
    false, 1, false
  ];
}

export function findGeneratedMedia(result) {
  const firstOutput = Array.isArray(result?.data) ? result.data[0] : result?.data;
  return findMediaFile(firstOutput) || findMediaFile(result?.data);
}

export function resolveCloudFileUrl(file, provider) {
  const raw = String(file?.url || file?.path || "").trim();
  if (!raw) throw new Error("The Space did not return a media URL.");
  let url;
  if (/^https?:\/\//i.test(raw)) {
    url = new URL(raw);
  } else {
    const route = raw.startsWith("/gradio_api/") || raw.startsWith("/file=")
      ? raw
      : "/gradio_api/file=" + encodeURIComponent(raw);
    url = new URL(route, provider.host);
  }
  const host = url.hostname.toLowerCase();
  const trustedHost = host === "hf.space" || host.endsWith(".hf.space") ||
    host === "huggingface.co" || host.endsWith(".huggingface.co");
  if (url.protocol !== "https:" || !trustedHost) {
    throw new Error("The Space returned a media URL outside the trusted HTTPS Hugging Face hosts.");
  }
  return url.href;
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
    const type = mime.startsWith("video/") || /\.(mp4|webm|mov)(?:$|\?)/i.test(path) ? "video" : "image";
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
      ? "LTX-Video · ከጽሑፍ ወይም ከመነሻ ምስል አጭር ቪዲዮ ይፈጥራል።"
      : "LTX-Video · short text-to-video or image-to-video clips. A start image is optional.";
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
      <p>${am ? "በስልክህ ላይ ሆነህ ምስልና ቪዲዮ ፍጠር።" : "Generate images and videos from your phone."}</p></div>
    </div>
    <div class="notice info">
      <strong>${am ? "ዋና የነፃ ቪዲዮ መንገድ፦ Kaggle Film Factory" : "Primary free video path: Kaggle Film Factory"}</strong>
      <p>${am ? "Wan2.1 ክፍት ሞዴልን በKaggle GPU ለbatch rendering ተጠቀም። Settings → Kaggle AI Film Pipeline ውስጥ Project ZIP አውጣ። ከታች ያለው LTX የውጭ Hosted fallback ብቻ ነው፤ quota ሊያልቅ ይችላል።" : "Use the open Wan2.1 model on Kaggle GPU for batch rendering. Export the Project ZIP from Settings → Kaggle AI Film Pipeline. LTX below is only an external hosted fallback; its free quota can run out."}</p>
      <a href="https://raw.githubusercontent.com/antenehemasresha4-rgb/antenehe-ai-studio/feature/platinum-film-studio-v1/kaggle/antenehe_film_factory.ipynb" target="_blank" rel="noopener noreferrer">${am ? "Kaggle Notebook አውርድ" : "Download Kaggle Film Factory notebook"} ↗</a>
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
          <select id="cloudMode"><option value="image">Image · FLUX.1 Schnell</option><option value="video">Video · LTX-Video (quota-limited fallback)</option></select>
        </div>
        <p id="cloudModeInfo" class="muted">${providerText("image", lang)}</p>
        <div class="field"><label for="cloudSeed">Seed</label><input id="cloudSeed" type="number" min="0" max="2147483647" value="42"></div>
        <div class="field" id="cloudImageSizeWrap"><label for="cloudImageSize">${am ? "የምስል መጠን" : "Image size"}</label><select id="cloudImageSize"><option value="1024">1024 × 1024</option><option value="768">768 × 768</option><option value="512">512 × 512</option></select></div>
        <div class="field" id="cloudVideoDurationWrap" hidden><label for="cloudDuration">${am ? "የቪዲዮ ርዝመት" : "Video duration"}</label><select id="cloudDuration"><option value="1">1 second</option><option value="2" selected>2 seconds</option><option value="3">3 seconds</option><option value="4">4 seconds</option></select></div>
        <div class="field" id="cloudVideoRatioWrap" hidden><label for="cloudVideoRatio">${am ? "የቪዲዮ ቅርጽ" : "Video aspect ratio"}</label><select id="cloudVideoRatio"><option value="portrait" selected>9:16 · Portrait</option><option value="landscape">16:9 · Landscape</option><option value="square">1:1 · Square</option></select></div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>3. Creative prompt</h2><span class="tag good">${am ? "በስልክ የተስማማ" : "Mobile ready"}</span></div>
        <div class="field"><label for="cloudPrompt">${am ? "የምስል / ቪዲዮ መግለጫ" : "Image / video prompt"}</label>
          <textarea id="cloudPrompt" rows="5" maxlength="3000" placeholder="Cinematic Ethiopian drama, Addis Ababa at blue hour, realistic 35mm film, expressive lighting...">${html(project.pendingMediaPrompt || "")}</textarea>
        </div>
        <div class="field" id="cloudImageUploadWrap" hidden><label for="cloudSourceImage">${am ? "የመነሻ ምስል (አማራጭ)" : "Optional source image / start frame"}</label><input id="cloudSourceImage" type="file" accept="image/jpeg,image/png,image/webp"><small>${am ? "ምስል ካልጫንክ Text-to-Video ይሠራል። JPG/PNG/WebP፤ ከ10MB በታች።" : "Leave empty for text-to-video. JPG/PNG/WebP; max 10 MB."}</small></div>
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
        <div class="tool-card"><h3>LTX-Video · Text / Image to Video</h3><p>The upstream LTX-Video 0.9.8 model card lists its license as `other`; review the current license before commercial use. The community Space is quota-limited and may queue, sleep or stop.</p><a href="https://huggingface.co/spaces/Shimti/shimti-ltx-video" target="_blank" rel="noopener noreferrer">Model repository ↗</a> · <a href="https://huggingface.co/spaces/Shimti/shimti-ltx-video" target="_blank" rel="noopener noreferrer">Hosted Space ↗</a></div>
      </div>
      <div class="notice">${am ? "Hugging Face ነፃ መለያ ZeroGPU በቀን 5 ደቂቃ ያህል የGPU ጊዜ ይሰጣል፤ anonymous ጥያቄዎች 2 ደቂቃ ያህል ናቸው። ይህ የquota ገደብ ነው፣ unlimited አይደለም።" : "Hugging Face documents about 5 minutes/day of ZeroGPU for free accounts and about 2 minutes/day for anonymous users. This is a quota, not unlimited compute."}</div>
      <p class="muted">${am ? "የSpace አገልግሎት ሊቆም፣ queue ሊኖር ወይም quota ሊሞላ ይችላል። ውጤቱን አውርደህ በራስህ መሣሪያ ላይ አስቀምጥ።" : "Spaces can sleep, queue requests or exhaust quota. Download outputs to keep them on your own device."}</p>
    </section>
    <section class="panel"><h2>Advanced local workflow (optional)</h2><p>${am ? "PC እና GPU ካለህ የቀድሞው ComfyUI workflow አሁንም በrepo ውስጥ አለ። ይህ የCloud mode አያስፈልገውም።" : "The original ComfyUI workflows remain in the repository for users with a GPU PC. They are not required for cloud mode."}</p><a href="https://github.com/antenehemasresha4-rgb/antenehe-ai-studio/tree/feature/platinum-film-studio-v1/workflows" target="_blank" rel="noopener noreferrer">ComfyUI workflow files ↗</a></section>
  `;
}

export function bindCloudMediaLab(root, { language = "am", toast = () => {}, project = null, onChange = () => {}, onAddToEditor = null } = {}) {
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
    $("#cloudVideoRatioWrap").hidden = !video;
    $("#cloudImageUploadWrap").hidden = !video;
    $("#cloudImageUploadWrap").querySelector("input").required = false;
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
    if (source && source.size > 10 * 1024 * 1024) {
      setStatus(am ? "ምስሉ ከ10MB በላይ ነው።" : "Image exceeds the 10 MB upload limit.", "danger");
      return;
    }
    generate.disabled = true;
    connect.disabled = true;
    output.textContent = "";
    setProgress(5);
    setStatus(am ? "Space ጋር በመገናኘት ላይ..." : "Connecting to the model Space...");
    try {
      const client = await connectClient(selectedMode);
      const value = Math.max(0, Math.min(2147483647, Number(seed.value) || 42));
      let inputs;
      if (selectedMode === "image") {
        const size = Number($("#cloudImageSize").value) || 1024;
        inputs = [prompt.value.trim(), value, false, size, size, 4];
      } else {
        const { handle_file } = await loadGradioClient();
        const file = source ? await handle_file(source) : "";
        // The Space exposes separate text_to_video and image_to_video API routes.
        inputs = buildLtxVideoInputs({
          prompt: prompt.value,
          sourceFile: file,
          ratio: $("#cloudVideoRatio").value,
          duration: $("#cloudDuration").value,
          seed: value
        });
      }
      setProgress(12);
      setStatus(am ? "GPU queue ላይ ተልኳል። እባክህ ጠብቅ..." : "Submitted to the GPU queue. Please wait...");
      const apiName = getProviderApi(selectedMode, { hasSourceImage: selectedMode === "video" && Boolean(source) });
      const job = client.submit(apiName, inputs);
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
      const file = findGeneratedMedia(result);
      if (!file) {
        const textResult = result?.data?.[0];
        throw new Error(typeof textResult === "string" ? textResult.slice(0, 500) : "The Space returned no downloadable media file.");
      }
      const fileUrl = resolveCloudFileUrl(file, provider);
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
      if (typeof onAddToEditor === "function") {
        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.className = "button button-ghost";
        addButton.textContent = am ? "＋ ወደ Final Video Editor ላክ" : "＋ Send to Final Video Editor";
        addButton.addEventListener("click", async () => {
          addButton.disabled = true;
          const originalLabel = addButton.textContent;
          addButton.textContent = am ? "ወደ Editor በማስገባት ላይ..." : "Importing into editor...";
          try {
            const response = await fetch(fileUrl, { mode: "cors", credentials: "omit" });
            if (!response.ok) throw new Error("The hosted media file could not be fetched (" + response.status + ").");
            const blob = await response.blob();
            if (!blob.size) throw new Error("The hosted Space returned an empty media file.");
            const filename = file.mediaType === "video" ? "antenehe-ai-video.mp4" : "antenehe-ai-image.png";
            await onAddToEditor(blob, filename, file.mediaType);
            addButton.textContent = am ? "✓ ወደ Editor ተጨምሯል" : "✓ Added to editor";
          } catch (error) {
            addButton.textContent = originalLabel;
            setStatus(
              (am ? "ቀጥታ ወደ Editor ማስገባት አልተሳካም። ፋይሉን አውርድና Final Video Editor ውስጥ በእጅ አስገባ። " : "Direct editor import failed. Download the file and import it manually in Final Video Editor. ") + error.message,
              "danger"
            );
          } finally {
            addButton.disabled = false;
          }
        });
        output.append(addButton);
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
  mode.dispatchEvent(new Event("change"));
}
