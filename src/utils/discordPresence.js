// ── Discord Rich Presence (renderer side) ──────────────────────────────────
// Builds the small activity payload from whatever the user is currently
// looking at and forwards it to the main process (src/ipc/discordRpc.js).

import { storage, STORAGE_KEYS, isElectron } from "./storage";
import { APP_NAME, APP_NAME_UPPER, REPO_URL, REPO_CONFIGURED } from "./brand";

// Small badge shown as the "small_image" next to the cover. Served from the app's own
// GitHub repo (public/app-logo.png); absent until the repo is set in aurales.config.json.
const APP_ICON_URL = REPO_CONFIGURED
  ? `${REPO_URL.replace("https://github.com", "https://raw.githubusercontent.com")}/HEAD/public/app-logo.png`
  : undefined;
const GITHUB_URL = REPO_URL;

export function readDiscordRpcSettings() {
  return {
    enabled: !!storage.get(STORAGE_KEYS.DISCORD_RPC_ENABLED),
    showCover: storage.get(STORAGE_KEYS.DISCORD_RPC_SHOW_COVER) !== false,
    showTimestamp:
      storage.get(STORAGE_KEYS.DISCORD_RPC_SHOW_TIMESTAMP) !== false,
    showButton: storage.get(STORAGE_KEYS.DISCORD_RPC_SHOW_BUTTON) !== false,
  };
}

/** Push the enabled/disabled state to the main process (connects/disconnects). */
export function applyDiscordRpcEnabled(enabled) {
  if (!isElectron || !window.electron?.discordRpcSetEnabled) return;
  window.electron.discordRpcSetEnabled(!!enabled);
}

function baseAssets(posterUrl, settings) {
  const assets = {};
  if (settings.showCover && posterUrl) {
    assets.large_image = posterUrl;
    assets.small_image = APP_ICON_URL;
    assets.small_text = APP_NAME;
  } else {
    assets.large_image = APP_ICON_URL;
  }
  return assets;
}

function buttons(settings) {
  return settings.showButton && REPO_CONFIGURED
    ? [{ label: `Discover ${APP_NAME}`, url: GITHUB_URL }]
    : undefined;
}

/**
 * @param {object} info
 *   info.title        - movie/show title
 *   info.subtitle     - e.g. "Film" or "S2 · E5"
 *   info.posterUrl    - full https poster URL (imgUrl(...) result) or null
 *   info.startedAt    - ms epoch timestamp the item was opened
 */
export function sendWatchingActivity(info, settings) {
  if (!isElectron || !window.electron?.discordRpcUpdateActivity) return;
  if (!settings.enabled) return;

  const activity = {
    type: 3, // "Watching"
    details: info.title?.slice(0, 128) || APP_NAME,
    state: (info.subtitle || APP_NAME).slice(0, 128),
    assets: {
      ...baseAssets(info.posterUrl, settings),
      large_text: info.title?.slice(0, 128) || APP_NAME,
    },
  };
  if (settings.showTimestamp && info.startedAt && !info.paused) {
    // Discord timestamps are Unix seconds, not JavaScript milliseconds.
    // startedAt is recalculated from the actual media position on every sample.
    const start = Math.floor(info.startedAt / 1000);
    const durationMinutes = Number(info.durationMinutes || 0);
    activity.timestamps = { start };
    if (Number.isFinite(durationMinutes) && durationMinutes > 0) {
      activity.timestamps.end = start + Math.round(durationMinutes * 60);
    }
  }
  const btns = buttons(settings);
  if (btns) activity.buttons = btns;

  window.electron.discordRpcUpdateActivity(activity);
}

// Where the user is in the app → short line shown under "Parcourt <app>".
const PAGE_LABELS = {
  home: "Accueil",
  discover: "Découvrir",
  youtube: "YouTube",
  movies: "Films",
  series: "Séries & animés",
  collections: "Sa collection",
  history: "Sa bibliothèque",
  downloads: "Téléchargements",
  settings: "Paramètres",
};

// Shown as elapsed time while browsing; fixed for the whole app session.
const SESSION_START_S = Math.floor(Date.now() / 1000);

export function sendIdleActivity(settings, page) {
  if (!isElectron || !window.electron?.discordRpcUpdateActivity) return;
  if (!settings.enabled) return;

  const activity = {
    type: 3,
    details: `Parcourt ${APP_NAME}`,
    assets: { large_image: APP_ICON_URL, large_text: APP_NAME },
  };
  const label = PAGE_LABELS[page];
  if (label) activity.state = label;
  if (settings.showTimestamp) activity.timestamps = { start: SESSION_START_S };
  const btns = buttons(settings);
  if (btns) activity.buttons = btns;

  window.electron.discordRpcUpdateActivity(activity);
}

export function clearActivity() {
  if (!isElectron || !window.electron?.discordRpcUpdateActivity) return;
  window.electron.discordRpcUpdateActivity(null);
}
