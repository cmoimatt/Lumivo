import { imgUrl } from "../utils/api";

/** « Continuer à regarder » : cartes larges avec barre de progression. */
export default function ContinueRow({ title, items, progress, onSelect, filmLabel }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="section au-continue">
      <h2 className="au-row__title">{title}</h2>
      <div className="au-continue__track">
        {items.map((item) => {
          const isTV = item.media_type === "tv";
          const pk = isTV
            ? `tv_${item.id}_s${item.season}e${item.episode}`
            : `movie_${item.id}`;
          const pct = Math.min(100, Math.max(0, progress?.[pk] || 0));
          const img = imgUrl(item.backdrop_path || item.poster_path, "w780");
          const name = item.title || item.name;
          return (
            <button
              key={`${item.media_type}_${item.id}`}
              className="au-continue__card"
              onClick={() => onSelect(item)}
              aria-label={name}
            >
              {img && <img src={img} alt="" loading="lazy" draggable={false} />}
              <span className="au-continue__shade" aria-hidden="true" />
              <span className="au-continue__copy">
                <strong>{name}</strong>
                <span>
                  <em>
                    {isTV && item.season != null ? `S${item.season} E${item.episode}` : filmLabel}
                  </em>
                  {Math.round(pct)} % regardé
                </span>
              </span>
              <span className="au-continue__bar" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
