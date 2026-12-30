import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { storage, STORAGE_KEYS } from "../utils/storage";
import { LOGO_URL } from "../utils/assets";
import YouTubeSettings from "../components/YouTubeSettings";
import AppearanceSettings from "../components/AppearanceSettings";
import { APP_NAME } from "../utils/brand";

// La page d'origine (toutes les sections) reste le moteur des sous-pages :
// elle est simplement restreinte à une ou deux sections via la prop `view`.
const SettingsPage = lazy(() => import("./SettingsPage"));

const Ico = ({ children }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const ICONS = {
  discordRpc: (
    <Ico>
      <path d="M6 11h4M8 9v4M15 12h.01M18 10h.01M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258A4 4 0 0 0 17.32 5z" />
    </Ico>
  ),
  appearance: (
    <Ico>
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.3-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H17a4 4 0 0 0 4-4c0-4.4-4-8.1-9-8.1z" />
      <path d="M7.5 11.5h.01M10 7.5h.01M14.5 7.5h.01" />
    </Ico>
  ),
  youtube: (
    <Ico>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9.5 5 2.5-5 2.5z" />
    </Ico>
  ),
  tmdb: (
    <Ico>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 9-9M16 7l3 3M14 9l2 2" />
    </Ico>
  ),
  notifications: (
    <Ico>
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </Ico>
  ),
  interface: (
    <Ico>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
      <circle cx="12" cy="12" r="2.6" />
    </Ico>
  ),
  playback: (
    <Ico>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m10 9.5 5 2.5-5 2.5z" />
    </Ico>
  ),
  content: (
    <Ico>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </Ico>
  ),
  library: (
    <Ico>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </Ico>
  ),
  downloads: (
    <Ico>
      <path d="M12 3v12M7 10l5 5 5-5M4 20h16" />
    </Ico>
  ),
  updates: (
    <Ico>
      <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" />
    </Ico>
  ),
  backup: (
    <Ico>
      <path d="M5 4h11l3 3v13H5z" />
      <path d="M8 4v5h7V4M8 20v-6h8v6" />
    </Ico>
  ),
  storage: (
    <Ico>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </Ico>
  ),
};

// Un nombre de cartes volontairement réduit : l'essentiel, regroupé.
// `group` = clé i18n `settings.groups.<group>.*` utilisée pour le titre/texte.
const HUB = [
  {
    label: "Connexions",
    cards: [
      { id: "discordRpc", group: "discordRpc", view: ["discordRpc"], toggle: true },
      {
        id: "youtube",
        title: "YouTube",
        desc: "Clé API, recherche, lecture et sous-titres personnalisables.",
        custom: "youtube",
      },
      {
        id: "tmdb",
        title: "Clé TMDB",
        desc: "Le jeton qui alimente les catalogues, affiches et fiches.",
        custom: "tmdb",
      },
      { id: "notifications", group: "notifications", view: ["notifications"] },
    ],
  },
  {
    label: "Préférences",
    cards: [
      { id: "interface", group: "interface", view: ["interface"] },
      {
        id: "appearance",
        title: "Apparence avancée",
        desc: "Arrondis, flou, lueur, police, barre latérale et bandeau d'accueil.",
        custom: "appearance",
      },
      { id: "playback", group: "playback", view: ["playback", "subtitles"] },
      { id: "content", group: "content", view: ["content"] },
      { id: "library", group: "library", view: ["library"] },
    ],
  },
  {
    label: "Système",
    cards: [
      { id: "downloads", group: "downloads", view: ["downloads"] },
      { id: "updates", group: "general", view: ["updates"] },
      { id: "backup", group: "backup", view: ["backup"] },
      { id: "storage", group: "storage", view: ["storage"] },
    ],
  },
];

// Textes français des cartes (les sections internes gardent leurs textes d'origine).
const FR = {
  "discordRpc": [
    "Discord Rich Presence",
    "Affiche ce que tu regardes sur ton profil Discord"
  ],
  "notifications": [
    "Notifications",
    "Alertes de bureau pour les téléchargements et les nouveaux épisodes"
  ],
  "interface": [
    "Interface",
    "Page d'accueil, page de démarrage, thème et affichage"
  ],
  "playback": [
    "Lecture et sous-titres",
    "Bandes-annonces, lecture automatique et apparence des sous-titres"
  ],
  "content": [
    "Contrôle parental",
    "Filtrage du contenu selon la classification d'âge"
  ],
  "library": [
    "Bibliothèque",
    "Historique, favoris et affichage de la bibliothèque"
  ],
  "downloads": [
    "Téléchargements",
    "Dossier, qualité et gestion des téléchargements"
  ],
  "updates": [
    "Mises à jour",
    "Recherche automatique des nouvelles versions de l'app"
  ],
  "backup": [
    "Sauvegarde",
    "Exporter et importer tes données"
  ],
  "storage": [
    "Stockage et données",
    "Cache, espace utilisé et réinitialisation"
  ]
};

const ALL_CARDS = HUB.flatMap((g) => g.cards);

function findCardForSection(section) {
  if (!section) return null;
  return (
    ALL_CARDS.find((c) => c.id === section || (c.view && c.view.includes(section))) ||
    null
  );
}

const readRpc = () => !!storage.get(STORAGE_KEYS.DISCORD_RPC_ENABLED);

export default function SettingsHub({ apiKey, onChangeApiKey, initialSection }) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState(() => findCardForSection(initialSection)?.id || null);
  const [rpcOn, setRpcOn] = useState(readRpc);

  useEffect(() => {
    const sync = () => setRpcOn(readRpc());
    window.addEventListener("aurales:discord-rpc-settings-changed", sync);
    return () =>
      window.removeEventListener("aurales:discord-rpc-settings-changed", sync);
  }, []);

  const open = useCallback((id) => {
    setOpenId(id);
    document.querySelector(".main")?.scrollTo({ top: 0 });
  }, []);
  const close = useCallback(() => open(null), [open]);

  useEffect(() => {
    if (!openId) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      const tag = (e.target?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openId, close]);

  const toggleRpc = () => {
    const next = !rpcOn;
    storage.set(STORAGE_KEYS.DISCORD_RPC_ENABLED, next);
    setRpcOn(next);
    window.dispatchEvent(new CustomEvent("aurales:discord-rpc-settings-changed"));
  };

  // Textes de la langue choisie ; si une clé manque, repli sur le français ci-dessous.
  const tr = (key, fallback) => {
    const v = t(key);
    return v && v !== key ? v : fallback;
  };
  const titleOf = (card) =>
    card.title || tr(`settings.groups.${card.group}.title`, FR[card.id]?.[0]);
  const descOf = (card) =>
    card.desc || tr(`settings.groups.${card.group}.subtitle`, FR[card.id]?.[1]);

  const card = ALL_CARDS.find((c) => c.id === openId) || null;

  // ── Sous-page ──────────────────────────────────────────────────────────────
  if (card) {
    return (
      <div className="settings-sub fade-in">
        <div className="settings-sub__head">
          <button className="settings-sub__back" onClick={close}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5.5 8.5 12l6.5 6.5" />
            </svg>
            Paramètres
          </button>
          <h1>{titleOf(card)}</h1>
          <p>{descOf(card)}</p>
        </div>

        {card.custom === "youtube" ? (
          <YouTubeSettings />
        ) : card.custom === "appearance" ? (
          <AppearanceSettings />
        ) : card.custom ? (
          <div className="settings-sub__panel">
            <div className="settings-sub__row">
              <div>
                <strong>Jeton TMDB (Read Access Token)</strong>
                <span>
                  {apiKey
                    ? `${apiKey.slice(0, 6)}••••••••${apiKey.slice(-4)}`
                    : "Aucune clé enregistrée"}
                </span>
              </div>
              <button className="btn btn-secondary" onClick={onChangeApiKey}>
                Changer la clé
              </button>
            </div>
          </div>
        ) : (
          <Suspense fallback={<div className="settings-sub__loading">Chargement…</div>}>
            <SettingsPage
              apiKey={apiKey}
              onChangeApiKey={onChangeApiKey}
              view={card.view}
            />
          </Suspense>
        )}
      </div>
    );
  }

  // ── Accueil des paramètres ─────────────────────────────────────────────────
  return (
    <div className="settings-hub fade-in">
      <section className="settings-hub__identity" aria-labelledby="settings-title">
        <div className="settings-hub__mark" aria-hidden="true">
          <img src={LOGO_URL} alt="" />
        </div>
        <p className="settings-hub__eyebrow">{APP_NAME}</p>
        <h1 id="settings-title">Paramètres</h1>
        <p>Personnalisez l'apparence, la lecture et la présence Discord de {APP_NAME}.</p>
      </section>

      <section className="settings-hub__categories" aria-label="Catégories de paramètres">
        {HUB.map((group) => (
          <div className="settings-hub__group" key={group.label}>
            <p className="settings-hub__group-label">{group.label}</p>
            <div className="settings-hub__cards">
              {group.cards.map((c, index) => (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  className={`settings-hub-card settings-hub-card--tone-${(index + HUB.indexOf(group) * 2) % 6}`}
                  onClick={() => open(c.id)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      open(c.id);
                    }
                  }}
                >
                  <span className="settings-hub-card__icon" aria-hidden="true">
                    {ICONS[c.id]}
                  </span>
                  <span className="settings-hub-card__copy">
                    <span className="settings-hub-card__title">{titleOf(c)}</span>
                    <span className="settings-hub-card__description">
                      {c.toggle ? (rpcOn ? "Activé · " : "Désactivé · ") : ""}
                      {descOf(c)}
                    </span>
                  </span>
                  {c.toggle ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rpcOn}
                      aria-label="Activer Discord Rich Presence"
                      className={`au-switch au-switch--lg${rpcOn ? " is-on" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleRpc();
                      }}
                    />
                  ) : (
                    <svg className="settings-hub-card__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
