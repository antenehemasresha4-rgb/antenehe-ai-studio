const STORAGE_KEY = "antenehe-tiktok-growth-v1";
const MAX_RECORDS = 1000;
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const bindings = new WeakMap();

const TEXT = {
  am: {
    kicker: "CREATOR OPERATIONS",
    title: "TikTok Growth Command Center",
    subtitle: "የ@antenehe_ ይዘት፣ ውጤት፣ ሙከራ እና የሳምንት እቅድ በአንድ ቦታ አስተዳድር።",
    account: "የሚተነተነው መለያ",
    privacy: "Local-first ነው። የTikTok/Metricool ውሂብ በእጅ ወይም CSV/JSON ማስገባት ነው፤ ይህ ሞጁል በራሱ ከTikTok አያነብም፣ አይፖስትም እና አይሰርዝም።",
    noData: "ገና የሳምንት ሪፖርት አልተመዘገበም። የMetricool ወይም TikTok Analytics እሴቶችን ከታች መዝግብ።",
    latest: "የመጨረሻ ሳምንት ሪፖርት",
    compare: "ከቀዳሚው ሳምንት ጋር ንጽጽር",
    views: "Views",
    likes: "Likes",
    comments: "Comments",
    shares: "Shares",
    followers: "Followers",
    netFollowers: "አዲስ Followers",
    profileViews: "Profile views",
    videos: "የተለቀቁ ቪዲዮዎች",
    interactions: "Interactions",
    weekEnd: "የሪፖርቱ መጨረሻ ቀን",
    saveWeek: "የሳምንት ሪፖርት አስቀምጥ",
    weeklyForm: "የሳምንት KPI መዝግብ",
    videoForm: "የቪዲዮ መለኪያዎች ጨምር",
    postDate: "የተለቀቀበት ቀን",
    caption: "Caption / Hook",
    videoUrl: "የTikTok Video URL (አማራጭ)",
    duration: "Duration (seconds)",
    saveVideo: "ቪዲዮ አስቀምጥ",
    recordedVideos: "የተመዘገቡ ቪዲዮዎች",
    date: "ቀን",
    engagement: "Interaction rate",
    plan: "የይዘት እቅድ",
    addPlan: "ወደ እቅድ ጨምር",
    planDate: "የልቀት ቀን",
    pillar: "የይዘት ዓይነት",
    hook: "Hook / የመጀመሪያ አረፍተ ነገር",
    format: "Format",
    cta: "የተመልካች ጥሪ (CTA)",
    status: "ሁኔታ",
    ideas: "የሙከራ ሀሳቦች",
    idea1: "ህልውና / የሕይወት ትርጉም",
    idea2: "ሞት / ጥልቅ ጥያቄ",
    idea3: "ፍልስፍናዊ ቀልድ",
    useIdea: "ወደ Hook አስገባ",
    data: "ውሂብ አስገባ / አውጣ",
    exportJson: "ሙሉ Backup (JSON)",
    exportCsv: "Videos CSV አውጣ",
    importJson: "JSON Backup አስገባ",
    importCsv: "Videos CSV አስገባ",
    noVideos: "ገና ቪዲዮ አልተመዘገበም።",
    noPlans: "የይዘት እቅድ አልተመዘገበም።",
    copy: "ይህ አካውንት ብቻ ነው፤ ሌላ መለያ አይደለም።",
    planned: "ታቅዷል",
    ready: "ዝግጁ",
    posted: "ተለቋል",
    review: "ለግምገማ",
    approved: "በባለቤቱ የተፈቀደ",
    approvalGate: "ከTikTok ላይ ከመልቀቅ በፊት የመለያው ባለቤት ግልጽ ማጽደቅ ያስፈልጋል።",
    delete: "አስወግድ",
    saved: "ተቀምጧል",
    imported: "ተመጥኖ ገብቷል",
    error: "ማስቀመጥ/ማስገባት አልተሳካም",
    invalidFile: "ፋይሉ የማይሰራ ነው ወይም ከ2MB በላይ ነው።",
    csvHelp: "CSV: date/published date, caption/description, views/video views; URL, duration, likes, comments, shares እና followersGained አማራጭ ናቸው።",
    disclaimer: "የEngagement rate ስሌት: (Likes + Comments + Shares) ÷ Views. ይህ የTikTok ይፋዊ የReach rate አይደለም።",
    noCompare: "ንጽጽር ለማድረግ ቢያንስ 2 የተለያዩ ሳምንታት ሪፖርት ያስፈልጋሉ።",
    noPeriod: "ውሂብ የለም",
    viewsChange: "Views ለውጥ",
    followerChange: "Followers ለውጥ",
    zeroViews: "Views = 0 ስለሆነ መጠኑ አይሰላም።",
    pillarExistence: "ህልውና",
    pillarDeath: "ሞት",
    pillarHumor: "ፍልስፍናዊ ቀልድ",
    pillarStory: "የሕይወት ታሪክ",
    pillarQuestion: "የተመልካች ጥያቄ",
    formatTalking: "Talking head",
    formatCinematic: "Cinematic",
    formatText: "Text-led",
    formatStory: "Storytelling",
    formatReply: "Comment reply",
    confirmDelete: "ይህን መዝገብ ማስወገድ ትፈልጋለህ?",
    noPublish: "እቅዱ ብቻ ነው፤ በTikTok ላይ ምንም አልተለቀቀም።"
  },
  en: {
    kicker: "CREATOR OPERATIONS",
    title: "TikTok Growth Command Center",
    subtitle: "Track content, performance, experiments and weekly plans for @antenehe_.",
    account: "Tracked account",
    privacy: "Local-first. Analytics must be entered or imported from CSV/JSON. This module does not connect to TikTok, publish, schedule or delete posts.",
    noData: "No weekly report yet. Add values from TikTok Analytics or Metricool below.",
    latest: "Latest weekly report",
    compare: "Compare with previous week",
    views: "Views",
    likes: "Likes",
    comments: "Comments",
    shares: "Shares",
    followers: "Followers",
    netFollowers: "New followers",
    profileViews: "Profile views",
    videos: "Videos published",
    interactions: "Interactions",
    weekEnd: "Report end date",
    saveWeek: "Save weekly report",
    weeklyForm: "Record weekly KPIs",
    videoForm: "Add video metrics",
    postDate: "Post date",
    caption: "Caption / Hook",
    videoUrl: "TikTok video URL (optional)",
    duration: "Duration (seconds)",
    saveVideo: "Save video",
    recordedVideos: "Recorded videos",
    date: "Date",
    engagement: "Interaction rate",
    plan: "Content plan",
    addPlan: "Add to plan",
    planDate: "Planned publish date",
    pillar: "Content pillar",
    hook: "Hook / opening line",
    format: "Format",
    cta: "Call to action (CTA)",
    status: "Status",
    ideas: "Experiment ideas",
    idea1: "Existence / meaning of life",
    idea2: "Death / reflective question",
    idea3: "Philosophical humor",
    useIdea: "Use as hook",
    data: "Import / export data",
    exportJson: "Full backup (JSON)",
    exportCsv: "Export videos CSV",
    importJson: "Import JSON backup",
    importCsv: "Import videos CSV",
    noVideos: "No video records yet.",
    noPlans: "No content plans yet.",
    copy: "This is the only account in scope.",
    planned: "Planned",
    ready: "Ready",
    posted: "Posted",
    review: "Needs approval",
    approved: "Owner approved",
    approvalGate: "Explicit account-owner approval is required before anything is published to TikTok.",
    delete: "Remove",
    saved: "Saved",
    imported: "Imported",
    error: "Could not save/import data",
    invalidFile: "Invalid file or file exceeds 2MB.",
    csvHelp: "CSV supports date/published date, caption/description and views/video views; URL, duration, likes, comments, shares and followersGained are optional.",
    disclaimer: "Interaction rate = (Likes + Comments + Shares) ÷ Views. This is not TikTok's official reach rate.",
    noCompare: "Add at least two different weekly reports to compare periods.",
    noPeriod: "No data",
    viewsChange: "Views change",
    followerChange: "Followers change",
    zeroViews: "Cannot calculate a rate when views are zero.",
    pillarExistence: "Existence",
    pillarDeath: "Death",
    pillarHumor: "Philosophical humor",
    pillarStory: "Life story",
    pillarQuestion: "Audience question",
    formatTalking: "Talking head",
    formatCinematic: "Cinematic",
    formatText: "Text-led",
    formatStory: "Storytelling",
    formatReply: "Comment reply",
    confirmDelete: "Remove this record?",
    noPublish: "This is a plan only. Nothing has been published to TikTok."
  }
};

