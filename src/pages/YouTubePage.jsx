import { useCallback, useEffect, useRef, useState } from "react";
import { APP_NAME } from "../utils/brand";
import {
  getYtApiKey,
  parseVideoId,
  searchVideos,
  ytStore,
  useYouTubeState,
} from "../utils/youtube";

const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

export default function YouTubePage({ onSettings }) {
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
