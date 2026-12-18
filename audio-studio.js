import { getHuggingFaceToken, setHuggingFaceToken, loadGradioClient, waitForGradioJob } from "./cloud-media-lab.js";
import { reserveStudioUsage } from "./studio-auth.js";

const VOICE_SPACE = "Professor/epfl-light-tts-comparison";
const VOICE_HOST = "https://professor-epfl-light-tts-comparison.hf.space";
const SFX_SPACE = "OpenMOSS-Team/MOSS-SoundEffect-v2.0";
const SFX_HOST = "https://openmoss-team-moss-soundeffect-v2-0.hf.space";

let clients = new Map();
let lastToken = "";
const outputBlobUrls = new WeakMap();

const html = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export function validateVoiceText(value) {
  const text = String(value ?? "").trim();
  if (!text) return "Enter Amharic dialogue or narration first.";
  if (text.length > 3000) return "Voice text must be 3,000 characters or fewer.";
  return "";
}

export function validateSoundPrompt(value, seconds = 8) {
  if (!String(value ?? "").trim()) return "Describe the sound effect first.";
  if (String(value).length > 1000) return "Sound prompt must be 1,000 characters or fewer.";
  const duration = Number(seconds);
  if (!Number.isFinite(duration) || duration < 1 || duration > 30) return "Sound duration must be between 1 and 30 seconds.";
  return "";
}