export function createGrowthState() {
  return { version: 1, handle: "@antenehe_", weeklyReports: [], videos: [], plans: [] };
}

function safeString(value, max = 3000) {
  return String(value ?? "").trim().slice(0, max);
}

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), Number.MAX_SAFE_INTEGER) : 0;
}

function safeId() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {}
  return "rec_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
}

function validDate(value) {
  const s = safeString(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const parsed = new Date(s + "T00:00:00.000Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === s ? s : "";
}

function cleanWeekly(item) {
  return {
    id: safeString(item?.id, 100) || safeId(),
    weekEnd: validDate(item?.weekEnd),
    followers: safeNumber(item?.followers),
    netFollowers: Number.isFinite(Number(item?.netFollowers)) ? Math.max(-1000000, Math.min(1000000, Math.round(Number(item.netFollowers)))) : 0,
    videos: safeNumber(item?.videos),
    views: safeNumber(item?.views),
    likes: safeNumber(item?.likes),
    comments: safeNumber(item?.comments),
    shares: safeNumber(item?.shares),
    profileViews: safeNumber(item?.profileViews),
    updatedAt: safeString(item?.updatedAt, 40) || new Date().toISOString()
  };
}

function cleanVideo(item) {
  return {
    id: safeString(item?.id, 100) || safeId(),
    date: validDate(item?.date),
    url: safeString(item?.url, 500),
    caption: safeString(item?.caption, 1200),
    duration: safeNumber(item?.duration),
    views: safeNumber(item?.views),
    likes: safeNumber(item?.likes),
    comments: safeNumber(item?.comments),
    shares: safeNumber(item?.shares),
    followersGained: Number.isFinite(Number(item?.followersGained)) ? Math.max(-1000000, Math.min(1000000, Math.round(Number(item.followersGained)))) : 0,
    updatedAt: safeString(item?.updatedAt, 40) || new Date().toISOString()
  };
}

function cleanPlan(item) {
  const allowedPillars = ["existence", "death", "humor", "story", "question"];
  const allowedFormats = ["talking", "cinematic", "text", "story", "reply"];
  const allowedStatuses = ["planned", "ready", "review", "approved", "posted"];
  return {
    id: safeString(item?.id, 100) || safeId(),
    date: validDate(item?.date),
    pillar: allowedPillars.includes(item?.pillar) ? item.pillar : "existence",
    format: allowedFormats.includes(item?.format) ? item.format : "talking",
    hook: safeString(item?.hook, 1600),
    cta: safeString(item?.cta, 500),
    status: allowedStatuses.includes(item?.status) ? item.status : "planned",
    updatedAt: safeString(item?.updatedAt, 40) || new Date().toISOString()
  };
}

export function sanitizeGrowthState(value) {
  const input = value && typeof value === "object" ? value : {};
  return {
    version: 1,
    handle: "@antenehe_",
    weeklyReports: (Array.isArray(input.weeklyReports) ? input.weeklyReports : []).slice(0, MAX_RECORDS).map(cleanWeekly).filter(x => x.weekEnd),
    videos: (Array.isArray(input.videos) ? input.videos : []).slice(0, MAX_RECORDS).map(cleanVideo).filter(x => x.date && x.caption),
    plans: (Array.isArray(input.plans) ? input.plans : []).slice(0, MAX_RECORDS).map(cleanPlan).filter(x => x.date && x.hook)
  };
}

export function calculateInteractionRate(video) {
  const views = safeNumber(video?.views);
  if (!views) return null;
  return ((safeNumber(video?.likes) + safeNumber(video?.comments) + safeNumber(video?.shares)) / views) * 100;
}

export function compareWeeklyReports(current, previous) {
  if (!current || !previous) return null;
  const metrics = ["views", "likes", "comments", "shares", "profileViews", "netFollowers", "videos"];
  const output = {};
  for (const key of metrics) {
    const a = key === "netFollowers" ? Number(current[key]) || 0 : safeNumber(current[key]);
    const b = key === "netFollowers" ? Number(previous[key]) || 0 : safeNumber(previous[key]);
    output[key] = { current: a, previous: b, delta: a - b, percent: b ? ((a - b) / b) * 100 : null };
  }
  const interactionsNow = safeNumber(current.likes) + safeNumber(current.comments) + safeNumber(current.shares);
  const interactionsBefore = safeNumber(previous.likes) + safeNumber(previous.comments) + safeNumber(previous.shares);
  output.interactions = {
    current: interactionsNow,
    previous: interactionsBefore,
    delta: interactionsNow - interactionsBefore,
    percent: interactionsBefore ? ((interactionsNow - interactionsBefore) / interactionsBefore) * 100 : null
  };
  return output;
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const source = String(text ?? "").replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (quoted) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(part => part.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(part => part.trim() !== "")) rows.push(row);
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  return rows;
}

export function parseVideoCsv(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const header = rows[0].map(v => v.trim().toLowerCase().replace(/[^a-z0-9]/g, ""));
  const aliases = {
    date: ["date", "postdate", "publishedat", "published", "publisheddate", "publishingdate", "publishedtime", "datepublished", "datetime"],
    caption: ["caption", "hook", "title", "text", "description", "videodescription", "posttext"],
    url: ["url", "videourl", "link", "permalink", "posturl"],
    duration: ["duration", "durationseconds", "seconds", "videoduration", "videolengthseconds"],
    views: ["views", "videoviews", "viewcount", "totalviews"],
    likes: ["likes"],
    comments: ["comments"],
    shares: ["shares"],
    followersGained: ["followersgained", "newfollowers"]
  };
  const index = {};
  for (const [key, options] of Object.entries(aliases)) index[key] = header.findIndex(h => options.includes(h));
  if (index.date < 0 || index.caption < 0 || index.views < 0) {
    throw new Error("CSV requires date, caption and views columns.");
  }
  return rows.slice(1).map(row => {
    const get = key => index[key] < 0 ? "" : row[index[key]] ?? "";
    return cleanVideo({
      date: get("date"),
      caption: get("caption"),
      url: get("url"),
      duration: get("duration"),
      views: get("views"),
      likes: get("likes"),
      comments: get("comments"),
      shares: get("shares"),
      followersGained: get("followersGained")
    });
  }).filter(v => v.date && v.caption);
}

function csvCell(value) {
  const s = String(value ?? "");
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function buildVideosCsv(videos) {
  const columns = ["date", "caption", "url", "duration", "views", "likes", "comments", "shares", "followersGained"];
  return [columns.join(","), ...(Array.isArray(videos) ? videos : []).map(video => columns.map(key => csvCell(video[key])).join(","))].join("\r\n");
}

function readState() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    return raw ? sanitizeGrowthState(JSON.parse(raw)) : createGrowthState();
  } catch {
    return createGrowthState();
  }
}

function writeState(state) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(sanitizeGrowthState(state)));
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);
}

