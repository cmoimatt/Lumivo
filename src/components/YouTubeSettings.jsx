import { useEffect, useState } from "react";
import { storage } from "../utils/storage";
import {
  ytWeb,
  getYtApiKey,
  setYtApiKey,
  testApiKey,
  getYtSettings,
  saveYtSettings,
  captionCss,
} from "../utils/youtube";
import { DEFAULT_INVIDIOUS_BASE } from "./TrailerModal";

const Switch = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    className={`au-switch au-switch--lg${checked ? " is-on" : ""}`}
    onClick={() => onChange(!checked)}
  />
);

const Row = ({ title, desc, children }) => (
  <div className="yt-set__row">
    <div className="yt-set__copy">
      <strong>{title}</strong>
      {desc && <span>{desc}</span>}
    </div>
    <div className="yt-set__ctl">{children}</div>
  </div>
);

const Select = ({ value, onChange, options }) => (
  <select className="yt-set__select" value={value} onChange={(e) => onChange(e.target.value)}>
    {options.map(([v, l]) => (
      <option key={v} value={v}>{l}</option>
    ))}
  </select>
);

const LANGS = [["fr", "Français"], ["en", "English"], ["es", "Español"], ["de", "Deutsch"], ["it", "Italiano"], ["pt", "Português"], ["ja", "日本語"]];
const REGIONS = [["FR", "France"], ["BE", "Belgique"], ["CH", "Suisse"], ["CA", "Canada"], ["US", "États-Unis"], ["GB", "Royaume-Uni"], ["ES", "Espagne"], ["DE", "Allemagne"], ["IT", "Italie"], ["JP", "Japon"]];