export function renderAudioStudio(language = "am", project = {}) {
  const am = language === "am";
  const script = project.pendingVoiceText || "";
  return `
    <section class="panel audio-studio">
      <div class="panel-head">
        <div><h2>5. Audio Studio · Voice-over & Sound FX</h2>
        <p class="muted">${am ? "የአማርኛ ውይይት ወደ ድምፅ፤ ambience እና Foley ወደ audio ቀይር።" : "Turn Amharic dialogue into speech and create ambience or Foley sound effects."}</p></div>
        <span class="tag info">CLOUD AUDIO ENGINE</span>
      </div>
      <div class="notice info">
        ${am ? "የአማርኛ Voice እና Sound FX ያመንጫል። ውጤቱ ከተመለሰ በኋላ በProject ውስጥ ይቀመጣል እና ወደ Final Editor timeline ይጨመራል። Reference voice ለvoice cloning ይጠቀማል፤ የሌላ ሰው ድምፅ ከመጠቀምህ በፊት ፈቃድ አግኝ።" : "Voice and sound prompts are sent to configured remote audio services. An uploaded reference voice can be used for voice cloning; get permission before using another person's voice. Generated audio is saved to the Final Editor timeline when file retrieval succeeds; hosted URLs may expire."}
      </div>
      <details class="provider-settings">
        <summary style="cursor:pointer">Advanced provider connection (optional)</summary>
      <div class="field">
        <label for="audioHfToken">${am ? "Provider access token (advanced, optional)" : "Provider access token (advanced, optional)"}</label>
        <input id="audioHfToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="hf_••••••••••••••••">
        <small>${am ? "በBrowser memory ብቻ ይቆያል፤ Media Lab ጋር ይጋራል እና በPermanent storage አይቀመጥም።" : "Held in browser memory only and shared with AI Media Lab; never persisted."}</small>
      </div>
      <div class="form-actions">
        <button class="button button-ghost" id="audioConnect">${am ? "ግንኙነት ፈትሽ" : "Connect & verify"}</button>
        <a class="button button-ghost" href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer">${am ? "Token አስተዳድር" : "Manage token"} ↗</a>
        <button class="button button-ghost" id="audioClearToken">${am ? "Token አጥፋ" : "Clear token"}</button>
        <span id="audioConnectionBadge" class="tag warn">${am ? "አልተገናኘም" : "Not connected"}</span>
      </div>
      </details>
      <div class="grid grid-2 audio-tool-grid">
        <section class="panel panel-nested">
          <div class="panel-head"><h3>Amharic Voice-over</h3><span class="tag warn">OmniVoice · Non-commercial test only</span></div>
          <div class="notice warn">
            ${am ? "ለሙከራ ብቻ፦ ይህ OmniVoice Space የCC-BY-NC-4.0 upstream base ይጠቀማል፤ ለንግድ ውጤት መጠቀም አልተፈቀደም/አልተረጋገጠም። ለmonetized film የKaggle Film Factory ውስጥ Chatterbox Amharic ይጠቀሙ።" : "Non-commercial testing only: this OmniVoice Space uses an upstream CC-BY-NC-4.0 base model; commercial use is not cleared. For monetized films, use Chatterbox Amharic in the Kaggle Film Factory."}
          </div>
          <div class="field">
            <label for="voiceText">${am ? "የሚነበብ የአማርኛ ጽሑፍ" : "Amharic dialogue / narration"}</label>
            <textarea id="voiceText" rows="7" maxlength="3000" placeholder="${am ? "የፊልሙን ውይይት ወይም ትረካ እዚህ አስገባ..." : "Paste the dialogue or narration to speak..."}">${html(script)}</textarea>
          </div>
          <div class="form-actions">
            <button class="button button-ghost button-small" id="voiceLoadAiOutput">${am ? "የOutput ጽሑፍ አስገባ" : "Load current output"}</button>
            <button class="button button-ghost button-small" id="voiceLoadScreenplay">${am ? "Screenplay አስገባ" : "Load screenplay"}</button>
          </div>
          <div class="field">
            <label for="voiceReferenceAudio">${am ? "የReference voice ፋይል (አማራጭ)" : "Reference voice file (optional)"}</label>
            <input id="voiceReferenceAudio" type="file" accept="audio/*">
            <small>${am ? "ራስህ ድምፅ ወይም ፈቃድ ያለው ድምፅ፤ ከ10MB በታች። ካልጫንክ የሞዴሉ default voice ይጠቀማል።" : "Use your own or a voice you have permission to clone; under 10 MB. Without a sample, the model uses its default voice."}</small>
          </div>
          <div class="field">
            <label class="check-row" for="voiceNonCommercialAck">
              <input id="voiceNonCommercialAck" type="checkbox">
              ${am ? "ይህን ድምፅ ለnon-commercial ሙከራ ብቻ እጠቀማለሁ።" : "I will use this OmniVoice output for non-commercial testing only."}
            </label>
          </div>
          <div class="field">
            <label class="check-row" for="voiceReferenceConsent">
              <input id="voiceReferenceConsent" type="checkbox">
              ${am ? "የReference voice ባለቤት የvoice cloning ፈቃድ ሰጥቷል።" : "The voice owner has given informed consent for voice cloning."}
            </label>
          </div>
          <div class="field">
            <label for="voiceReferenceText">${am ? "የReference voice ጽሑፍ (አማራጭ)" : "Reference voice transcript (optional)"}</label>
            <textarea id="voiceReferenceText" rows="2" maxlength="500" placeholder="${am ? "በድምፅ ናሙናው የተነገረው..." : "Words spoken in the reference audio..."}"></textarea>
          </div>
          <button class="button" id="voiceGenerate">${am ? "✦ የአማርኛ ድምፅ ፍጠር" : "✦ Generate Amharic voice"}</button>
          <div id="voiceStatus" class="notice info" role="status" aria-live="polite">${am ? "ጽሑፍ አስገባ፤ reference voice አማራጭ ነው።" : "Enter dialogue or narration. A reference voice is optional."}</div>
          <div id="voiceOutput" class="audio-result empty">${am ? "የድምፅ ውጤት እዚህ ይታያል።" : "Generated voice will appear here."}</div>
        </section>
        <section class="panel panel-nested">
          <div class="panel-head"><h3>Sound Effects · Ambient · Foley</h3><span class="tag info">MOSS v2.0</span></div>
          <div class="field">
            <label for="sfxPrompt">${am ? "የድምፅ መግለጫ (English prompt ይመከራል)" : "Sound description (English prompts recommended)"}</label>
            <textarea id="sfxPrompt" rows="6" maxlength="1000" placeholder="Soft rain on a tin roof at night, distant city traffic, intimate cinematic ambience..."></textarea>
          </div>
          <div class="field-grid">
            <div class="field"><label for="sfxDuration">${am ? "ርዝመት" : "Duration"}</label>
              <select id="sfxDuration"><option value="5">5 seconds</option><option value="8" selected>8 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option><option value="20">20 seconds</option><option value="30">30 seconds</option></select>
            </div>
            <div class="field"><label for="sfxSeed">Seed</label><input id="sfxSeed" type="number" min="0" max="2147483647" value="0"></div>
          </div>
          <button class="button" id="sfxGenerate">${am ? "✦ Sound Effect ፍጠር" : "✦ Generate sound effect"}</button>
          <div id="sfxStatus" class="notice info" role="status" aria-live="polite">${am ? "የambient ወይም Foley ድምፅ መግለጫ ጻፍ።" : "Describe an ambience or Foley sound."}</div>
          <div id="sfxOutput" class="audio-result empty">${am ? "Sound FX ውጤት እዚህ ይታያል።" : "Sound effect output will appear here."}</div>
        </section>
      </div>
      <div class="notice warn">${am ? "የRemote audio አገልግሎቶች በQueue ሊያዘገዩ ወይም ለጊዜው ሊቋረጡ ይችላሉ። የድምፅ ጥራት፣ ዘዬ እና ትክክለኛነት በሰው ይፈትሹ።" : "Remote audio services may queue or temporarily fail. Review pronunciation, accent and audio quality manually."}</div>
    </section>
  `;
}