function localDate() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function metricInput(label, name, value = 0, min = 0) {
  return '<label class="field"><span>' + label + '</span><input type="number" name="' + name + '" min="' + min + '" step="1" value="' + escapeHtml(value) + '" inputmode="numeric"></label>';
}

function textInput(label, name, value = "", type = "text", required = false) {
  return '<label class="field"><span>' + label + '</span><input type="' + type + '" name="' + name + '" value="' + escapeHtml(value) + '"' + (required ? " required" : "") + '></label>';
}

function metricCard(label, value, note = "") {
  return '<div class="growth-stat"><span>' + label + '</span><strong>' + Number(value || 0).toLocaleString() + '</strong><small>' + note + '</small></div>';
}

function formatDelta(row) {
  if (!row) return "—";
  const sign = row.delta > 0 ? "+" : "";
  const pct = row.percent === null ? "—" : (row.percent > 0 ? "+" : "") + row.percent.toFixed(1) + "%";
  return sign + row.delta.toLocaleString() + " (" + pct + ")";
}

function reportDashboard(state, t) {
  const reports = state.weeklyReports.slice().sort((a, b) => b.weekEnd.localeCompare(a.weekEnd));
  const latest = reports[0];
  const previous = reports[1];
  const compare = compareWeeklyReports(latest, previous);
  const kpis = latest ? [
    metricCard(t.views, latest.views, latest.weekEnd),
    metricCard(t.likes, latest.likes),
    metricCard(t.comments, latest.comments),
    metricCard(t.shares, latest.shares),
    metricCard(t.followers, latest.followers),
    metricCard(t.netFollowers, latest.netFollowers),
    metricCard(t.profileViews, latest.profileViews),
    metricCard(t.videos, latest.videos)
  ].join("") : '<div class="growth-empty">' + t.noData + '</div>';
  const rows = compare ? [
    ["Views", compare.views], ["Interactions", compare.interactions], ["Profile views", compare.profileViews],
    [t.netFollowers, compare.netFollowers], [t.videos, compare.videos]
  ].map(([label, value]) => '<div class="growth-compare-row"><span>' + label + '</span><strong>' + formatDelta(value) + '</strong></div>').join("")
    : '<div class="growth-empty">' + t.noCompare + '</div>';
  return '<div class="growth-section"><div class="growth-section-head"><h2>' + t.latest + '</h2>' +
    (latest ? '<span class="growth-chip">' + escapeHtml(latest.weekEnd) + '</span>' : "") + '</div>' +
    '<div class="growth-kpis">' + kpis + '</div></div>' +
    '<div class="growth-section"><div class="growth-section-head"><h2>' + t.compare + '</h2>' +
    (previous ? '<span class="growth-chip">' + escapeHtml(previous.weekEnd) + ' ← ' + escapeHtml(latest.weekEnd) + '</span>' : "") + '</div>' +
    '<div class="growth-compare">' + rows + '</div></div>';
}

