import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ytStore,
  useYouTubeState,
  getYtSettings,
  instanceList,
  buildEmbedUrl,
  captionCss,
  setupJs,
  DETECT_BOT_JS,
} from "../utils/youtube";

const Icon = ({ d, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/**
 * Lecteur YouTube unique, monté en permanence dans l'app.
 *  - sur la page YouTube : il se cale sur l'emplacement #yt-slot (lecteur + résultats côte à côte) ;
 *  - ailleurs : il devient une mini-fenêtre flottante, la lecture continue pendant que tu navigues.
 * Il réutilise la session « persist:trailer » (blocage des pubs déjà configuré) et ne partage
 * rien avec le lecteur des films et séries.
 */
export default function YouTubeDock({ page, onExpand }) {
  const { video } = useYouTubeState();
  const wvRef = useRef(null);
  const idxRef = useRef(-1);
  const [src, setSrc] = useState(null);
  const [status, setStatus] = useState("Chargement…");
  const [failed, setFailed] = useState(false);
  const [rect, setRect] = useState(null);
  const docked = page === "youtube";
  const videoId = video?.id;
  const nonce = video?.nonce;

  const tryNext = useCallback(() => {
    if (!videoId) return;
    const list = instanceList();
    idxRef.current += 1;
    const i = idxRef.current;
    if (i >= list.length) {
      setFailed(true);
      setStatus("Aucune instance Invidious ne répond. Change d'instance dans Paramètres › YouTube.");
      return;
    }
    setFailed(false);
    setStatus(i === 0 ? "Chargement…" : `Essai de ${list[i].replace(/^https?:\/\//, "")}…`);
    setSrc(buildEmbedUrl(list[i], videoId));
  }, [videoId]);

  // Nouvelle vidéo (ou même vidéo relancée) : on repart de la première instance.
  useEffect(() => {
    if (!videoId) {
      setSrc(null);
      return;
    }
    idxRef.current = -1;
    tryNext();
  }, [videoId, nonce, tryNext]);

  // Événements du webview
  useEffect(() => {
    const wv = wvRef.current;
    if (!wv || !src) return;
    let dead = false;
    let loadFailed = false;
    const onLoad = () => {
      // Après un échec, Chromium charge sa page d'erreur : on ne la prend pas pour un succès.
      if (loadFailed) return;
      try {
        wv.executeJavaScript(DETECT_BOT_JS)
          .then((isBot) => {
            if (dead) return;
            if (isBot) return tryNext();
            const s = getYtSettings();
            wv.insertCSS(captionCss(s.captions)).catch(() => {});
            wv.executeJavaScript(setupJs(s)).catch(() => {});
            setStatus(null);
          })
          .catch(() => !dead && tryNext());
      } catch {
        /* webview pas encore prêt */
      }
    };
    const onFail = (e) => {
      // -3 = navigation annulée (normal), on l'ignore
      if (e && e.errorCode === -3) return;
      loadFailed = true;
      if (!dead) tryNext();
    };
    const onNav = (e) => {
      const base = src.split("/embed/")[0];
      if (!e.url.startsWith(base)) {
        e.preventDefault();
        window.electron?.openExternal(e.url);
      }
    };
    const poll = setInterval(() => {
      try {
        wv.executeJavaScript("!!window.__ytEnded")
          .then((ended) => {
            if (ended && !dead) {
              clearInterval(poll);
              ytStore.ended();
            }
          })
          .catch(() => {});
      } catch {
        /* pas prêt */
      }
    }, 1000);
    wv.addEventListener("did-finish-load", onLoad);
    wv.addEventListener("did-fail-load", onFail);
    wv.addEventListener("will-navigate", onNav);
    return () => {
      dead = true;
      clearInterval(poll);
      wv.removeEventListener("did-finish-load", onLoad);
      wv.removeEventListener("did-fail-load", onFail);
      wv.removeEventListener("will-navigate", onNav);
    };
  }, [src, tryNext]);

  // Si les réglages de sous-titres changent pendant la lecture, on réapplique le style.
  useEffect(() => {
    const h = () => {
      try {
        wvRef.current?.insertCSS(captionCss(getYtSettings().captions)).catch(() => {});
      } catch {
        /* pas prêt */
      }
    };
    window.addEventListener("aurales:youtube-settings-changed", h);
    return () => window.removeEventListener("aurales:youtube-settings-changed", h);
  }, []);

  // ── Position : calée sur #yt-slot quand on est sur la page YouTube ─────────
  const measure = useCallback(() => {
    const el = docked ? document.getElementById("yt-slot") : null;
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    const next = { top: r.top, left: r.left, width: r.width, height: r.height };
    // Ne re-rend que si la position a vraiment changé (évite un rendu à chaque défilement).
    setRect((prev) =>
      prev &&
      Math.abs(prev.top - next.top) < 0.5 &&
      Math.abs(prev.left - next.left) < 0.5 &&
      Math.abs(prev.width - next.width) < 0.5 &&
      Math.abs(prev.height - next.height) < 0.5
        ? prev
        : next,
    );
  }, [docked]);

  useLayoutEffect(() => {
    measure();
    const t1 = setTimeout(measure, 60);
    const t2 = setTimeout(measure, 350);
    const el = docked ? document.getElementById("yt-slot") : null;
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
  }, [measure, docked, videoId]);

  if (!video) return null;
  const mini = !docked;
  // Sur la page YouTube sans emplacement mesuré (page pas encore affichée) : on garde le
  // webview en place mais hors écran, pour ne pas relancer la vidéo.
  const style = mini
    ? undefined
    : rect
      ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
      : { top: -10000, left: -10000, width: 640, height: 360, visibility: "hidden" };

  return (
    <div className={`yt-dock ${mini ? "yt-dock--mini" : "yt-dock--docked"}`} style={style}>
      <div className="yt-dock__frame">
        {(status || failed) && (
          <div className={`yt-dock__status${failed ? " is-error" : ""}`}>
            <span>{failed ? "⚠" : "⏳"}</span>
            <span>{status}</span>
            {failed && (
              <button className="yt-dock__retry" onClick={() => { idxRef.current = -1; tryNext(); }}>
                Réessayer
              </button>
            )}
          </div>
        )}
        {src && (
          <webview
            ref={wvRef}
            src={src}
            partition="persist:trailer"
            allowpopups="false"
            className="yt-dock__webview"
            style={{ opacity: status ? 0 : 1 }}
          />
        )}
      </div>

      {mini && (
        <div className="yt-dock__bar">
          <button className="yt-dock__title" onClick={onExpand} title="Revenir à la page YouTube">
            {video.title}
          </button>
          <button className="yt-dock__btn" onClick={onExpand} aria-label="Agrandir" title="Agrandir">
            <Icon d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
          </button>
          <button className="yt-dock__btn" onClick={() => ytStore.close()} aria-label="Fermer" title="Fermer">
            <Icon d="M18 6 6 18M6 6l12 12" />
          </button>
        </div>
      )}
    </div>
  );
}
