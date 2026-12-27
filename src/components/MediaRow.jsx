import { useCallback, useEffect, useRef, useState } from "react";
import MediaCard from "./MediaCard";

const Chevron = ({ dir }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir < 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
  </svg>
);

/** Rangée horizontale de cartes avec flèches de défilement. */
export default function MediaRow({
  title,
  items,
  onSelect,
  ratingsMap = {},
  watched,
  onMarkWatched,
  onMarkUnwatched,
}) {
  const trackRef = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setEdge({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update, items]);

  const scrollBy = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  if (!items || items.length === 0) return null;

  return (
    <section className="section au-row">
      <div className="au-row__head">
        <h2 className="au-row__title">{title}</h2>
        <div className="au-row__arrows">
          <button onClick={() => scrollBy(-1)} disabled={edge.start} aria-label="Précédent">
            <Chevron dir={-1} />
          </button>
          <button onClick={() => scrollBy(1)} disabled={edge.end} aria-label="Suivant">
            <Chevron dir={1} />
          </button>
        </div>
      </div>
      <div className="au-row__track" ref={trackRef}>
        {items.map((item) => {
          const type = item.media_type === "tv" ? "tv" : "movie";
          const rd = ratingsMap[`${type}_${item.id}`] || {};
          return (
            <MediaCard
              key={`${type}_${item.id}`}
              item={{ ...item, media_type: type }}
              onClick={() => onSelect(item)}
              progress={0}
              watched={watched}
              onMarkWatched={onMarkWatched}
              onMarkUnwatched={onMarkUnwatched}
              ageRating={rd.cert}
              restricted={rd.restricted}
            />
          );
        })}
      </div>
    </section>
  );
}
