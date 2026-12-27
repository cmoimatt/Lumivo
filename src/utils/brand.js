// Nom et identité de l'app : tout vient de aurales.config.json
// (le nom du fichier est conservé pour que les mises à jour existantes continuent de marcher).
import config from "../../aurales.config.json";

export const APP_NAME = config.appName || "Lumivo";
export const APP_NAME_UPPER = APP_NAME.toUpperCase();
export const APP_TAGLINE = config.tagline || "";
export const REPO_URL = `https://github.com/${config.githubRepo}`;
export const REPO_CONFIGURED = !/VOTRE/i.test(config.githubRepo || "VOTRE");
