// ── Session dédiée « Mon YouTube » ────────────────────────────────────────────
// Partition à part (persist:youtube) : cookies de connexion Google conservés d'un
// lancement à l'autre, bloqueur de pubs, aucune interaction avec les sessions des
// lecteurs de films et séries.
const { session, shell } = require("electron");
const path = require("path");

const PARTITION = "persist:youtube";
const PRELOAD = path.join(__dirname, "..", "..", "youtube-preload.js");

// Requêtes de pubs et de suivi publicitaire bloquées au niveau réseau.
// (Les pubs insérées directement dans les données de YouTube sont retirées par
// youtube-preload.js ; on ne bloque volontairement ni « qoe » ni « watchtime »,
// nécessaires à l'historique et à la reprise de lecture.)
const AD_URLS = [
  "*://googleads.g.doubleclick.net/*",
  "*://*.doubleclick.net/*",
  "*://pagead2.googlesyndication.com/*",
  "*://*.googlesyndication.com/*",
  "*://*.googleadservices.com/*",
  "*://www.googletagservices.com/*",
  "*://*.2mdn.net/*",
  "*://*.youtube.com/pagead/*",
  "*://*.youtube.com/api/stats/ads*",
  "*://*.youtube.com/ptracking*",
  "*://*.youtube.com/pcs/activeview*",
  "*://*.youtube.com/get_midroll_info*",
  "*://*.youtube.com/youtubei/v1/player/ad_break*",
  "*://*.youtube.com/generate_204_adstats*",
];

const FIREFOX_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0";

let configured = false;
let blockedCount = 0;

function getSession() {
  return session.fromPartition(PARTITION);
}

function setConsentCookies(ses) {
  const base = {
    name: "SOCS",
    value: "CAI",
    path: "/",
    secure: true,
    httpOnly: false,
    sameSite: "no_restriction",
    expirationDate: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365 * 2,
  };
  for (const domain of [".youtube.com"]) {
    ses.cookies
      .set({ ...base, url: "https://www.youtube.com", domain })
      .catch(() => {});
  }
}

/** Idempotent : configure la session avant que le premier webview ne s'y attache. */
function ensureSetup() {
  if (configured) return;
  configured = true;
  const ses = getSession();

  // 1) Pubs et suivi publicitaire
  ses.webRequest.onBeforeRequest({ urls: AD_URLS }, (_, cb) => {
    blockedCount++;
    cb({ cancel: true });
  });

  // 2) Page de connexion Google : se présenter comme un navigateur classique
  //    (Google refuse la connexion dans les applications intégrées reconnaissables).
  ses.webRequest.onBeforeSendHeaders(
    { urls: ["*://accounts.google.com/*", "*://*.google.com/signin/*"] },
    (details, cb) => {
      const headers = { ...details.requestHeaders };
      headers["User-Agent"] = FIREFOX_UA;
      for (const k of Object.keys(headers)) {
        if (/^sec-ch-ua/i.test(k)) delete headers[k];
      }
      cb({ requestHeaders: headers });
    },
  );

  // 3) Permissions : uniquement ce dont un lecteur vidéo a besoin
  const allowed = new Set(["fullscreen", "clipboard-sanitized-write"]);
  ses.setPermissionRequestHandler((_wc, permission, cb) =>
    cb(allowed.has(permission)),
  );
  ses.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));

  // 4) Aucun téléchargement déclenché par la page
  ses.on("will-download", (e) => e.preventDefault());

  setConsentCookies(ses);
}

/** À appeler depuis `will-attach-webview` : prépare la session et durcit le webview. */
function onWillAttach(webPreferences, params) {
  if (!params || params.partition !== PARTITION) return false;
  ensureSetup();
  webPreferences.preload = PRELOAD;
  webPreferences.nodeIntegration = false;
  webPreferences.contextIsolation = true;
  webPreferences.sandbox = true;
  webPreferences.webSecurity = true;
  webPreferences.spellcheck = false;
  // La lecture ne doit pas être gelée quand la page est masquée (écoute en arrière-plan).
  webPreferences.backgroundThrottling = false;
  return true;
}

/** À appeler depuis `did-attach-webview` : liens externes ouverts dans le navigateur. */
function onDidAttach(wc) {
  try {
    if (wc.session !== getSession()) return false;
  } catch {
    return false;
  }
  wc.setWindowOpenHandler(({ url }) => {
    try {
      const u = new URL(url);
      const host = u.hostname;
      if (/(^|\.)(youtube\.com|youtu\.be|google\.com)$/.test(host)) {
        // Même site : on reste dans l'app
        setImmediate(() => !wc.isDestroyed() && wc.loadURL(url));
      } else if (u.protocol === "https:" || u.protocol === "http:") {
        shell.openExternal(url);
      }
    } catch {}
    return { action: "deny" };
  });
  return true;
}

module.exports = {
  PARTITION,
  AD_URLS,
  ensureSetup,
  onWillAttach,
  onDidAttach,
  getBlockedCount: () => blockedCount,
};