function renderWeeklyForm(t) {
  return '<section class="growth-card"><h2>' + t.weeklyForm + '</h2>' +
    '<form data-growth-form="weekly">' +
    textInput(t.weekEnd, "weekEnd", localDate(), "date", true) +
    '<div class="growth-field-grid">' +
    metricInput(t.followers, "followers") + metricInput(t.netFollowers, "netFollowers", 0, -1000000) +
    metricInput(t.videos, "videos") + metricInput(t.views, "views") +
    metricInput(t.likes, "likes") + metricInput(t.comments, "comments") +
    metricInput(t.shares, "shares") + metricInput(t.profileViews, "profileViews") +
    '</div><button class="button" type="submit">' + t.saveWeek + '</button></form></section>';
}

function renderVideoForm(t) {
  return '<section class="growth-card"><h2>' + t.videoForm + '</h2>' +
    '<form data-growth-form="video">' +
    textInput(t.postDate, "date", localDate(), "date", true) +
    '<label class="field"><span>' + t.caption + '</span><textarea name="caption" rows="3" maxlength="1200" required></textarea></label>' +
    textInput(t.videoUrl, "url") +
    '<div class="growth-field-grid">' + metricInput(t.duration, "duration") +
    metricInput(t.views, "views") + metricInput(t.likes, "likes") +
    metricInput(t.comments, "comments") + metricInput(t.shares, "shares") +
    metricInput(t.netFollowers, "followersGained", 0, -1000000) + '</div>' +
    '<button class="button" type="submit">' + t.saveVideo + '</button></form></section>';
}