function findAudioPayload(value, depth = 0) {
  if (value == null || depth > 7) return null;
  if (value instanceof Blob) return { blob: value };
  if (Array.isArray(value)) {
    if (value.length === 2 && Number.isFinite(Number(value[0])) &&
        (Array.isArray(value[1]) || ArrayBuffer.isView(value[1]))) {
      return { sampleRate: Number(value[0]), samples: value[1] };
    }
    for (const item of value) {
      const found = findAudioPayload(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value === "string") {
    if (/^data:audio\//i.test(value) || /^https?:\/\//i.test(value) || /\.(wav|mp3|m4a|ogg|flac)(?:$|\?)/i.test(value)) {
      return { url: value };
    }
    return null;
  }
  if (typeof value !== "object") return null;
  const mime = String(value.mime_type ?? value.mimeType ?? "");
  const url = typeof value.url === "string" ? value.url : "";
  const path = typeof value.path === "string" ? value.path : "";
  if (url || path) {
    const location = url || path;
    if (mime.startsWith("audio/") || /\.(wav|mp3|m4a|ogg|flac)(?:$|\?)/i.test(location) || path.startsWith("/tmp/")) {
      return { url, path, mime };
    }
  }
  if (typeof value.data === "string" && value.data.startsWith("data:audio/")) return { url: value.data };
  for (const item of Object.values(value)) {
    const found = findAudioPayload(item, depth + 1);
    if (found) return found;
  }
  return null;
}

function wavBlob(sampleRate, input) {
  const channels = Array.isArray(input?.[0]) ? input : [input];
  const channelCount = Math.max(1, Math.min(2, channels.length));
  const frames = Math.min(...channels.slice(0, channelCount).map(channel => channel.length));
  if (!frames || frames > sampleRate * 31) throw new Error("Invalid sound-effect audio data.");
  const bytesPerSample = 2;
  const dataBytes = frames * channelCount * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const write = (offset, string) => { for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i)); };
  write(0, "RIFF"); view.setUint32(4, 36 + dataBytes, true); write(8, "WAVE"); write(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * channelCount * bytesPerSample, true);
  view.setUint16(32, channelCount * bytesPerSample, true); view.setUint16(34, 16, true); write(36, "data"); view.setUint32(40, dataBytes, true);
  let offset = 44;
  for (let frame = 0; frame < frames; frame++) {
    for (let ch = 0; ch < channelCount; ch++) {
      const raw = Number(channels[ch][frame]) || 0;
      const sample = Math.max(-1, Math.min(1, raw));
      view.setInt16(offset, sample < 0 ? sample * 32768 : sample * 32767, true);
      offset += 2;
    }
  }
  return new Blob([buffer], { type: "audio/wav" });
}

