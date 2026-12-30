// ── Personnalisation de l'apparence (en plus des thèmes et couleurs d'accent) ──
// Tout passe par des variables CSS posées sur <html> : application instantanée.
import { storage } from "./storage";

export const UI_DEFAULTS = {
  cardRadius: 14, // px, arrondi des cartes et vignettes
  heroRadius: 28, // px, arrondi du grand bandeau
  posterWidth: 168, // px, largeur des affiches dans les rangées
  glass: true, // verre dépoli (barre latérale)
  blur: 40, // px, intensité du flou
  glow: 22, // %, lueur d'ambiance en haut de l'écran
  font: "dm", // dm | system | serif
  heroEnabled: true,
  heroAuto: true,
  heroInterval: 9, // secondes
  heroCount: 6, // nombre de titres dans le bandeau
  sidebarPinned: false,
};

const FONTS = {
  dm: `"DM Sans", system-ui, sans-serif`,
  system: `"Segoe UI", system-ui, -apple-system, Roboto, sans-serif`,
  serif: `Georgia, "Times New Roman", serif`,
};

export function getUiTweaks() {
  return {
    ...UI_DEFAULTS,
    ...(storage.get("uiTweaks") || {}),
    sidebarPinned: storage.get("sidebarPinned") === true,
  };
}

export function applyUiTweaks(t = getUiTweaks()) {
  const root = document.documentElement;
  const set = (k, v) => root.style.setProperty(k, v);
  set("--au-card-radius", `${t.cardRadius}px`);
  set("--au-hero-radius", `${t.heroRadius}px`);
  set("--au-poster-w", `${t.posterWidth}px`);
  set("--au-blur", `${t.blur}px`);
  set("--au-glow", String(t.glow / 100));
  set("--au-font", FONTS[t.font] || FONTS.dm);
  root.setAttribute("data-glass", t.glass ? "on" : "off");
}

export function saveUiTweaks(patch) {
  const { sidebarPinned, ...rest } = patch;
  if (Object.keys(rest).length) {
    const cur = storage.get("uiTweaks") || {};
    storage.set("uiTweaks", { ...cur, ...rest });
  }
  if (sidebarPinned !== undefined) {
    storage.set("sidebarPinned", !!sidebarPinned);
    window.dispatchEvent(new CustomEvent("aurales:sidebar-pinned", { detail: !!sidebarPinned }));
  }
  const next = getUiTweaks();
  applyUiTweaks(next);
  window.dispatchEvent(new CustomEvent("aurales:ui-tweaks-changed"));
  return next;
}

export function resetUiTweaks() {
  storage.remove("uiTweaks");
  return saveUiTweaks({ sidebarPinned: false });
}
