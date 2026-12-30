// ── Préchargement du webview « Mon YouTube » ──────────────────────────────────
// Tourne avant les scripts de YouTube. Le code est injecté dans la page elle-même
// (monde principal) pour pouvoir :
//   1. retirer les pubs des données du lecteur et des fils (accueil, suggestions) ;
//   2. masquer les emplacements publicitaires et, au choix, Shorts / commentaires… ;
//   3. passer automatiquement les pubs qui passeraient quand même ;
//   4. recevoir les réglages d'Aurales via window.__lumivoYT.configure({...}).
// Ce fichier est volontairement autonome (un préchargement « sandbox » ne peut pas
// charger d'autres fichiers locaux).
const { webFrame } = require("electron");

function lumivoYouTubeInject() {
  if (window.__lumivoYT) return;

  const cfg = {
    adblock: true,
    hideShorts: false,
    hideComments: false,
    hideSidebar: false,
    hidePromos: true,
  };

  // ── 1. Retrait des pubs dans les données ────────────────────────────────────
  const AD_FIELDS = ["adPlacements", "playerAds", "adSlots"];
  const AD_RENDERERS = new Set([
    "adSlotRenderer",
    "promotedSparklesWebRenderer",
    "promotedSparklesTextSearchRenderer",
    "promotedVideoRenderer",
    "compactPromotedVideoRenderer",
    "displayAdRenderer",
    "inFeedAdLayoutRenderer",
    "adBreakServiceRenderer",
    "bannerPromoRenderer",
    "statementBannerRenderer",
    "brandVideoShelfRenderer",
    "brandVideoSingletonRenderer",
    "actionCompanionAdRenderer",
    "playerLegacyDesktopWatchAdsRenderer",
  ]);
  const AD_HINT =
    /adPlacements|playerAds|adSlots|adSlotRenderer|promotedSparkles|promotedVideoRenderer|compactPromotedVideo|displayAdRenderer|inFeedAdLayout|brandVideoShelf|bannerPromoRenderer|statementBannerRenderer/;

  function hasAdRenderer(o, depth) {
    if (!o || typeof o !== "object" || depth > 3) return false;
    for (const k in o) {
      if (AD_RENDERERS.has(k)) return true;
      if (depth < 3 && hasAdRenderer(o[k], depth + 1)) return true;
    }
    return false;
  }

  function prune(node, depth) {
    if (!node || typeof node !== "object" || depth > 40) return;
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        const it = node[i];
        if (it && typeof it === "object" && hasAdRenderer(it, 0)) node.splice(i, 1);
        else prune(it, depth + 1);
      }
      return;
    }
    for (const f of AD_FIELDS) if (f in node) delete node[f];
    for (const k in node) prune(node[k], depth + 1);
  }

  function pruneRoot(v) {
    if (cfg.adblock && v && typeof v === "object") prune(v, 0);
    return v;
  }

  // JSON.parse (données reçues sous forme de texte)
  const nativeParse = JSON.parse;
  JSON.parse = function (text, reviver) {
    const value = nativeParse.call(this, text, reviver);
    try {
      if (cfg.adblock && typeof text === "string" && AD_HINT.test(text)) pruneRoot(value);
    } catch (e) {}
    return value;
  };

  // fetch (réponses de l'API interne : lecteur, fil d'accueil, suggestions…)
  const nativeFetch = window.fetch;
  window.fetch = function (input) {
    const promise = nativeFetch.apply(this, arguments);
    let url = "";
    try {
      url = typeof input === "string" ? input : (input && input.url) || String(input);
    } catch (e) {}
    if (!/\/youtubei\/v1\/(player|next|browse|search|reel)/.test(url)) return promise;
    return promise.then(async (res) => {
      try {
        if (!cfg.adblock) return res;
        const text = await res.clone().text();
        if (!AD_HINT.test(text)) return res;
        const data = nativeParse.call(JSON, text);
        pruneRoot(data);
        return new Response(JSON.stringify(data), {
          status: res.status,
          statusText: res.statusText,
          headers: res.headers,
        });
      } catch (e) {
        return res;
      }
    });
  };

  // Données déjà présentes dans la page au premier chargement
  for (const name of ["ytInitialPlayerResponse", "ytInitialData"]) {
    let stored;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get() {
          return stored;
        },
        set(v) {
          try {
            pruneRoot(v);
          } catch (e) {}
          stored = v;
        },
      });
    } catch (e) {}
  }

  // ── 2. Cosmétique : emplacements pub et masquages au choix ──────────────────
  const AD_CSS = [
    "#masthead-ad",
    "#player-ads",
    "#panels ytd-ads-engagement-panel-content-renderer",
    "ytd-ad-slot-renderer",
    "ytd-in-feed-ad-layout-renderer",
    "ytd-display-ad-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "ytd-promoted-video-renderer",
    "ytd-compact-promoted-video-renderer",
    "ytd-action-companion-ad-renderer",
    "ytd-companion-slot-renderer",
    "ytd-engagement-panel-section-list-renderer[target-id='engagement-panel-ads']",
    "ytd-rich-item-renderer:has(ytd-ad-slot-renderer)",
    "ytd-rich-section-renderer:has(ytd-statement-banner-renderer)",
    ".ytp-ad-overlay-container",
    ".ytp-ad-image-overlay",
    ".ytp-suggested-action-badge",
    "ytm-promoted-sparkles-web-renderer",
  ].join(",\n");

  const PROMO_CSS = [
    "ytd-mealbar-promo-renderer",
    "yt-mealbar-promo-renderer",
    "ytd-statement-banner-renderer",
    "ytd-banner-promo-renderer",
    "ytd-popup-container tp-yt-paper-dialog:has(ytd-mealbar-promo-renderer)",
  ].join(",\n");

  const SHORTS_CSS = [
    "ytd-rich-shelf-renderer[is-shorts]",
    "ytd-reel-shelf-renderer",
    "ytd-guide-entry-renderer:has(a[title='Shorts'])",
    "ytd-mini-guide-entry-renderer[aria-label='Shorts']",
    "ytm-shorts-lockup-view-model",
    "ytm-shorts-lockup-view-model-v2",
    "ytd-rich-item-renderer:has(ytm-shorts-lockup-view-model-v2)",
  ].join(",\n");

  function buildCss() {
    let css = "";
    if (cfg.adblock) css += AD_CSS + " { display: none !important; }\n";
    if (cfg.hidePromos) css += PROMO_CSS + " { display: none !important; }\n";
    if (cfg.hideShorts) css += SHORTS_CSS + " { display: none !important; }\n";
    if (cfg.hideComments) css += "ytd-comments#comments, #comments { display: none !important; }\n";
    if (cfg.hideSidebar) css += "#secondary, #related { display: none !important; }\n";
    return css;
  }

  function applyCss() {
    const root = document.head || document.documentElement;
    if (!root) {
      setTimeout(applyCss, 15);
      return;
    }
    let st = document.getElementById("lumivo-yt-css");
    if (!st) {
      st = document.createElement("style");
      st.id = "lumivo-yt-css";
      root.appendChild(st);
    } else if (!st.isConnected) {
      root.appendChild(st);
    }
    st.textContent = buildCss();
  }

  // ── 3. Passer ou accélérer les pubs qui passeraient malgré tout ─────────────
  let saved = null;
  const SKIP_SELECTORS =
    ".ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button-container button";

  function tick() {
    if (!cfg.adblock) return;
    const player = document.querySelector(".html5-video-player");
    if (!player) return;
    const video = player.querySelector("video.html5-main-video") || document.querySelector("video");
    const inAd = player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting");

    const skip = document.querySelector(SKIP_SELECTORS);
    if (skip) skip.click();
    const closeBtn = document.querySelector(".ytp-ad-overlay-close-button");
    if (closeBtn) closeBtn.click();

    if (inAd && video) {
      if (!saved) saved = { muted: video.muted, rate: video.playbackRate };
      video.muted = true;
      try {
        if (isFinite(video.duration) && video.duration > 0 && video.currentTime < video.duration - 0.1) {
          video.currentTime = video.duration - 0.05;
        }
        video.playbackRate = 16;
      } catch (e) {}
      if (video.paused && video.play) video.play().catch(function () {});
    } else if (saved && video) {
      video.muted = saved.muted;
      video.playbackRate = saved.rate;
      saved = null;
    }

    // Message « les bloqueurs de pubs ne sont pas autorisés » : on le retire
    const wall = document.querySelector("ytd-enforcement-message-view-model");
    if (wall) {
      const dlg = wall.closest("tp-yt-paper-dialog") || wall.parentElement;
      if (dlg) dlg.remove();
      document.querySelectorAll("tp-yt-iron-overlay-backdrop").forEach(function (e) {
        e.remove();
      });
      if (video && video.paused && video.play) video.play().catch(function () {});
    }
  }
  setInterval(tick, 200);

  // ── 4. Interface avec Aurales ────────────────────────────────────────────────
  window.__lumivoYT = {
    cfg: cfg,
    configure: function (patch) {
      Object.assign(cfg, patch || {});
      applyCss();
    },
    // exposés pour les tests
    _prune: prune,
    _buildCss: buildCss,
  };

  applyCss();
  document.addEventListener("DOMContentLoaded", applyCss);
}

try {
  webFrame.executeJavaScript("(" + lumivoYouTubeInject.toString() + ")();");
} catch (e) {
  // Sans injection, YouTube reste utilisable (juste sans le nettoyage des pubs).
}

// Exposé uniquement pour les tests automatiques (sans effet dans l'application)
if (typeof module !== "undefined") module.exports = { lumivoYouTubeInject };