function audioUrl(payload, host) {
  if (payload.blob) {
    const url = URL.createObjectURL(payload.blob);
    return url;
  }
  if (payload.samples) {
    const blob = wavBlob(payload.sampleRate, payload.samples);
    const url = URL.createObjectURL(blob);
    return url;
  }
  const raw = payload.url || payload.path;
  if (!raw) throw new Error("The Space did not return an audio file.");
  if (/^data:audio\//i.test(raw)) return raw;
  if (/^https?:\/\//i.test(raw)) {
    const parsed = new URL(raw);
    if (!parsed.hostname.endsWith(".hf.space") && !parsed.hostname.endsWith(".huggingface.co") && parsed.hostname !== "hf.space") {
      throw new Error("The Space returned an untrusted audio URL.");
    }
    return raw;
  }
  if (raw.startsWith("/gradio_api/") || raw.startsWith("/file=")) return new URL(raw, host).href;
  const encoded = encodeURIComponent(raw);
  return new URL("/gradio_api/file=" + encoded, host).href;
}

async function getClient(space, host, token) {
  if (token !== lastToken) {
    clients.clear();
    lastToken = token;
  }
  const key = space;
  if (clients.has(key)) return clients.get(key);
  const { Client } = await loadGradioClient();
  const options = { events: ["data", "status"], ...(token ? { token } : {}) };
  let client;
  try {
    client = await Client.connect(host, options);
  } catch (hostError) {
    try {
      client = await Client.connect(space, options);
    } catch (spaceError) {
      throw new Error("Could not connect to the audio Space. Direct Space URL: " +
        (hostError?.message || "failed") + ". Space metadata fallback: " +
        (spaceError?.message || "failed"));
    }
  }
  clients.set(key, client);
  return client;
}

async function waitForJob(job, statusNode, label, timeoutSeconds = 600) {
  return waitForGradioJob(job, state => {
    const rank = state?.position ?? state?.rank;
    const eta = state?.eta;
    const details = [
      rank != null ? "Queue " + rank : "",
      eta != null ? "ETA " + Math.round(eta) + "s" : ""
    ].filter(Boolean).join(" · ");
    const stage = state?.stage === "generating" ? "GPU" : "Queue";
    statusNode.textContent = label + stage + (details ? " · " + details : "");
  }, timeoutSeconds);
}

function showAudio(output, payload, host, filename) {
  const previousUrl = outputBlobUrls.get(output);
  if (previousUrl) URL.revokeObjectURL(previousUrl);
  const url = audioUrl(payload, host);
  if (url.startsWith("blob:")) outputBlobUrls.set(output, url);
  output.classList.remove("empty");
  output.replaceChildren();
  const player = document.createElement("audio");
  player.controls = true;
  player.preload = "metadata";
  player.playsInline = true;
  player.src = url;
  player.className = "audio-player";
  const link = document.createElement("a");
  link.className = "button";
  link.href = url;
  link.download = filename;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "↓ Download audio";
  output.append(player, link);
}

export function bindAudioStudio(root, { language = "am", project = {}, toast = () => {}, onGeneratedMedia = null, onOpenEditor = null } = {}) {
  const $ = selector => root.querySelector(selector);
  const am = language === "am";
  const token = $("#audioHfToken");
  token.value = getHuggingFaceToken();
  const connectionBadge = $("#audioConnectionBadge");
  const connectButton = $("#audioConnect");
  const voiceText = $("#voiceText");
  const voiceStatus = $("#voiceStatus");
  const voiceOutput = $("#voiceOutput");
  const voiceGenerate = $("#voiceGenerate");
  const voiceReferenceAudio = $("#voiceReferenceAudio");
  const voiceReferenceText = $("#voiceReferenceText");
  const sfxPrompt = $("#sfxPrompt");
  const sfxStatus = $("#sfxStatus");
  const sfxOutput = $("#sfxOutput");
  const sfxGenerate = $("#sfxGenerate");

  const setStatus = (node, message, kind = "info") => {
    node.textContent = message;
    node.className = "notice " + (kind === "danger" ? "danger" : kind === "good" ? "cloud-good" : "info");
  };

  const getToken = () => setHuggingFaceToken(token.value.trim());
  const saveAudioToEditor = async (payload, host, filename) => {
    if (typeof onGeneratedMedia !== "function") return false;
    let blob;
    if (payload?.blob instanceof Blob) {
      blob = payload.blob;
    } else if (payload?.samples) {
      blob = wavBlob(payload.sampleRate, payload.samples);
    } else {
      const url = audioUrl(payload, host);
      const response = await fetch(url);
      if (!response.ok) throw new Error("Could not retrieve generated audio for local Editor storage.");
      blob = await response.blob();
    }
    if (!blob.size) throw new Error("The generated audio file is empty.");
    await onGeneratedMedia(blob, { name: filename, kind: "audio", mime: blob.type || "audio/wav" });
    return true;
  };
  const addEditorButton = output => {
    if (typeof onOpenEditor !== "function") return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button button-ghost";
    button.textContent = am ? "🎞 በEditor ክፈት" : "🎞 Open Final Editor";
    button.addEventListener("click", () => onOpenEditor());
    output.append(button);
  };

  connectButton.addEventListener("click", async () => {
    connectButton.disabled = true;
    try {
      const currentToken = getToken();
      await Promise.all([getClient(VOICE_SPACE, VOICE_HOST, currentToken), getClient(SFX_SPACE, SFX_HOST, currentToken)]);
      connectionBadge.textContent = am ? "ሁለቱም Spaces ተገናኝተዋል" : "Both Spaces connected";
      connectionBadge.className = "tag good";
      toast(am ? "ግንኙነት ተሳክቷል።" : "Connected to both Spaces.");
    } catch (error) {
      connectionBadge.textContent = am ? "ግንኙነት አልተሳካም" : "Connection failed";
      connectionBadge.className = "tag off";
      setStatus(voiceStatus, error.message || String(error), "danger");
    } finally {
      connectButton.disabled = false;
    }
  });

  $("#audioClearToken").addEventListener("click", () => {
    token.value = "";
    setHuggingFaceToken("");
    clients.clear();
    lastToken = "";
    connectionBadge.textContent = am ? "Token ተሰርዟል" : "Token cleared";
    connectionBadge.className = "tag warn";
  });

  $("#voiceLoadAiOutput").addEventListener("click", () => {
    const aiOutput = $("#movieOutput")?.value?.trim() || "";
    if (!aiOutput) {
      setStatus(voiceStatus, am ? "በመጀመሪያ AI output አዘጋጅ ወይም ጽሑፉን በእጅ አስገባ።" : "Generate AI text first or paste the dialogue manually.", "danger");
      return;
    }
    voiceText.value = aiOutput.slice(0, 3000);
    setStatus(voiceStatus, am ? "የAI ውጤት ወደ voice ጽሑፍ ተገልብጧል፤ ከመላክ በፊት አስተካክለው።" : "AI output copied into the voice script. Edit it before sending.", "good");
  });

  $("#voiceLoadScreenplay").addEventListener("click", () => {
    const screenplay = String(project.screenplay || "").trim();
    if (!screenplay) {
      setStatus(voiceStatus, am ? "በProject ውስጥ Screenplay የለም።" : "No screenplay is saved in this project.", "danger");
      return;
    }
    voiceText.value = screenplay.slice(0, 3000);
    setStatus(voiceStatus, am ? "Screenplay ጽሑፍ ተገልብጧል፤ የሚነበበውን ውይይት ብቻ አስቀምጥ።" : "Screenplay copied. Keep only the dialogue or narration you want spoken.", "good");
  });

  voiceGenerate.addEventListener("click", async () => {
    if (!$("#voiceNonCommercialAck")?.checked) {
      setStatus(voiceStatus, am
        ? "ይህ OmniVoice ለnon-commercial ሙከራ ብቻ ነው፤ በመጀመሪያ ማስጠንቀቂያውን አረጋግጥ።"
        : "This OmniVoice provider is for non-commercial testing only. Confirm the notice before continuing.", "danger");
      return;
    }
    const text = voiceText.value.trim();
    const error = validateVoiceText(text);
    if (error) { setStatus(voiceStatus, am ? "የአማርኛ ጽሑፍ አስገባ።" : error, "danger"); voiceText.focus(); return; }
    const reference = voiceReferenceAudio.files[0] || null;
    if (reference && !$("#voiceReferenceConsent")?.checked) {
      setStatus(voiceStatus, am
        ? "የReference voice ባለቤት የvoice cloning ፈቃድ መስጠቱን አረጋግጥ።"
        : "Confirm that the reference voice owner has given informed consent before cloning.", "danger");
      return;
    }
    if (reference && reference.size > 10 * 1024 * 1024) {
      setStatus(voiceStatus, am ? "የReference voice ፋይል ከ10MB በላይ ነው።" : "Reference voice exceeds 10 MB.", "danger");
      return;
    }
    voiceGenerate.disabled = true;
    setStatus(voiceStatus, am ? "የAccount እና quota በማረጋገጥ ላይ..." : "Checking account and daily quota...");
    let quotaAttemptCounted = false;
    try {
      const quota = await reserveStudioUsage("voice");
      if (!quota?.allowed) {
        throw new Error(quota?.reason === "signin"
          ? (am ? "Voice generation ለመጠቀም Account ፍጠር ወይም Sign in አድርግ።" : "Create an account or sign in before voice generation.")
          : (am ? "የዛሬ የVoice አጠቃቀም ገደብ ደርሷል።" : "Your daily voice usage allowance has been reached."));
      }
      quotaAttemptCounted = true;
      setStatus(voiceStatus, am ? "OmniVoice Space ጋር በመገናኘት ላይ..." : "Connecting to the OmniVoice Space...");
      const currentToken = getToken();
      const client = await getClient(VOICE_SPACE, VOICE_HOST, currentToken);
      const { handle_file } = await loadGradioClient();
      const referenceFile = reference ? await handle_file(reference) : null;
      setStatus(voiceStatus, am ? "የአማርኛ voice በGPU queue ላይ ተልኳል..." : "Amharic voice request submitted to the GPU queue...");
      const job = client.submit("/generate", [
        "OmniVoice — Amharic specialist",
        "Amharic",
        referenceFile,
        voiceReferenceText.value.trim(),
        text
      ]);
      const result = await waitForJob(job, voiceStatus, am ? "ድምፅ በመፍጠር ላይ · " : "Generating voice · ", 600);
      const payload = findAudioPayload(result?.data?.[0]);
      if (!payload) throw new Error("The TTS Space returned no downloadable audio file.");
      quotaAttemptCounted = false;
      showAudio(voiceOutput, payload, VOICE_HOST, "antenehe-amharic-voice.wav");
      try {
        const saved = await saveAudioToEditor(payload, VOICE_HOST, "antenehe-amharic-voice.wav");
        if (saved) addEditorButton(voiceOutput);
        setStatus(voiceStatus, saved
          ? (am ? "የአማርኛ ድምፅ ተፈጥሯል፣ በProject ውስጥ ተቀምጧል፣ Editor timeline ላይም ገብቷል።" : "Amharic voice generated, saved in your project and added to the Editor timeline.")
          : (am ? "የአማርኛ ድምፅ ተፈጥሯል። አውርደህ አስቀምጥ።" : "Voice generated. Download it to keep a copy."), "good");
      } catch (saveError) {
        addEditorButton(voiceOutput);
        setStatus(voiceStatus, am ? "ድምፁ ተፈጥሯል፤ ግን auto-save አልተሳካም። ከዚህ አውርደህ በEditor ውስጥ አስገባ።" : "Voice generated, but automatic Editor storage failed. Download it here and import it into the Editor.", "danger");
      }
      toast(am ? "የአማርኛ voice-over ተዘጋጅቷል።" : "Amharic voice-over is ready.");
    } catch (err) {
      let message = err.message || String(err);
      if (quotaAttemptCounted) message += am ? " ይህ ሙከራ በዛሬው የVoice/Sound FX ገደብ ውስጥ ተቆጥሯል።" : " This attempt counts toward today’s Voice/Sound FX allowance.";
      setStatus(voiceStatus, message, "danger");
      toast(message);
    } finally {
      voiceGenerate.disabled = false;
    }
  });

  sfxGenerate.addEventListener("click", async () => {
    const seconds = Number($("#sfxDuration").value) || 8;
    const error = validateSoundPrompt(sfxPrompt.value, seconds);
    if (error) { setStatus(sfxStatus, error, "danger"); sfxPrompt.focus(); return; }
    sfxGenerate.disabled = true;
    setStatus(sfxStatus, am ? "የAccount እና quota በማረጋገጥ ላይ..." : "Checking account and daily quota...");
    let quotaAttemptCounted = false;
    try {
      const quota = await reserveStudioUsage("sfx");
      if (!quota?.allowed) {
        throw new Error(quota?.reason === "signin"
          ? (am ? "Sound FX generation ለመጠቀም Account ፍጠር ወይም Sign in አድርግ።" : "Create an account or sign in before sound generation.")
          : (am ? "የዛሬ የSound FX አጠቃቀም ገደብ ደርሷል።" : "Your daily sound-effect usage allowance has been reached."));
      }
      quotaAttemptCounted = true;
      setStatus(sfxStatus, am ? "MOSS SoundEffect Space ጋር በመገናኘት ላይ..." : "Connecting to MOSS SoundEffect...");
      const currentToken = getToken();
      const client = await getClient(SFX_SPACE, SFX_HOST, currentToken);
      const seed = Math.max(0, Math.min(2147483647, Math.trunc(Number($("#sfxSeed").value) || 0)));
      setStatus(sfxStatus, am ? "Sound FX ወደ GPU queue ተልኳል..." : "Sound effect request submitted to the GPU queue...");
      const job = client.submit("/run_inference", [sfxPrompt.value.trim(), seconds, 50, 4.0, 5.0, seed]);
      const result = await waitForJob(job, sfxStatus, am ? "Sound FX በመፍጠር ላይ · " : "Generating sound effect · ", 600);
      const payload = findAudioPayload(result?.data?.[0]);
      if (!payload) throw new Error("The sound-effect Space returned no downloadable audio file.");
      quotaAttemptCounted = false;
      showAudio(sfxOutput, payload, SFX_HOST, "antenehe-sound-effect.wav");
      let saved = false;
      try {
        saved = await saveAudioToEditor(payload, SFX_HOST, "antenehe-sound-effect.wav");
        if (saved) addEditorButton(sfxOutput);
      } catch (saveError) {
        addEditorButton(sfxOutput);
      }
      const returnedStatus = typeof result?.data?.[1] === "string" ? result.data[1] : "";
      setStatus(sfxStatus, returnedStatus || (saved
        ? (am ? "Sound FX ተፈጥሯል እና በEditor timeline ውስጥ ተቀምጧል።" : "Sound effect generated and saved to the Editor timeline.")
        : (am ? "Sound FX ተፈጥሯል። አውርደህ አስቀምጥ።" : "Sound effect generated. Download it to keep a copy.")), "good");
      toast(am ? "Sound FX ተፈጥሯል።" : "Sound effect generated.");
    } catch (err) {
      let message = err.message || String(err);
      if (quotaAttemptCounted) message += am ? " ይህ ሙከራ በዛሬው የVoice/Sound FX ገደብ ውስጥ ተቆጥሯል።" : " This attempt counts toward today’s Voice/Sound FX allowance.";
      setStatus(sfxStatus, message, "danger");
      toast(message);
    } finally {
      sfxGenerate.disabled = false;
    }
  });
}

