// Supabase-powered account and usage controls for Antenehe AI STUDIO.
// The publishable key is intended for browser use. Never add a service-role key here.
export const STUDIO_SUPABASE_URL = "https://bcwctlmhxjclftpgpelf.supabase.co";
export const STUDIO_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_eLVTiElVdJ2GqpzRtgzJOg_RjV1zTnZ";
export const STUDIO_GENERATE_URL = STUDIO_SUPABASE_URL + "/functions/v1/studio-generate";
export const STUDIO_QUOTA_URL = STUDIO_SUPABASE_URL + "/functions/v1/studio-quota";

let clientPromise;
let authSubscription;
let ownerEntryRequired = false;
let accountState = {
  ready: false,
  connected: false,
  user: null,
  role: "public",
  features: {},
  error: "",
};

const $ = selector => document.querySelector(selector);
const copy = {
  am: {
    signIn: "መግቢያ",
    account: "መለያ",
    owner: "Owner / ባለቤት",
    ownerEntry: "የባለቤት መግቢያ",
    ownerOnly: "ይህ መለያ የOwner ፈቃድ የለውም። Visitor መግቢያን ተጠቀም ወይም የOwner መለያ ግባ።",
    member: "Registered member",
    guest: "Public guest",
    signedOut: "እንግዳ ተጠቃሚ ሆነህ Local Editor እና የፕሮጀክት መሳሪያዎችን ተጠቀም። እያንዳንዱ AI tool የዕለት የGuest ገደብ አለው፤ Account ፍጠርና Sign in በማድረግ ከፍተኛ የአጠቃቀም መብት አግኝ።",
    verify: "የማረጋገጫ ኢሜይል ተልኳል። Inbox ክፈት፣ ኢሜይልህን አረጋግጥ፣ ከዚያ ወደ Studio ተመለስ።",
    signedIn: "በትክክል ገብተሃል።",
    invalid: "ኢሜይል ወይም password ትክክል አይደለም።",
    password: "Password ቢያንስ 8 ቁምፊዎች ይኑሩት።",
    needsLogin: "AI generation ለመጠቀም መጀመሪያ Sign in አድርግ።",
    ownerQuota: "በStudio ውስጥ የAI አጠቃቀም የቀን ገደብ የለም። የውጭ AI አገልግሎቶች ግን የአቅምና የተገኝነት ገደቦች ሊኖሯቸው ይችላሉ።",
    quota: "የዛሬ የAI አጠቃቀም ገደቦች",
    close: "ዝጋ",
    signOut: "ውጣ",
    signInAction: "ግባ",
    signUpAction: "አዲስ መለያ ፍጠር",
    ready: "መለያ አገልግሎት ዝግጁ ነው።",
    serviceError: "የመለያ አገልግሎት አልተገናኘም። Internet እና Supabase setting ፈትሽ።",
    text: "Text",
    image: "Image",
    video: "Video",
    voice: "Voice",
    sfx: "Sound FX",
  },
  en: {
    signIn: "Sign in",
    account: "Account",
    owner: "Owner",
    ownerEntry: "Owner sign in",
    ownerOnly: "This account does not have Owner access. Enter as a Visitor or use an Owner account.",
    member: "Registered member",
    guest: "Public guest",
    signedOut: "As a public guest, local editing and project tools are available. Each AI tool has a daily guest allowance; sign in for higher daily usage limits.",
    verify: "A verification email was sent. Open your inbox, verify your email, then return to the Studio.",
    signedIn: "You are signed in.",
    invalid: "The email or password is incorrect.",
    password: "Password must contain at least 8 characters.",
    needsLogin: "Sign in before using AI generation.",
    ownerQuota: "Owner access: no Studio-level usage cap. External AI services may still apply capacity and availability limits.",
    quota: "Today's AI usage limits",
    close: "Close",
    signOut: "Sign out",
    signInAction: "Sign in",
    signUpAction: "Create account",
    ready: "Account service is ready.",
    serviceError: "Account service could not connect. Check the internet connection and Supabase settings.",
    text: "Text",
    image: "Image",
    video: "Video",
    voice: "Voice",
    sfx: "Sound FX",
  },
};
let language = "am";

function t(key) {
  return copy[language][key] || copy.en[key] || key;
}

async function getClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const module = await import("https://esm.sh/@supabase/supabase-js@2.120.0");
      return module.createClient(STUDIO_SUPABASE_URL, STUDIO_SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: "pkce",
        },
      });
    })();
  }
  return clientPromise;
}