function videoTable(state, t) {
  const videos = state.videos.slice().sort((a, b) => b.date.localeCompare(a.date));
  if (!videos.length) return '<div class="growth-empty">' + t.noVideos + '</div>';
  const rows = videos.slice(0, 100).map(video => {
    const rate = calculateInteractionRate(video);
    const link = /^https:\/\/(www\.)?tiktok\.com\//i.test(video.url)
      ? '<a href="' + escapeHtml(video.url) + '" target="_blank" rel="noopener noreferrer">Open</a>' : "—";
    return '<tr><td>' + escapeHtml(video.date) + '</td><td class="growth-caption">' + escapeHtml(video.caption) + '</td>' +
      '<td>' + video.views.toLocaleString() + '</td><td>' + (video.likes + video.comments + video.shares).toLocaleString() + '</td>' +
      '<td>' + (rate === null ? "—" : rate.toFixed(1) + "%") + '</td><td>' + link + '</td>' +
      '<td><button class="button button-small button-ghost" type="button" data-growth-delete="video" data-id="' + escapeHtml(video.id) + '">' + t.delete + '</button></td></tr>';
  }).join("");
  return '<div class="growth-table-wrap"><table><thead><tr><th>' + t.date + '</th><th>' + t.caption + '</th><th>' + t.views + '</th><th>' + t.interactions + '</th><th>' + t.engagement + '</th><th>Link</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
}

