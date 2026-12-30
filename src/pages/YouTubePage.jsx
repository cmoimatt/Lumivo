import { useCallback, useEffect, useRef, useState } from "react";
import { APP_NAME } from "../utils/brand";
import {
  getYtApiKey,
  getYtSettings,
  saveYtSettings,
  parseVideoId,
  searchVideos,
  ytStore,
  ytWeb,
  useYouTubeState,
} from "../utils/youtube";

const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

function YouTubeSearch({ onSettings }) {
  const { video } = useYouTubeState();
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [items, setItems] = useState([]);
  const [nextToken, setNextToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasKey, setHasKey] = useState(null); // null = en cours de lecture
  const cache = useRef(new Map());
  const inputRef = useRef(null);

  useEffect(() => {
    getYtApiKey().then((k) => setHasKey(!!k));
  }, []);

  // Signale au lecteur flottant que l'emplacement existe (ou n'existe plus).
  useEffect(() => {
    const ping = () => window.dispatchEvent(new Event("aurales:yt-slot"));
    ping();
    return ping;
  }, [video?.id]);

  const run = useCallback(async (q, token) => {
    setLoading(true);
    setError(null);
    try {
      const cacheKey = `${q}|${token || ""}`;
      const res = cache.current.get(cacheKey) || (await searchVideos(q, token));
      cache.current.set(cacheKey, res);
      setItems((prev) => (token ? [...prev, ...res.items] : res.items));
      setNextToken(res.nextPageToken);
      setHasKey(true);
    } catch (e) {
      if (e.code === "NO_KEY") setHasKey(false);
      setError(e.message || "La recherche a échoué.");
      if (!token) setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    // Un lien (ou un identifiant) YouTube se lit directement, sans clé API.
    const id = parseVideoId(q);
    if (id) {
      ytStore.play({ id, title: "Vidéo YouTube", channel: "", thumbnail: ytThumb(id) }, []);
      return;
    }
    setSubmitted(q);
    run(q, null);
  };

  const play = (item) => ytStore.play(item, items);
  const splitView = !!video;

  const card = (item) => (
    <button
      key={item.id}
      className={`yt-card${video?.id === item.id ? " is-playing" : ""}`}
      onClick={() => play(item)}
      aria-label={item.title}
    >
      <span className="yt-card__thumb">
        <img src={item.thumbnail} alt="" loading="lazy" draggable={false} />
        {item.duration && <em>{item.duration}</em>}
      </span>
      <span className="yt-card__copy">
        <strong>{item.title}</strong>
        <span>{item.channel}</span>
        <small>{[item.views].filter(Boolean).join(" · ")}</small>
      </span>
    </button>
  );

  const results = (
    <>
      {error && (
        <div className="yt-alert" role="alert">
          <span>{error}</span>
          {hasKey === false && (
            <button onClick={onSettings}>Ajouter une clé API</button>
          )}
        </div>
      )}
      {items.length > 0 && (
        <div className={splitView ? "yt-list" : "yt-grid"}>{items.map(card)}</div>
      )}
      {loading && items.length === 0 && (
        <div className={splitView ? "yt-list" : "yt-grid"} aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aurales-skeleton yt-skeleton" />
          ))}
        </div>
      )}
      {nextToken && (
        <button className="yt-more" disabled={loading} onClick={() => run(submitted, nextToken)}>
          {loading ? "Chargement…" : "Charger plus de résultats"}
        </button>
      )}
    </>
  );

  return (
    <section className="yt-page">
      <YtTabs />
      <header className="yt-head">
        <div>
          <h1>YouTube</h1>
          <p>Cherche une vidéo ou colle un lien : elle se lit ici, sans quitter {APP_NAME}.</p>
        </div>
        <form className="yt-search" onSubmit={submit} role="search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher sur YouTube ou coller un lien…"
            aria-label="Rechercher sur YouTube"
          />
          <button type="submit" disabled={!query.trim() || loading}>Rechercher</button>
        </form>
      </header>

      {hasKey === false && items.length === 0 && !error && !splitView && (
        <div className="yt-onboard">
          <h2>Active la recherche YouTube</h2>
          <p>
            La recherche utilise ta propre clé gratuite de l'API YouTube Data (environ 100 recherches
            par jour). Tu peux déjà coller un lien YouTube dans la barre pour le regarder.
          </p>
          <button className="btn btn-primary" onClick={onSettings}>Ajouter ma clé API</button>
        </div>
      )}

      {splitView ? (
        <div className="yt-split">
          <div className="yt-split__main">
            <div id="yt-slot" className="yt-slot" />
            <div className="yt-now">
              <h2>{video.title}</h2>
              {video.channel && <p>{video.channel}</p>}
              <div className="yt-now__actions">
                <button
                  className="btn btn-secondary"
                  onClick={() => window.electron?.openExternal(`https://www.youtube.com/watch?v=${video.id}`)}
                >
                  Ouvrir sur YouTube
                </button>
                <button className="btn btn-secondary" onClick={() => ytStore.next()}>Suivante</button>
                <button className="btn btn-secondary" onClick={() => ytStore.close()}>Fermer</button>
              </div>
            </div>
          </div>
          <aside className="yt-split__side" aria-label="Résultats">{results}</aside>
        </div>
      ) : (
        results
      )}
    </section>
  );
}