export default function YouTubeSettings() {
  const [s, setS] = useState(getYtSettings);
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [keyState, setKeyState] = useState(null); // { ok, msg }
  const [busy, setBusy] = useState(false);
  const [instance, setInstance] = useState(storage.get("invidiousBase") || "");

  useEffect(() => {
    getYtApiKey().then(setKey);
  }, []);

  const update = (patch) => setS(saveYtSettings(patch));
  const cap = (patch) => update({ captions: patch });

  const saveKey = async () => {
    setBusy(true);
    setKeyState(null);
    try {
      await setYtApiKey(key);
      if (!key.trim()) {
        setKeyState({ ok: true, msg: "Clé supprimée." });
      } else {
        await testApiKey();
        setKeyState({ ok: true, msg: "Clé enregistrée et valide." });
      }
    } catch (e) {
      setKeyState({ ok: false, msg: `Clé enregistrée, mais : ${e.message}` });
    } finally {
      setBusy(false);
    }
  };

  const saveInstance = (v) => {
    setInstance(v);
    const clean = v.trim().replace(/\/$/, "");
    if (!clean) storage.remove("invidiousBase");
    else if (/^https?:\/\//i.test(clean)) storage.set("invidiousBase", clean);
  };

  const c = s.captions;
  const fontFamily = { sans: "'DM Sans', Arial, sans-serif", serif: "Georgia, serif", mono: "Consolas, monospace" }[c.font];

  const web = s.web;
  const setWeb = (patch) => update({ web: patch });

  return (
    <div className="yt-set">
      <h3 className="yt-set__title">Mon YouTube (ton compte)</h3>
      <div className="yt-set__panel">
        <Row
          title="Bloqueur de pubs"
          desc="Retire les pubs vidéo, celles du fil d'accueil et des suggestions, et passe automatiquement celles qui passeraient quand même. YouTube change régulièrement son fonctionnement : si une pub apparaît, redémarre la page ou signale-le."
        >
          <Switch label="Bloqueur de pubs" checked={web.adblock} onChange={(v) => setWeb({ adblock: v })} />
        </Row>
        <Row title="Masquer les bandeaux et popups Premium" desc="Supprime les invitations à essayer YouTube Premium.">
          <Switch label="Masquer les promos" checked={web.hidePromos} onChange={(v) => setWeb({ hidePromos: v })} />
        </Row>
        <Row title="Masquer les Shorts"><Switch label="Masquer les Shorts" checked={web.hideShorts} onChange={(v) => setWeb({ hideShorts: v })} /></Row>
        <Row title="Masquer les commentaires"><Switch label="Masquer les commentaires" checked={web.hideComments} onChange={(v) => setWeb({ hideComments: v })} /></Row>
        <Row title="Masquer les suggestions à côté de la vidéo"><Switch label="Masquer les suggestions" checked={web.hideSidebar} onChange={(v) => setWeb({ hideSidebar: v })} /></Row>
        <Row title="Continuer la lecture en arrière-plan" desc="Quand tu quittes la page YouTube, la vidéo continue (son) au lieu de se mettre en pause.">
          <Switch label="Lecture en arrière-plan" checked={web.bgPlay} onChange={(v) => setWeb({ bgPlay: v })} />
        </Row>
        <Row title="Compte Google" desc="La connexion se fait sur la page « Mon YouTube » et reste enregistrée dans Lumivo.">
          <div className="yt-set__keybox">
            <button type="button" onClick={() => ytWeb.logout()}>Se déconnecter</button>
          </div>
        </Row>
        <p className="yt-set__note">
          Si Google refuse la connexion (« navigateur non sécurisé »), l'onglet Recherche reste disponible avec une clé API.
        </p>
      </div>

      <h3 className="yt-set__title">Recherche (API YouTube)</h3>
      <div className="yt-set__panel">
        <Row
          title="Clé API YouTube Data v3"
          desc="Gratuite : crée-la sur console.cloud.google.com (nouveau projet › activer « YouTube Data API v3 » › Identifiants › Clé API). Elle est chiffrée sur ton PC."
        >
          <div className="yt-set__keybox">
            <input
              type={showKey ? "text" : "password"}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="AIza…"
              spellCheck={false}
              autoComplete="off"
              aria-label="Clé API YouTube"
            />
            <button type="button" onClick={() => setShowKey((v) => !v)}>{showKey ? "Masquer" : "Afficher"}</button>
            <button type="button" className="is-primary" onClick={saveKey} disabled={busy}>
              {busy ? "Test…" : "Enregistrer"}
            </button>
          </div>
        </Row>
        {keyState && (
          <p className={`yt-set__note ${keyState.ok ? "is-ok" : "is-err"}`} role="status">{keyState.msg}</p>
        )}
        <Row title="Région des résultats">
          <Select value={s.region} onChange={(v) => update({ region: v })} options={REGIONS} />
        </Row>
        <Row title="Langue préférée">
          <Select value={s.language} onChange={(v) => update({ language: v })} options={LANGS} />
        </Row>
        <Row title="Filtre de contenu" desc="Recherche sécurisée de YouTube.">
          <Select value={s.safeSearch} onChange={(v) => update({ safeSearch: v })} options={[["none", "Désactivé"], ["moderate", "Modéré"], ["strict", "Strict"]]} />
        </Row>
        <Row title="Résultats par page" desc="Chaque recherche consomme 100 unités de ton quota quotidien.">
          <Select value={String(s.perPage)} onChange={(v) => update({ perPage: Number(v) })} options={[["12", "12"], ["24", "24"], ["36", "36"], ["50", "50"]]} />
        </Row>
      </div>

      <h3 className="yt-set__title">Lecture</h3>
      <div className="yt-set__panel">
        <Row title="Lancer automatiquement"><Switch label="Lecture automatique" checked={s.autoplay} onChange={(v) => update({ autoplay: v })} /></Row>
        <Row title="Enchaîner avec la vidéo suivante" desc="Passe au résultat suivant à la fin d'une vidéo."><Switch label="Vidéo suivante automatique" checked={s.autoNext} onChange={(v) => update({ autoNext: v })} /></Row>
        <Row title="Lire en boucle"><Switch label="Boucle" checked={s.loop} onChange={(v) => update({ loop: v })} /></Row>
        <Row title="Vitesse de lecture">
          <Select value={String(s.speed)} onChange={(v) => update({ speed: Number(v) })} options={[["0.75", "0,75×"], ["1", "Normale"], ["1.25", "1,25×"], ["1.5", "1,5×"], ["2", "2×"]]} />
        </Row>
        <Row title="Instance Invidious" desc="Serveur utilisé pour lire les vidéos. Si une instance est en panne, l'app essaie les suivantes.">
          <input className="yt-set__text" value={instance} onChange={(e) => saveInstance(e.target.value)} placeholder={DEFAULT_INVIDIOUS_BASE} spellCheck={false} aria-label="Instance Invidious" />
        </Row>
      </div>

      <h3 className="yt-set__title">Sous-titres</h3>
      <div className="yt-set__panel">
        <Row title="Activer par défaut" desc="Affiche les sous-titres quand la vidéo en propose dans la langue choisie."><Switch label="Sous-titres par défaut" checked={c.enabled} onChange={(v) => cap({ enabled: v })} /></Row>
        <Row title="Langue"><Select value={c.lang} onChange={(v) => cap({ lang: v })} options={LANGS} /></Row>
        <Row title="Taille" desc={`${c.size} px`}>
          <input type="range" min="14" max="44" value={c.size} onChange={(e) => cap({ size: Number(e.target.value) })} aria-label="Taille des sous-titres" />
        </Row>
        <Row title="Couleur du texte"><input type="color" value={c.color} onChange={(e) => cap({ color: e.target.value })} aria-label="Couleur du texte" /></Row>
        <Row title="Opacité du fond" desc={`${c.bg} %`}>
          <input type="range" min="0" max="100" step="5" value={c.bg} onChange={(e) => cap({ bg: Number(e.target.value) })} aria-label="Opacité du fond" />
        </Row>
        <Row title="Police"><Select value={c.font} onChange={(v) => cap({ font: v })} options={[["sans", "Sans-serif"], ["serif", "Serif"], ["mono", "Monospace"]]} /></Row>
        <div className="yt-set__preview" aria-label="Aperçu des sous-titres">
          <span style={{ color: c.color, background: `rgba(0,0,0,${c.bg / 100})`, fontSize: c.size, fontFamily }}>
            Voici l'aperçu de tes sous-titres.
          </span>
        </div>
        <p className="yt-set__note">
          L'apparence s'applique pendant la lecture ; selon l'instance Invidious utilisée, certains détails peuvent légèrement varier.
        </p>
      </div>
    </div>
  );
}
