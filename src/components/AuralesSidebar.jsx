import { useCallback, useEffect, useRef, useState } from "react";
import { storage, STORAGE_KEYS } from "../utils/storage";
import { LOGO_URL } from "../utils/assets";
import { APP_NAME } from "../utils/brand";
import pkg from "../../package.json";

// ── Icônes ───────────────────────────────────────────────────────────────────
const Svg = ({ children, strokeWidth = 2 }) => (
  <svg
    className="au-ico"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const ICONS = {
  home: (
    <Svg>
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </Svg>
  ),
  search: (
    <Svg>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </Svg>
  ),
  discover: (
    <Svg>
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
    </Svg>
  ),
  youtube: (
    <Svg>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9.5 5 2.5-5 2.5z" />
    </Svg>
  ),
  movies: (
    <Svg>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
    </Svg>
  ),
  series: (
    <Svg>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="m8.5 2.5 3.5 3.5 3.5-3.5M8 21h8" />
    </Svg>
  ),
  collections: (
    <Svg>
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />
    </Svg>
  ),
  history: (
    <Svg>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </Svg>
  ),
  downloads: (
    <Svg>
      <path d="M12 3v12M7 10l5 5 5-5M4 20h16" />
    </Svg>
  ),
  settings: (
    <Svg>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Svg>
  ),
  back: (
    <Svg strokeWidth={2.4}>
      <path d="M15 5.5 8.5 12l6.5 6.5" />
    </Svg>
  ),
  pin: (
    <svg className="au-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
    </svg>
  ),
  unpin: (
    <Svg>
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </Svg>
  ),
  chevron: (
    <Svg strokeWidth={2.5}>
      <path d="m10 6 6 6-6 6" />
    </Svg>
  ),
  discord: (
    <Svg>
      <path d="M6 11h4M8 9v4M15 12h.01M18 10h.01M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258A4 4 0 0 0 17.32 5z" />
    </Svg>
  ),
};

// `kind: "action"` ouvre la recherche au lieu de changer de page.
const ITEMS = [
  { id: "home", label: "Accueil" },
  { id: "search", label: "Rechercher", kind: "action" },
  { id: "discover", label: "Découvrir" },
  { id: "youtube", label: "YouTube" },
  { id: "movies", label: "Films" },
  { id: "series", label: "Séries & animés" },
  { id: "collections", label: "Collection" },
  { id: "history", label: "Bibliothèque" },
  { id: "downloads", label: "Téléchargements" },
  { id: "settings", label: "Paramètres" },
];

const PINNED_KEY = "sidebarPinned";
const readRpc = () => !!storage.get(STORAGE_KEYS.DISCORD_RPC_ENABLED);

export default function AuralesSidebar({
  page,
  onNavigate,
  onSearch,
  onBack,
  canGoBack = false,
  activeDownloads = 0,
}) {
  const [pinned, setPinned] = useState(() => storage.get(PINNED_KEY) === true);
  const [hovered, setHovered] = useState(false);
  const [manuallyOpened, setManuallyOpened] = useState(false);
  const [rpcOn, setRpcOn] = useState(readRpc);
  const hideTimer = useRef(null);

  const active =
    page === "movie" ? "movies" : page === "tv" ? "series" : page;
  const activeItem = ITEMS.find((i) => i.id === active) || ITEMS[0];

  // Le contenu se décale quand la barre est épinglée (voir global.css).
  useEffect(() => {
    const root = document.documentElement;
    if (pinned) root.setAttribute("data-nav-pinned", "");
    else root.removeAttribute("data-nav-pinned");
    return () => root.removeAttribute("data-nav-pinned");
  }, [pinned]);

  useEffect(() => {
    const h = (e) => setPinned(!!e.detail);
    window.addEventListener("aurales:sidebar-pinned", h);
    return () => window.removeEventListener("aurales:sidebar-pinned", h);
  }, []);

  useEffect(() => {
    const sync = () => setRpcOn(readRpc());
    window.addEventListener("aurales:discord-rpc-settings-changed", sync);
    return () =>
      window.removeEventListener("aurales:discord-rpc-settings-changed", sync);
  }, []);

  const enter = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
    setHovered(true);
  }, []);
  const leave = useCallback(() => {
    if (manuallyOpened) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setHovered(false), 400);
  }, [manuallyOpened]);

  useEffect(() => () => hideTimer.current && clearTimeout(hideTimer.current), []);

  useEffect(() => {
    if (!manuallyOpened) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setManuallyOpened(false);
        setHovered(false);
      }
    };
    const onDown = (e) => {
      if (!e.target.closest?.(".app-sidebar")) {
        setManuallyOpened(false);
        setHovered(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [manuallyOpened]);

  const close = () => {
    setManuallyOpened(false);
    setHovered(false);
  };

  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    storage.set(PINNED_KEY, next);
    close();
  };

  const toggleRpc = () => {
    const next = !rpcOn;
    storage.set(STORAGE_KEYS.DISCORD_RPC_ENABLED, next);
    setRpcOn(next);
    // App.jsx relit les réglages et (dé)connecte le RPC.
    window.dispatchEvent(new CustomEvent("aurales:discord-rpc-settings-changed"));
  };

  const visible = pinned || hovered || manuallyOpened;
  const collapsedWidth = Math.min(
    14.5,
    Math.max(7.6, 5.2 + activeItem.label.length * 0.62),
  );

  const handleItem = (item) => {
    if (!pinned) close();
    if (item.kind === "action") onSearch?.();
    else onNavigate(item.id);
  };

  return (
    <aside
      className={`app-sidebar app-sidebar--glass ${pinned ? "app-sidebar--pinned" : "app-sidebar--floating"}`}
      data-expanded={visible || undefined}
      data-pinned={pinned || undefined}
      style={!pinned ? { "--sidebar-collapsed-width": `${collapsedWidth}rem` } : undefined}
      onPointerEnter={(e) => {
        if (!pinned && e.pointerType !== "touch") enter();
      }}
      onPointerLeave={(e) => {
        if (!pinned && e.pointerType !== "touch") leave();
      }}
    >
      {!pinned && (
        <button
          type="button"
          className="app-sidebar__collapsed-trigger"
          onClick={() => {
            setManuallyOpened(true);
            enter();
          }}
          aria-label={`Ouvrir la navigation, page actuelle : ${activeItem.label}`}
          aria-expanded={visible}
          tabIndex={visible ? -1 : 0}
        >
          <span className="app-sidebar__trigger-chevron">{ICONS.chevron}</span>
          {ICONS[activeItem.id]}
          <span>{activeItem.label}</span>
        </button>
      )}

      <div className="app-sidebar__header">
        <button
          type="button"
          className="app-sidebar__brand"
          onClick={() => handleItem({ id: "home" })}
          aria-label={`${APP_NAME}, accueil`}
        >
          <img src={LOGO_URL} alt="" draggable={false} />
          <span>{APP_NAME}</span>
        </button>
        <button
          type="button"
          className="app-sidebar__icon-btn"
          onClick={onBack}
          disabled={!canGoBack}
          title="Retour (Ctrl+Z)"
          aria-label="Retour"
        >
          {ICONS.back}
        </button>
        <button
          type="button"
          className="app-sidebar__icon-btn"
          onClick={togglePin}
          title={pinned ? "Masquer automatiquement" : "Épingler la barre"}
          aria-label={pinned ? "Masquer automatiquement la barre" : "Épingler la barre"}
        >
          {pinned ? ICONS.unpin : ICONS.pin}
        </button>
      </div>

      <nav
        className="app-sidebar__nav"
        aria-hidden={!visible}
        aria-label="Navigation principale"
      >
        {ITEMS.map((item, index) => {
          const isActive = item.kind !== "action" && active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`app-sidebar__item${isActive ? " is-active" : ""}`}
              style={{ "--sidebar-item-index": index }}
              onClick={() => handleItem(item)}
              tabIndex={visible ? 0 : -1}
              aria-current={isActive ? "page" : undefined}
            >
              {ICONS[item.id]}
              <span className="app-sidebar__label">{item.label}</span>
              {item.id === "downloads" && activeDownloads > 0 && (
                <span className="app-sidebar__badge">{activeDownloads}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="app-sidebar__footer" aria-hidden={!visible}>
        <button
          type="button"
          role="switch"
          aria-checked={rpcOn}
          className="app-sidebar__rpc"
          onClick={toggleRpc}
          tabIndex={visible ? 0 : -1}
        >
          {ICONS.discord}
          <span className="app-sidebar__rpc-copy">
            <span>Discord RPC</span>
            <small>{rpcOn ? "Activé" : "Désactivé"}</small>
          </span>
          <span className={`au-switch${rpcOn ? " is-on" : ""}`} aria-hidden="true" />
        </button>
        <div className="app-sidebar__version">{APP_NAME} v{pkg.version}</div>
      </div>
    </aside>
  );
}