// ── Onglets, barre d'outils et page « Mon YouTube » ──────────────────────────
function YtTabs() {
  const { tab } = useYouTubeState();
  return (
    <div className="yt-tabs" role="tablist" aria-label="Mode YouTube">
      <button role="tab" aria-selected={tab === "web"} className={tab === "web" ? "is-active" : ""} onClick={() => ytStore.setTab("web")}>
        Mon YouTube
      </button>
      <button role="tab" aria-selected={tab === "search"} className={tab === "search" ? "is-active" : ""} onClick={() => ytStore.setTab("search")}>
        Recherche
      </button>
    </div>
  );
}

const TbIcon = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

function YouTubeHome({ onSettings }) {
  const { nav } = useYouTubeState();
  const [adblock, setAdblock] = useState(() => getYtSettings().web.adblock);

  useEffect(() => {
    const sync = () => setAdblock(getYtSettings().web.adblock);
    window.addEventListener("aurales:youtube-settings-changed", sync);
    return () => window.removeEventListener("aurales:youtube-settings-changed", sync);
  }, []);

  const toggleAdblock = () => {
    saveYtSettings({ web: { adblock: !adblock } });
    // Le script de la page relit sa config ; un rechargement applique aussi le filtrage des données.
    setTimeout(() => ytWeb.reload(), 150);
  };

  return (
    <section className="yt-page yt-page--web">
      <div className="yt-bar">
        <YtTabs />
        <div className="yt-bar__tools">
          <button className="yt-tb" onClick={() => ytWeb.back()} disabled={!nav.canBack} title="Page précédente" aria-label="Page précédente">
            <TbIcon d="M15 5.5 8.5 12l6.5 6.5" />
          </button>
          <button className="yt-tb" onClick={() => ytWeb.forward()} disabled={!nav.canForward} title="Page suivante" aria-label="Page suivante">
            <TbIcon d="m9 5.5 6.5 6.5L9 18.5" />
          </button>
          <button className={`yt-tb${nav.loading ? " is-spin" : ""}`} onClick={() => ytWeb.reload()} title="Recharger" aria-label="Recharger">
            <TbIcon d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" />
          </button>
          <button className="yt-tb" onClick={() => ytWeb.home()} title="Accueil YouTube" aria-label="Accueil YouTube">
            <TbIcon d="M4 11 12 4l8 7M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9" />
          </button>
        </div>
        <div className="yt-bar__right">
          <button className={`yt-chip${adblock ? " is-on" : ""}`} onClick={toggleAdblock} role="switch" aria-checked={adblock} title="Bloqueur de pubs YouTube">
            <span className="yt-chip__dot" aria-hidden="true" />
            Bloqueur de pubs {adblock ? "actif" : "désactivé"}
          </button>
          <button className="yt-link" onClick={() => ytWeb.login()}>Se connecter</button>
          <button className="yt-link" onClick={() => ytWeb.logout()}>Se déconnecter</button>
          <button className="yt-link" onClick={() => ytWeb.openExternal()}>Ouvrir dans le navigateur</button>
          <button className="yt-tb" onClick={onSettings} title="Réglages YouTube" aria-label="Réglages YouTube">
            <TbIcon d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM19 12l2-1.2-2-3.4-2.3.7a7 7 0 0 0-1.7-1L14.5 4h-4L10 7.1a7 7 0 0 0-1.7 1l-2.3-.7-2 3.4L5 12l-2 1.2 2 3.4 2.3-.7a7 7 0 0 0 1.7 1l.5 3.1h4l.5-3.1a7 7 0 0 0 1.7-1l2.3.7 2-3.4z" />
          </button>
        </div>
      </div>
      <div id="yt-web-slot" className="yt-web-slot" />
    </section>
  );
}

export default function YouTubePage({ onSettings }) {
  const { tab } = useYouTubeState();
  // Le webview « Mon YouTube » (monté une fois pour toutes dans l'app) n'est affiché que sur cet onglet.
  useEffect(() => {
    ytStore.setWebWanted(tab === "web");
    const ping = () => window.dispatchEvent(new Event("aurales:yt-slot"));
    ping();
    return () => ytStore.setWebWanted(false);
  }, [tab]);
  return tab === "search" ? <YouTubeSearch onSettings={onSettings} /> : <YouTubeHome onSettings={onSettings} />;
}