function labelForPillar(pillar, t) {
  return ({ existence: t.pillarExistence, death: t.pillarDeath, humor: t.pillarHumor, story: t.pillarStory, question: t.pillarQuestion })[pillar] || pillar;
}

function renderPlanForm(t) {
  const pillars = [["existence", t.pillarExistence], ["death", t.pillarDeath], ["humor", t.pillarHumor], ["story", t.pillarStory], ["question", t.pillarQuestion]];
  const formats = [["talking", t.formatTalking], ["cinematic", t.formatCinematic], ["text", t.formatText], ["story", t.formatStory], ["reply", t.formatReply]];
  return '<section class="growth-card"><h2>' + t.plan + '</h2><form data-growth-form="plan">' +
    textInput(t.planDate, "date", localDate(), "date", true) +
    '<div class="growth-field-grid"><label class="field"><span>' + t.pillar + '</span><select name="pillar">' + pillars.map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join("") + '</select></label>' +
    '<label class="field"><span>' + t.format + '</span><select name="format">' + formats.map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join("") + '</select></label></div>' +
    '<label class="field"><span>' + t.hook + '</span><textarea name="hook" rows="3" maxlength="1600" required></textarea></label>' +
    '<label class="field"><span>' + t.cta + '</span><input name="cta" maxlength="500" placeholder="' + escapeHtml(t.cta) + '"></label>' +
    '<button class="button" type="submit">' + t.addPlan + '</button></form></section>';
}

function plansList(state, t) {
  if (!state.plans.length) return '<div class="growth-empty">' + t.noPlans + '</div>';
  return '<div class="growth-plans">' + state.plans.slice().sort((a, b) => a.date.localeCompare(b.date)).map(plan =>
    '<article class="growth-plan"><div class="growth-plan-main"><div class="growth-plan-meta"><b>' + escapeHtml(plan.date) + '</b><span>' + labelForPillar(plan.pillar, t) + ' · ' + escapeHtml(plan.format) + '</span></div>' +
    '<p>' + escapeHtml(plan.hook) + '</p><small>' + escapeHtml(plan.cta) + '</small></div>' +
    '<div class="growth-plan-actions"><select aria-label="' + t.status + '" data-growth-status="' + escapeHtml(plan.id) + '">' +
    [["planned", t.planned], ["ready", t.ready], ["review", t.review], ["approved", t.approved], ["posted", t.posted]].map(([v, l]) => '<option value="' + v + '"' + (plan.status === v ? " selected" : "") + '>' + l + '</option>').join("") +
    '</select><button class="button button-small button-ghost" type="button" data-growth-delete="plan" data-id="' + escapeHtml(plan.id) + '">' + t.delete + '</button></div></article>'
  ).join("") + '</div>';
}

function experiments(t) {
  const examples = [
    { key: "existence", title: t.idea1, hook: "አንተ በእውነት እየኖርክ ነው? ወይስ ቀናትህን ብቻ እየቆጠርክ ነው?" },
    { key: "death", title: t.idea2, hook: "ሰው ሞትን ይፈራል፤ ወይስ ያልኖረውን ሕይወት?" },
    { key: "humor", title: t.idea3, hook: "ሕይወት አጭር ናት እንላለን፤ ነገር ግን ለስልክ 3 ሰዓት እንሰጣለን!" }
  ];
  return '<div class="growth-experiments">' + examples.map(item =>
    '<article><b>' + item.title + '</b><p>' + item.hook + '</p><button type="button" class="button button-small button-ghost" data-growth-template="' + item.key + '">' + t.useIdea + '</button></article>'
  ).join("") + '</div>';
}

