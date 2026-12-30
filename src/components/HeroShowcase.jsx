import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { imgUrl, tmdbFetch } from "../utils/api";
import { GENRES } from "../utils/genres";
import { getUiTweaks } from "../utils/uiTweaks";


function typeOf(item) {
  return item.media_type === "tv" || (!item.title && item.name) ? "tv" : "movie";
}

/**
 * Grand bandeau d'accueil : fond plein cadre, logo (ou titre), infos, casting
 * et pagination. Passe tout seul d'un titre à l'autre.
 */
export default function HeroShowcase({ items: allItems, apiKey, onSelect, detailsLabel }) {
  const [tweaks, setTweaks] = useState(getUiTweaks);
  useEffect(() => {
    const h = () => setTweaks(getUiTweaks());
    window.addEventListener("aurales:ui-tweaks-changed", h);
    return () => window.removeEventListener("aurales:ui-tweaks-changed", h);
  }, []);
  const items = useMemo(() => allItems.slice(0, tweaks.heroCount), [allItems, tweaks.heroCount]);
  const ROTATE_MS = tweaks.heroInterval * 1000;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [extra, setExtra] = useState({}); // clé "type_id" → { logo, cast }
  const requested = useRef(new Set());
  const count = items.length;

  // Détails du titre affiché (logo + casting), un seul appel TMDB.
  useEffect(() => {
    const item = items[active];
    if (!item || !apiKey) return;
    const type = typeOf(item);
    const key = `${type}_${item.id}`;
    if (requested.current.has(key)) return;
    requested.current.add(key);
    tmdbFetch(
      `/${type}/${item.id}?append_to_response=credits,images&include_image_language=fr,en,null`,
      apiKey,
    )
      .then((d) => {
        const logo = (d.images?.logos || [])[0]?.file_path || null;
        const cast = (d.credits?.cast || [])
          .slice(0, 3)
          .map((c) => ({ name: c.name, photo: c.profile_path }));
        setExtra((prev) => ({ ...prev, [key]: { logo, cast } }));
      })
      .catch(() => {});
  }, [active, items, apiKey]);

  const next = useCallback(
    () => setActive((i) => (count ? (i + 1) % count : 0)),
    [count],
  );

  useEffect(() => {
    if (paused || count < 2 || !tweaks.heroAuto) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (!document.hidden) next();
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [paused, count, next, active, tweaks.heroAuto, ROTATE_MS]);

  if (!count || !tweaks.heroEnabled) return null;
  const item = items[active] || items[0];
  const type = typeOf(item);
  const info = extra[`${type}_${item.id}`] || {};
  const title = item.title || item.name || "";
  const year = (item.release_date || item.first_air_date || "").slice(0, 4);
  const genres = (item.genre_ids || [])
    .map((id) => GENRES[id])
    .filter(Boolean)
    .slice(0, 2);
  const meta = [type === "tv" ? "Série" : "Film", year, ...genres].filter(Boolean);

  return (
    <section
      className="au-hero"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      aria-roledescription="carrousel"
      aria-label="À la une"
    >
      {items.map((it, i) => (
        <div
          key={`${typeOf(it)}_${it.id}`}
          className={`au-hero__bg${i === active ? " is-active" : ""}`}
          style={{
            backgroundImage: Math.abs(i - active) <= 1 || (i === 0 && active === count - 1) || (active === 0 && i === count - 1)
              ? `url(${imgUrl(it.backdrop_path || it.poster_path, "w1280")})`
              : undefined,
          }}
          aria-hidden="true"
        />
      ))}
      <div className="au-hero__shade" aria-hidden="true" />

      <div className="au-hero__content" key={`${type}_${item.id}`}>
        {info.logo ? (
          <img
            className="au-hero__logo"
            src={imgUrl(info.logo, "w500")}
            alt={title}
            draggable={false}
          />
        ) : (
          <h2 className="au-hero__title">{title}</h2>
        )}
        <div className="au-hero__meta">
          {meta.join(" · ")}
        </div>
        {item.vote_average > 0 && (
          <div className="au-hero__rating">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
            </svg>
            {item.vote_average.toFixed(1)}
          </div>
        )}
        {item.overview && <p className="au-hero__overview">{item.overview}</p>}
        {info.cast?.length > 0 && (
          <div className="au-hero__cast">
            <span className="au-hero__faces">
              {info.cast.map((c) =>
                c.photo ? (
                  <img key={c.name} src={imgUrl(c.photo, "w185")} alt="" draggable={false} />
                ) : (
                  <i key={c.name} />
                ),
              )}
            </span>
            <span>{info.cast.map((c) => c.name).join(", ")}</span>
          </div>
        )}
        <button className="au-hero__cta" onClick={() => onSelect(item)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
          {detailsLabel}
        </button>
      </div>

      {count > 1 && (
        <div className="au-hero__dots" role="tablist" aria-label="Choisir un titre">
          {items.map((it, i) => (
            <button
              key={`${typeOf(it)}_${it.id}`}
              role="tab"
              aria-selected={i === active}
              aria-label={it.title || it.name}
              className={`au-hero__dot${i === active ? " is-active" : ""}`}
              onClick={() => setActive(i)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
