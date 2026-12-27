import { useMemo, useState } from "react";
import MediaCard from "../components/MediaCard";
import { GENRES } from "../utils/genres";

const COPY = {
  discover: { title: "Découvrir", description: "Les films et séries du moment, au même endroit." },
  movies: { title: "Films", description: "Une sélection de films à découvrir et à regarder." },
  series: { title: "Séries & animés", description: "Les séries et animés populaires en ce moment." },
  collections: { title: "Ma collection", description: "Les films et séries que vous avez enregistrés." },
};

const SORTS = [
  ["popular", "Populaires"],
  ["newest", "Récents"],
  ["rating", "Mieux notés"],
];

const dateOf = (i) => i.release_date || i.first_air_date || "";
const titleOf = (i) => (i.title || i.name || "").toLowerCase();

export default function AuralesCatalogPage({
  type = "discover",
  movies = [],
  series = [],
  collectionItems = [],
  loading,
  onSelect,
  progress,
  watched,
  onMarkWatched,
  onMarkUnwatched,
  onSearch,
}) {
  const [sort, setSort] = useState("popular");
  const [genre, setGenre] = useState(null);
  const [query, setQuery] = useState("");
  const copy = COPY[type] || COPY.discover;

  const source = useMemo(() => {
    if (type === "movies") return movies;
    if (type === "series") return series;
    if (type === "collections") return collectionItems;
    return [...movies, ...series];
  }, [type, movies, series, collectionItems]);

  // Genres réellement présents dans la liste, du plus fréquent au plus rare.
  const genreChips = useMemo(() => {
    const counts = new Map();
    for (const item of source) {
      for (const id of item.genre_ids || []) {
        if (GENRES[id]) counts.set(id, (counts.get(id) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([id]) => id);
  }, [source]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    let all = source.filter((item) => {
      if (genre && !(item.genre_ids || []).includes(genre)) return false;
      if (q && !titleOf(item).includes(q)) return false;
      return true;
    });
    if (sort === "newest") all = [...all].sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
    if (sort === "rating") all = [...all].sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
    return all;
  }, [source, genre, query, sort]);

  const filtered = !!genre || !!query.trim();
  const reset = () => {
    setGenre(null);
    setQuery("");
  };

  return (
    <section className="aurales-catalog-page">
      <header className="aurales-catalog-heading">
        <div>
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
        </div>
        <div className="aurales-catalog-tools">
          <label className="aurales-filter">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer cette liste"
              aria-label="Filtrer cette liste"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Effacer le filtre">×</button>
            )}
          </label>
          {type !== "collections" && (
            <button className="aurales-catalog-search" onClick={onSearch}>
              Chercher sur TMDB
            </button>
          )}
        </div>
      </header>

      <div className="aurales-catalog-toolbar">
        <div className="aurales-chips" role="group" aria-label="Genres">
          {genreChips.length > 0 && (
            <button
              className={`aurales-chip${genre === null ? " is-active" : ""}`}
              onClick={() => setGenre(null)}
            >
              Tout
            </button>
          )}
          {genreChips.map((id) => (
            <button
              key={id}
              className={`aurales-chip${genre === id ? " is-active" : ""}`}
              onClick={() => setGenre(genre === id ? null : id)}
            >
              {GENRES[id]}
            </button>
          ))}
        </div>
        <div className="aurales-sort-tabs" role="group" aria-label="Trier le catalogue">
          {SORTS.map(([id, label]) => (
            <button
              key={id}
              className={sort === id ? "active" : ""}
              onClick={() => setSort(id)}
              aria-pressed={sort === id}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="aurales-catalog-count">
        {items.length} {items.length > 1 ? "titres" : "titre"}
        {filtered && source.length !== items.length ? ` sur ${source.length}` : ""}
      </div>

      {loading && source.length === 0 ? (
        <div className="aurales-catalog-grid" aria-busy="true">
          {Array.from({ length: 18 }, (_, i) => (
            <div key={i} className="aurales-skeleton" />
          ))}
        </div>
      ) : items.length ? (
        <div className="aurales-catalog-grid">
          {items.map((item) => {
            const key = item.media_type === "tv" ? `tv_${item.id}` : `movie_${item.id}`;
            return (
              <MediaCard
                key={`${item.media_type}-${item.id}`}
                item={item}
                onClick={() => onSelect(item)}
                progress={progress?.[key] || 0}
                watched={watched}
                onMarkWatched={onMarkWatched}
                onMarkUnwatched={onMarkUnwatched}
              />
            );
          })}
        </div>
      ) : (
        <div className="aurales-catalog-empty">
          <p>
            {filtered
              ? "Aucun titre ne correspond à ces filtres."
              : type === "collections"
                ? "Votre collection est vide. Enregistrez un film ou une série depuis sa fiche pour le retrouver ici."
                : "Aucun titre à afficher pour le moment."}
          </p>
          {filtered && (
            <button className="aurales-chip is-active" onClick={reset}>
              Réinitialiser les filtres
            </button>
          )}
        </div>
      )}
    </section>
  );
}