function renderDataTools(t) {
  return '<section class="growth-card"><h2>' + t.data + '</h2><div class="growth-actions">' +
    '<button class="button button-ghost" type="button" data-growth-export="json">' + t.exportJson + '</button>' +
    '<button class="button button-ghost" type="button" data-growth-export="csv">' + t.exportCsv + '</button>' +
    '<button class="button button-ghost" type="button" data-growth-import="json">' + t.importJson + '</button>' +
    '<button class="button button-ghost" type="button" data-growth-import="csv">' + t.importCsv + '</button></div>' +
    '<input type="file" accept="application/json,.json" data-growth-file="json" hidden>' +
    '<input type="file" accept=".csv,text/csv" data-growth-file="csv" hidden>' +
    '<p class="growth-help">' + t.csvHelp + '</p></section>';
}

export function renderTikTokGrowth(language = "am") {
  const t = TEXT[language] || TEXT.am;
  const state = readState();
  return '<div class="page-head"><div><div class="eyebrow">' + t.kicker + '</div><h1>' + t.title + '</h1><p>' + t.subtitle + '</p></div>' +
    '<div class="head-actions"><span class="growth-chip">' + t.account + ': <b>@antenehe_</b></span></div></div>' +
    '<div class="growth-notice"><strong>' + t.account + ' — @antenehe_</strong><p>' + t.privacy + '</p><p>' + t.approvalGate + '</p></div>' +
    reportDashboard(state, t) +
    '<div class="growth-work-grid">' + renderWeeklyForm(t) + renderVideoForm(t) + '</div>' +
    '<section class="growth-section"><div class="growth-section-head"><h2>' + t.recordedVideos + '</h2><span class="growth-chip">' + state.videos.length + '</span></div>' +
    videoTable(state, t) + '<p class="growth-help">' + t.disclaimer + '</p></section>' +
    '<div class="growth-work-grid">' + renderPlanForm(t) +
    '<section class="growth-card"><h2>' + t.ideas + '</h2>' + experiments(t) + '<p class="growth-help">' + t.noPublish + '</p></section></div>' +
    '<section class="growth-section"><div class="growth-section-head"><h2>' + t.plan + '</h2><span class="growth-chip">' + state.plans.length + '</span></div>' +
    plansList(state, t) + '</section>' + renderDataTools(t);
}

