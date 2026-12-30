import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ytStore, ytWeb, useYouTubeState, getYtSettings } from "../utils/youtube";

const HOME_URL = "https://www.youtube.com/";
const FIREFOX_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0";

function watchInfo(url, title) {
  try {
    const u = new URL(url);
    if (!/(^|\.)youtube\.com$/.test(u.hostname) || u.pathname !== "/watch") return null;
    const id = u.searchParams.get("v");
    if (!id) return null;
    return {
      id,
      title: (title || "").replace(/^\(\d+\)\s*/, "").replace(/\s*-\s*YouTube$/, "") || "Vidéo YouTube",
      channel: "",
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  } catch {
    return null;
  }
}

/**
 * « Mon YouTube » : le site YouTube dans un webview à part (session persist:youtube),
 * connecté à ton compte Google. Monté en permanence une fois ouvert : quitter la page
 * ne recharge rien, et la lecture peut continuer en arrière-plan (réglage).
 * Il est calé sur l'emplacement #yt-web-slot de la page YouTube.
 */
export default function YouTubeWeb({ page }) {
  const { webWanted, webEverWanted, nav } = useYouTubeState();
  const wvRef = useRef(null);
  const openedAt = useRef({ id: null, at: 0 });
  const [rect, setRect] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const visible = page === "youtube" && webWanted;

  // ── Événements du webview ──────────────────────────────────────────────────
  useEffect(() => {
    const wv = wvRef.current;
    if (!wv) return;
    ytWeb.el = wv;
    let ready = false;

    const syncNav = (extra = {}) => {
      if (!ready) return;
      try {
        ytStore.setNav({
          url: wv.getURL(),
          title: wv.getTitle(),
          canBack: wv.canGoBack(),
          canForward: wv.canGoForward(),
          ...extra,
        });
      } catch {
        /* pas prêt */
      }
    };
    const syncNow = () => {
      if (!ready) return;
      try {
        const info = watchInfo(wv.getURL(), wv.getTitle());
        if (info) {
          if (openedAt.current.id !== info.id) openedAt.current = { id: info.id, at: Date.now() };
          ytStore.setWebNow({ ...info, openedAt: openedAt.current.at });
        } else {
          ytStore.setWebNow(null);
        }
      } catch {
        /* pas prêt */
      }
    };

    const onDomReady = () => {
      ready = true;
      ytWeb.pushConfig();
      syncNav({ loading: false });
      syncNow();
    };
    // Google refuse la connexion aux navigateurs intégrés reconnaissables :
    // pour ses pages de connexion on se présente comme Firefox, puis on revient à la normale.
    const onStartNav = (e) => {
      if (!e.isMainFrame) return;
      // Après un échec, Chromium « navigue » vers sa page d'erreur : on garde notre message.
      if (String(e.url).startsWith("chrome-error://")) return;
      ytStore.setNav({ error: null });
      try {
        const host = new URL(e.url).hostname;
        if (host === "accounts.google.com") wv.setUserAgent(FIREFOX_UA);
        else if (/youtube\.com$/.test(host)) wv.setUserAgent(window.electron?.cleanUserAgent || "");
      } catch {
        /* pas prêt */
      }
    };
    const onNavigated = () => {
      syncNav();
      syncNow();
    };
    const onTitle = () => {
      syncNav();
      syncNow();
    };
    const onStartLoad = () => ytStore.setNav({ loading: true });
    const onStopLoad = () => {
      syncNav({ loading: false });
      ytWeb.pushConfig();
    };
    const onFail = (e) => {
      if (!e || e.errorCode === -3 || e.isMainFrame === false) return; // -3 = annulé (normal)
      ytStore.setNav({ loading: false, error: e.errorDescription || "Chargement impossible" });
    };
    const events = [
      ["dom-ready", onDomReady],
      ["did-start-navigation", onStartNav],
      ["did-navigate", onNavigated],
      ["did-navigate-in-page", onNavigated],
      ["page-title-updated", onTitle],
      ["did-start-loading", onStartLoad],
      ["did-stop-loading", onStopLoad],
      ["did-fail-load", onFail],
    ];
    events.forEach(([n, h]) => wv.addEventListener(n, h));

    // Plein écran demandé par le lecteur YouTube (même mécanisme que les autres lecteurs)
    const enter = window.electron?.onWebviewEnterFullscreen?.(() => setFullscreen(true));
    const leave = window.electron?.onWebviewLeaveFullscreen?.(() => setFullscreen(false));

    return () => {
      events.forEach(([n, h]) => wv.removeEventListener(n, h));
      if (enter) window.electron?.offWebviewEnterFullscreen?.(enter);
      if (leave) window.electron?.offWebviewLeaveFullscreen?.(leave);
      if (ytWeb.el === wv) ytWeb.el = null;
    };
  }, [webEverWanted]);

  // Réglages modifiés dans les paramètres → appliqués tout de suite
  useEffect(() => {
    const h = () => ytWeb.pushConfig();
    window.addEventListener("aurales:youtube-settings-changed", h);
    return () => window.removeEventListener("aurales:youtube-settings-changed", h);
  }, []);

  // Fin du plein écran si on quitte la page
  useEffect(() => {
    if (!visible) setFullscreen(false);
  }, [visible]);
  useEffect(() => {
    if (fullscreen) document.documentElement.setAttribute("data-player-fullscreen", "1");
    else document.documentElement.removeAttribute("data-player-fullscreen");
    return () => document.documentElement.removeAttribute("data-player-fullscreen");
  }, [fullscreen]);

  // Quitter la page : pause, sauf si la lecture en arrière-plan est activée
  const wasVisible = useRef(false);
  useEffect(() => {
    if (wasVisible.current && !visible && !getYtSettings().web.bgPlay) ytWeb.pause();
    wasVisible.current = visible;
  }, [visible]);

  // ── Position : calée sur #yt-web-slot ──────────────────────────────────────
  const measure = useCallback(() => {
    const el = visible ? document.getElementById("yt-web-slot") : null;
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    const next = { top: r.top, left: r.left, width: r.width, height: r.height };
    setRect((prev) =>
      prev &&
      Math.abs(prev.top - next.top) < 0.5 &&
      Math.abs(prev.left - next.left) < 0.5 &&
      Math.abs(prev.width - next.width) < 0.5 &&
      Math.abs(prev.height - next.height) < 0.5
        ? prev
        : next,
    );
  }, [visible]);

  useLayoutEffect(() => {
    measure();
    const t1 = setTimeout(measure, 60);
    const t2 = setTimeout(measure, 350);
    const el = visible ? document.getElementById("yt-web-slot") : null;
    const ro = el && typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && el) ro.observe(el);
    window.addEventListener("resize", measure);
    window.addEventListener("aurales:yt-slot", measure);
    document.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("aurales:yt-slot", measure);
      document.removeEventListener("scroll", measure, true);
    };
  }, [measure, visible]);

  if (!webEverWanted) return null;

  let style;
  if (fullscreen && visible) style = { top: 0, left: 0, width: "100vw", height: "100vh", zIndex: 3000 };
  else if (visible && rect)
    style = { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  else style = { top: -10000, left: -10000, width: 1280, height: 720, visibility: "hidden" };

  return (
    <div className="yt-web" style={style} aria-hidden={!visible}>
      <webview
        ref={wvRef}
        src={HOME_URL}
        partition="persist:youtube"
        useragent={window.electron?.cleanUserAgent}
        allowpopups="false"
        className="yt-web__view"
      />
      {nav.error && visible && (
        <div className="yt-web__error" role="alert">
          <strong>YouTube ne se charge pas</strong>
          <span>{nav.error}. Vérifie ta connexion internet.</span>
          <button onClick={() => ytWeb.reload()}>Réessayer</button>
        </div>
      )}
    </div>
  );
}
