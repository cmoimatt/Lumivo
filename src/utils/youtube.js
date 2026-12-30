// ── YouTube : réglages, recherche (API YouTube Data v3) et état du lecteur ───
// Entièrement séparé du lecteur de films/séries : aucun code partagé avec lui.
import { useSyncExternalStore } from "react";
import { storage, secureStorage } from "./storage";
import { getInvidiousBase } from "../components/TrailerModal";

// ── Réglages ─────────────────────────────────────────────────────────────────
export const YT_DEFAULTS = {
  region: "FR",
  language: "fr",
  safeSearch: "moderate", // none | moderate | strict
  perPage: 24,
  autoplay: true,
  autoNext: false,
  speed: 1,
  loop: false,
  // « Mon YouTube » : le site YouTube lui-même, connecté à ton compte
  web: {
    adblock: true, // pubs retirées + passage automatique
    hidePromos: true, // bandeaux Premium et popups
    hideShorts: false,
    hideComments: false,
    hideSidebar: false, // suggestions à droite de la vidéo
    bgPlay: false, // continuer la lecture quand on quitte la page
  },
  captions: {
    enabled: false,
    lang: "fr",
    size: 22, // px
    color: "#ffffff",
    bg: 60, // opacité du fond, en %
    font: "sans", // sans | serif | mono
  },
};

const FONTS = {
  sans: "'DM Sans', Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Cascadia Mono', Consolas, monospace",
};

export function getYtSettings() {
  const saved = storage.get("ytSettings") || {};
  return {
    ...YT_DEFAULTS,
    ...saved,
    web: { ...YT_DEFAULTS.web, ...(saved.web || {}) },
    captions: { ...YT_DEFAULTS.captions, ...(saved.captions || {}) },
  };
}

export function saveYtSettings(patch) {
  const cur = getYtSettings();
  const next = {
    ...cur,
    ...patch,
    web: { ...cur.web, ...(patch.web || {}) },
    captions: { ...cur.captions, ...(patch.captions || {}) },
  };
  storage.set("ytSettings", next);
  window.dispatchEvent(new CustomEvent("aurales:youtube-settings-changed"));
  return next;
}

// ── Clé API (chiffrée par le système via le stockage sécurisé) ───────────────
let _keyCache = null;
export async function getYtApiKey() {
  if (_keyCache !== null) return _keyCache;
  _keyCache = (await secureStorage.get("youtubeApiKey")) || "";
  return _keyCache;
}
export async function setYtApiKey(key) {
  _keyCache = (key || "").trim();
  await secureStorage.set("youtubeApiKey", _keyCache);
}

// ── Aides ────────────────────────────────────────────────────────────────────
export function parseVideoId(input) {
  const v = (input || "").trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") return u.pathname.slice(1, 12) || null;
    if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
      const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{11})/);
      if (m) return m[1];
    }
  } catch {}
  return null;
}

export function formatDuration(iso) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || "");
  if (!m) return "";
  const [d, h, mi, s] = [m[1], m[2], m[3], m[4]].map((x) => parseInt(x || "0", 10));
  const hours = d * 24 + h;
  const pad = (n) => String(n).padStart(2, "0");
  return hours ? `${hours}:${pad(mi)}:${pad(s)}` : `${mi}:${pad(s)}`;
}

export function formatViews(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "";
  try {
    return `${new Intl.NumberFormat("fr", { notation: "compact", maximumFractionDigits: 1 }).format(v)} vues`;
  } catch {
    return `${v} vues`;
  }
}

function decodeHtml(s) {
  if (!s) return "";
  return new DOMParser().parseFromString(s, "text/html").documentElement.textContent || "";
}

// ── Recherche via l'API YouTube Data v3 ──────────────────────────────────────
export class YtError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