function downloadFile(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function notify(toast, message) {
  if (typeof toast === "function") toast(message);
}

export function bindTikTokGrowth(root, { language = "am", toast } = {}) {
  bindings.get(root)?.abort();
  const controller = new AbortController();
  bindings.set(root, controller);
  const t = TEXT[language] || TEXT.am;
  const signal = controller.signal;

  root.addEventListener("submit", event => {
    const form = event.target.closest("form[data-growth-form]");
    if (!form) return;
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const state = readState();
    const kind = form.dataset.growthForm;
    if (kind === "weekly") {
      const report = cleanWeekly(data);
      if (!report.weekEnd) { notify(toast, t.error); return; }
      const index = state.weeklyReports.findIndex(item => item.weekEnd === report.weekEnd);
      if (index >= 0) state.weeklyReports[index] = report;
      else state.weeklyReports.push(report);
      state.weeklyReports.sort((a, b) => b.weekEnd.localeCompare(a.weekEnd));
    } else if (kind === "video") {
      const video = cleanVideo(data);
      if (!video.date || !video.caption) { notify(toast, t.error); return; }
      state.videos.unshift(video);
    } else if (kind === "plan") {
      const plan = cleanPlan(data);
      if (!plan.date || !plan.hook) { notify(toast, t.error); return; }
      state.plans.unshift(plan);
    }
    if (!writeState(state)) { notify(toast, t.error); return; }
    root.innerHTML = renderTikTokGrowth(language);
    bindTikTokGrowth(root, { language, toast });
    notify(toast, t.saved);
  }, { signal });

  root.addEventListener("click", async event => {
    const target = event.target.closest("[data-growth-export],[data-growth-import],[data-growth-delete],[data-growth-template]");
    if (!target) return;
    const state = readState();
    if (target.dataset.growthExport) {
      if (target.dataset.growthExport === "json") {
        downloadFile(JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2), "application/json;charset=utf-8", "antenehe-tiktok-growth-backup.json");
      } else {
        downloadFile(buildVideosCsv(state.videos), "text/csv;charset=utf-8", "antenehe-tiktok-videos.csv");
      }
    } else if (target.dataset.growthImport) {
      root.querySelector('[data-growth-file="' + target.dataset.growthImport + '"]')?.click();
    } else if (target.dataset.growthDelete) {
      if (typeof globalThis.confirm === "function" && !globalThis.confirm(t.confirmDelete)) return;
      const key = target.dataset.growthDelete === "video" ? "videos" : "plans";
      const filtered = state[key].filter(item => item.id !== target.dataset.id);
      state[key] = filtered;
      if (!writeState(state)) { notify(toast, t.error); return; }
      root.innerHTML = renderTikTokGrowth(language);
      bindTikTokGrowth(root, { language, toast });
    } else if (target.dataset.growthTemplate) {
      const examples = {
        existence: "አንተ በእውነት እየኖርክ ነው? ወይስ ቀናትህን ብቻ እየቆጠርክ ነው?",
        death: "ሰው ሞትን ይፈራል፤ ወይስ ያልኖረውን ሕይወት?",
        humor: "ሕይወት አጭር ናት እንላለን፤ ነገር ግን ለስልክ 3 ሰዓት እንሰጣለን!"
      };
      const hook = root.querySelector('[data-growth-form="plan"] textarea[name="hook"]');
      if (hook) {
        hook.value = examples[target.dataset.growthTemplate] || "";
        hook.focus();
      }
    }
  }, { signal });

  root.addEventListener("change", async event => {
    const status = event.target.closest("[data-growth-status]");
    if (status) {
      const state = readState();
      const plan = state.plans.find(item => item.id === status.dataset.growthStatus);
      if (plan) { plan.status = status.value; if (!writeState(state)) notify(toast, t.error); }
      return;
    }
    const input = event.target.closest("[data-growth-file]");
    if (!input?.files?.[0]) return;
    const file = input.files[0];
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error(t.invalidFile);
      const text = await file.text();
      const state = readState();
      if (input.dataset.growthFile === "json") {
        const parsed = JSON.parse(text);
        const imported = sanitizeGrowthState(parsed);
        if (!parsed || !Array.isArray(parsed.videos) || !Array.isArray(parsed.weeklyReports) || !Array.isArray(parsed.plans)) throw new Error(t.invalidFile);
        const merged = {
          version: 1, handle: "@antenehe_",
          weeklyReports: [...state.weeklyReports, ...imported.weeklyReports].filter((item, i, all) => all.findIndex(x => x.weekEnd === item.weekEnd) === i),
          videos: [...imported.videos, ...state.videos].filter((item, i, all) => all.findIndex(x => (x.url && x.url === item.url) || (x.date === item.date && x.caption === item.caption)) === i).slice(0, MAX_RECORDS),
          plans: [...imported.plans, ...state.plans].filter((item, i, all) => all.findIndex(x => x.id === item.id) === i).slice(0, MAX_RECORDS)
        };
        if (!writeState(merged)) throw new Error(t.error);
      } else {
        const imported = parseVideoCsv(text);
        state.videos = [...imported, ...state.videos].filter((item, i, all) => all.findIndex(x => (x.url && x.url === item.url) || (x.date === item.date && x.caption === item.caption)) === i).slice(0, MAX_RECORDS);
        if (!writeState(state)) throw new Error(t.error);
      }
      root.innerHTML = renderTikTokGrowth(language);
      bindTikTokGrowth(root, { language, toast });
      notify(toast, t.imported);
    } catch (error) {
      notify(toast, (error?.message || t.invalidFile).slice(0, 180));
    } finally {
      input.value = "";
    }
  }, { signal });
}