function setNotice(message, kind = "info") {
  const node = $("#accountNotice");
  if (!node) return;
  node.textContent = message;
  node.className = "notice " + (kind === "danger" ? "danger" : kind === "good" ? "cloud-good" : "info");
}

function quotaLine(features, feature, label, limit) {
  const item = features?.[feature];
  if (!item) return label + ": " + limit;
  if (Number(item.daily_limit) === -1) return label + ": Unlimited*";
  return label + ": " + Math.max(0, Number(item.remaining ?? 0)) + " / " + limit + " left";
}

function renderAccount() {
  const button = $("#accountButton");
  const overlay = $("#accountOverlay");
  if (button) {
    button.textContent = accountState.user
      ? (accountState.role === "owner" ? "Owner" : "Account")
      : t("signIn");
    button.title = accountState.user?.email || t("guest");
  }
  if (!overlay) return;

  const signedOut = $("#accountSignedOut");
  const signedIn = $("#accountSignedIn");
  const identity = $("#accountIdentity");
  const quota = $("#accountQuota");
  if (signedOut) signedOut.hidden = Boolean(accountState.user);
  if (signedIn) signedIn.hidden = !accountState.user;
  const signUp = $("#accountSignUp");
  if (signUp) signUp.hidden = ownerEntryRequired;

  if (identity && accountState.user) {
    const role = accountState.role === "owner" ? t("owner") : t("member");
    identity.textContent = accountState.user.email + " · " + role;
  }
  if (quota && accountState.user) {
    quota.textContent = accountState.role === "owner"
      ? t("ownerQuota")
      : [
          t("quota"),
          quotaLine(accountState.features, "text", t("text"), 5),
          quotaLine(accountState.features, "image", t("image"), 2),
          quotaLine(accountState.features, "video", t("video"), 1),
          quotaLine(accountState.features, "voice", t("voice"), 3),
          quotaLine(accountState.features, "sfx", t("sfx"), 3),
        ].join(" · ");
  }

  const status = $("#accountPublicNote");
  if (status) {
    // Keep the account status distinct from the quota panel below it.
    // Owner privileges are explained once, in #accountQuota.
    status.textContent = accountState.user ? t("signedIn") : t("signedOut");
  }
}