async function ytFetch(path, params) {
  const key = await getYtApiKey();
  if (!key) throw new YtError("Aucune clé API YouTube enregistrée.", "NO_KEY");
  const qs = new URLSearchParams({ ...params, key });
  let res;
  try {
    res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${qs}`, {
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new YtError("Impossible de joindre YouTube. Vérifie ta connexion.", "NETWORK");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason = json?.error?.errors?.[0]?.reason || "";
    let msg = json?.error?.message || `Erreur ${res.status}`;
    if (reason === "quotaExceeded") msg = "Quota quotidien de l'API YouTube épuisé (il se remet à zéro chaque jour).";
    else if (reason === "keyInvalid" || /API key not valid/i.test(msg)) msg = "Clé API invalide.";
    else if (reason === "accessNotConfigured") msg = "L'API « YouTube Data API v3 » n'est pas activée pour cette clé.";
    throw new YtError(msg, reason || String(res.status));
  }
  return json;
}

/** Retourne { items, nextPageToken }. Chaque item : id, title, channel, thumbnail, duration, views. */
export async function searchVideos(query, pageToken) {
  const s = getYtSettings();
  const params = {
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    maxResults: String(s.perPage),
    q: query,
    safeSearch: s.safeSearch,
  };
  if (s.region) params.regionCode = s.region;
  if (s.language) params.relevanceLanguage = s.language;
  if (pageToken) params.pageToken = pageToken;

  const found = await ytFetch("search", params);
  const ids = (found.items || []).map((i) => i.id?.videoId).filter(Boolean);
  let details = {};
  if (ids.length) {
    const d = await ytFetch("videos", { part: "contentDetails,statistics", id: ids.join(",") });
    for (const v of d.items || []) details[v.id] = v;
  }
  const items = (found.items || [])
    .filter((i) => i.id?.videoId)
    .map((i) => {
      const id = i.id.videoId;
      const sn = i.snippet || {};
      const th = sn.thumbnails || {};
      return {
        id,
        title: decodeHtml(sn.title),
        channel: decodeHtml(sn.channelTitle),
        thumbnail: (th.high || th.medium || th.default || {}).url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        duration: formatDuration(details[id]?.contentDetails?.duration),
        views: formatViews(details[id]?.statistics?.viewCount),
        published: sn.publishedAt || "",
      };
    });
  return { items, nextPageToken: found.nextPageToken || null };
}

/** Test rapide d'une clé (1 résultat). Lance une YtError si elle est refusée. */
export async function testApiKey() {
  await ytFetch("videos", { part: "id", id: "dQw4w9WgXcQ" });
  return true;
}

// ── Lecture (embed Invidious dans un webview, comme les bandes-annonces) ─────
export const INVIDIOUS_FALLBACKS = [
  "https://invidious.privacyredirect.com",
  "https://inv.tux.pizza",
  "https://yt.cdaut.de",
  "https://invidious.lunar.icu",
  "https://invidious.protokolla.fi",
  "https://invidious.nerdvpn.de",
  "https://iv.melmac.space",
  "https://invidious.perennialte.ch",
];

export function instanceList() {
  const preferred = getInvidiousBase();
  return [preferred, ...INVIDIOUS_FALLBACKS.filter((i) => i !== preferred)];
}

export function buildEmbedUrl(instance, videoId, s = getYtSettings()) {
  const p = new URLSearchParams({ autoplay: s.autoplay ? "1" : "0", listen: "0" });
  if (s.speed && s.speed !== 1) p.set("speed", String(s.speed));
  if (s.loop) p.set("loop", "1");
  if (s.captions.enabled) {
    p.set("subtitles", s.captions.lang);
    p.set("captions", s.captions.lang);
  }
  return `${instance}/embed/${videoId}?${p}`;
}

/** CSS injecté dans le lecteur pour appliquer l'apparence des sous-titres. */
export function captionCss(c) {
  const alpha = Math.max(0, Math.min(100, c.bg)) / 100;
  return `
.video-js .vjs-text-track-display { font-size: ${c.size}px !important; }
.video-js .vjs-text-track-cue { font-size: inherit !important; }
.video-js .vjs-text-track-cue > div {
  color: ${c.color} !important;
  background-color: rgba(0, 0, 0, ${alpha}) !important;
  font-family: ${FONTS[c.font] || FONTS.sans} !important;
  font-size: ${c.size}px !important;
  padding: 2px 10px !important;
  border-radius: 6px !important;
  line-height: 1.35 !important;
}`;
}

export const DETECT_BOT_JS = `
(function() {
  var title = (document.title || '').toLowerCase();
  var body = (document.body && document.body.innerText || '').toLowerCase();
  return ['verifying','antibot','challenge','ddos','please wait','checking your browser','just a moment']
    .some(function(k) { return title.includes(k) || body.includes(k); });
})()`;

/** Prépare le lecteur : cache le lien Invidious, vitesse, boucle, sous-titres, détection de fin. */
export function setupJs(s = getYtSettings()) {
  return `
(function() {
  if (window.__ytSetup) return;
  window.__ytSetup = true;
  try {
    var st = document.createElement('style');
    st.textContent = '.player-container .invidious-link, a[href*="/watch"], .vjs-invidious-button { display: none !important; }';
    document.head.appendChild(st);
  } catch (e) {}
  var wantCaps = ${s.captions.enabled ? "true" : "false"};
  var lang = ${JSON.stringify(s.captions.lang)};
  function prepare() {
    var video = document.querySelector('video');
    if (!video) return false;
    try { video.playbackRate = ${Number(s.speed) || 1}; } catch (e) {}
    ${s.loop ? "video.loop = true;" : ""}
    video.addEventListener('ended', function() { window.__ytEnded = true; });
    if (wantCaps && video.textTracks) {
      var apply = function() {
        for (var i = 0; i < video.textTracks.length; i++) {
          var t = video.textTracks[i];
          if ((t.kind === 'captions' || t.kind === 'subtitles') && (t.language || '').toLowerCase().indexOf(lang) === 0) {
            t.mode = 'showing';
          }
        }
      };
      apply();
      try { video.textTracks.addEventListener('addtrack', apply); } catch (e) {}
    }
    return true;
  }
  if (!prepare()) {
    var obs = new MutationObserver(function() { if (prepare()) obs.disconnect(); });
    obs.observe(document.body, { childList: true, subtree: true });
  }
})()`;
}

// ── État partagé : vidéo en cours + file d'attente ───────────────────────────
const WEB_NAV_DEFAULT = { url: "", title: "", canBack: false, canForward: false, loading: false, error: null };
let _state = {
  video: null,
  queue: [],
  tab: storage.get("ytTab") === "search" ? "search" : "web",
  webNow: null, // vidéo en cours dans « Mon YouTube » (pour Discord)
  webWanted: false, // la page YouTube est ouverte sur l'onglet « Mon YouTube »
  webEverWanted: false,
  nav: WEB_NAV_DEFAULT,
};
const _listeners = new Set();
const emit = () => _listeners.forEach((l) => l());

export const ytStore = {
  get: () => _state,
  subscribe(l) {
    _listeners.add(l);
    return () => _listeners.delete(l);
  },
  /** Lance une vidéo ; `queue` = liste dans laquelle « suivant » avancera. */
  play(video, queue) {
    _state = {
      ..._state,
      video: { ...video, openedAt: Date.now(), nonce: (_state.video?.nonce || 0) + 1 },
      queue: queue || _state.queue,
    };
    emit();
  },
  close() {
    _state = { ..._state, video: null };
    emit();
  },
  setTab(tab) {
    if (tab === _state.tab) return;
    storage.set("ytTab", tab);
    _state = { ..._state, tab };
    emit();
  },
  setWebWanted(wanted) {
    if (wanted === _state.webWanted) return;
    _state = { ..._state, webWanted: wanted, webEverWanted: _state.webEverWanted || wanted };
    emit();
  },
  setWebNow(now) {
    const cur = _state.webNow;
    if (cur === now || (cur && now && cur.id === now.id && cur.title === now.title)) return;
    _state = { ..._state, webNow: now };
    emit();
  },
  setNav(patch) {
    const nav = { ..._state.nav, ...patch };
    if (Object.keys(nav).every((k) => nav[k] === _state.nav[k])) return;
    _state = { ..._state, nav };
    emit();
  },
  next() {
    const { video, queue } = _state;
    if (!video) return;
    const i = queue.findIndex((v) => v.id === video.id);
    const nxt = i >= 0 ? queue[i + 1] : null;
    if (nxt) ytStore.play(nxt, queue);
  },
  /** Appelé quand la vidéo se termine. */
  ended() {
    if (getYtSettings().autoNext) ytStore.next();
  },
};

export function useYouTubeState() {
  return useSyncExternalStore(ytStore.subscribe, ytStore.get);
}

// ── Commandes du webview « Mon YouTube » (précédent, suivant, recharger…) ────
export const ytWeb = {
  el: null,
  _call(fn) {
    try {
      return fn(this.el);
    } catch {
      /* webview pas encore prêt */
    }
  },
  back() { this._call((w) => w.canGoBack() && w.goBack()); },
  forward() { this._call((w) => w.canGoForward() && w.goForward()); },
  reload() { this._call((w) => w.reload()); },
  home() { this._call((w) => w.loadURL("https://www.youtube.com/")); },
  login() {
    this._call((w) =>
      w.loadURL("https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F"),
    );
  },
  logout() {
    this._call((w) => w.loadURL("https://accounts.google.com/Logout?continue=https%3A%2F%2Fwww.youtube.com%2F"));
  },
  openExternal() {
    const url = ytStore.get().nav.url || "https://www.youtube.com/";
    window.electron?.openExternal(url);
  },
  pause() {
    this._call((w) => w.executeJavaScript("(function(){var v=document.querySelector('video');if(v)v.pause();})()"));
  },
  /** Envoie les réglages d'affichage / anti-pub au script injecté dans la page. */
  pushConfig() {
    const web = getYtSettings().web;
    const cfg = {
      adblock: web.adblock,
      hidePromos: web.hidePromos,
      hideShorts: web.hideShorts,
      hideComments: web.hideComments,
      hideSidebar: web.hideSidebar,
    };
    this._call((w) =>
      w.executeJavaScript(`window.__lumivoYT && window.__lumivoYT.configure(${JSON.stringify(cfg)})`),
    );
  },
};