async function requestStudioQuota(action, session, feature) {
  const headers = {
    "Content-Type": "application/json",
    "apikey": STUDIO_SUPABASE_PUBLISHABLE_KEY,
  };
  if (session?.access_token) headers.Authorization = "Bearer " + session.access_token;
  const response = await fetch(STUDIO_QUOTA_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(action === "status" ? { action: "status" } : { feature }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    const error = new Error(result.error || ("Quota request failed (" + response.status + ")."));
    error.status = response.status;
    error.quota = result.quota || null;
    throw error;
  }
  return result;
}

async function refreshAccount() {
  const client = await getClient();
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  const session = sessionData.session || null;
  const user = session?.user || null;
  if (!user) {
    accountState = { ready: true, connected: true, user: null, role: "public", features: {}, error: "" };
    renderAccount();
    return accountState;
  }

  const result = await requestStudioQuota("status", session);
  const status = result.status || {};
  accountState = {
    ready: true,
    connected: true,
    user,
    role: status.role === "owner" ? "owner" : "member",
    features: status.features || {},
    error: "",
  };
  renderAccount();
  return accountState;
}

function openAccountDialog(options = {}) {
  ownerEntryRequired = Boolean(options.ownerOnly);
  const title = $("#accountDialogTitle");
  if (title) title.textContent = ownerEntryRequired ? t("ownerEntry") : t("account");
  const signUp = $("#accountSignUp");
  if (signUp) signUp.hidden = ownerEntryRequired;
  const overlay = $("#accountOverlay");
  if (!overlay) return;
  overlay.hidden = false;
  document.body.classList.add("account-open");
  renderAccount();
  $("#accountEmail")?.focus();
}

function closeAccountDialog() {
  ownerEntryRequired = false;
  const title = $("#accountDialogTitle");
  if (title) title.textContent = t("account");
  const signUp = $("#accountSignUp");
  if (signUp) signUp.hidden = false;
  const overlay = $("#accountOverlay");
  if (!overlay) return;
  overlay.hidden = true;
  document.body.classList.remove("account-open");
}

function setBusy(busy) {
  for (const id of ["#accountSignIn", "#accountSignUp", "#accountSignOut"]) {
    const button = $(id);
    if (button) button.disabled = busy;
  }
}

function showAuthError(error) {
  const message = error?.message || String(error || t("serviceError"));
  setNotice(message, "danger");
}

export async function initStudioAuth() {
  const button = $("#accountButton");
  button?.addEventListener("click", openAccountDialog);
  $("#accountClose")?.addEventListener("click", closeAccountDialog);
  $("#accountOverlay")?.addEventListener("click", event => {
    if (event.target?.id === "accountOverlay") closeAccountDialog();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && $("#accountOverlay") && !$("#accountOverlay").hidden) {
      closeAccountDialog();
    }
  });

  $("#accountSignIn")?.addEventListener("click", async () => {
    const email = $("#accountEmail")?.value?.trim().toLowerCase() || "";
    const password = $("#accountPassword")?.value || "";
    if (!email || !password) {
      setNotice("Enter your email and password.", "danger");
      return;
    }
    setBusy(true);
    try {
      const client = await getClient();
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await refreshAccount();
      if (ownerEntryRequired && accountState.role !== "owner") {
        setNotice(t("ownerOnly"), "danger");
        return;
      }
      if (ownerEntryRequired) {
        window.dispatchEvent(new Event("studio-owner-authorized"));
        closeAccountDialog();
      }
      setNotice(t("signedIn"), "good");
      if ($("#accountPassword")) $("#accountPassword").value = "";
    } catch (error) {
      showAuthError(error);
    } finally {
      setBusy(false);
    }
  });

  $("#accountSignUp")?.addEventListener("click", async () => {
    const email = $("#accountEmail")?.value?.trim().toLowerCase() || "";
    const password = $("#accountPassword")?.value || "";
    if (!email || !password) {
      setNotice("Enter your email and create a password.", "danger");
      return;
    }
    if (password.length < 8) {
      setNotice(t("password"), "danger");
      return;
    }
    setBusy(true);
    try {
      const client = await getClient();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (error) throw error;
      if (data.session) {
        await refreshAccount();
        setNotice(t("signedIn"), "good");
      } else {
        setNotice(t("verify"), "good");
      }
      if ($("#accountPassword")) $("#accountPassword").value = "";
    } catch (error) {
      showAuthError(error);
    } finally {
      setBusy(false);
    }
  });

  $("#accountSignOut")?.addEventListener("click", async () => {
    setBusy(true);
    try {
      const client = await getClient();
      const { error } = await client.auth.signOut();
      if (error) throw error;
      await refreshAccount();
      window.dispatchEvent(new Event("studio-auth-signed-out"));
      setNotice(t("signedOut"), "info");
    } catch (error) {
      showAuthError(error);
    } finally {
      setBusy(false);
    }
  });

  try {
    const client = await getClient();
    await refreshAccount();
    authSubscription = client.auth.onAuthStateChange(() => {
      // Defer Supabase calls until its auth callback has released its internal lock.
      queueMicrotask(() => refreshAccount().catch(showAuthError));
    });
    setNotice(t("ready"), "good");
  } catch (error) {
    accountState = { ready: true, connected: false, user: null, role: "public", features: {}, error: error?.message || String(error) };
    setNotice(t("serviceError"), "danger");
    renderAccount();
  }
  return accountState;
}

export function openStudioAccountDialog(options = {}) {
  openAccountDialog(options);
}

export function setStudioAuthLanguage(nextLanguage = "am") {
  language = nextLanguage === "en" ? "en" : "am";
  renderAccount();
}

export async function getStudioAccessToken() {
  const client = await getClient();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session?.access_token || null;
}

export async function reserveStudioUsage(feature) {
  const client = await getClient();
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  try {
    const result = await requestStudioQuota("consume", sessionData.session || null, feature);
    const quota = result.quota || { allowed: false, reason: "quota" };
    if (quota) {
      accountState.features ||= {};
      accountState.features[feature] = {
        daily_limit: quota.daily_limit,
        used: quota.used,
        remaining: quota.remaining,
      };
      renderAccount();
    }
    return quota;
  } catch (error) {
    if (error.status === 429) return error.quota || { allowed: false, reason: "quota" };
    throw error;
  }
}

export async function getStudioAuthState() {
  await refreshAccount();
  return { ...accountState };
}
