import { useState } from "react";
import { getUiTweaks, saveUiTweaks, resetUiTweaks, UI_DEFAULTS } from "../utils/uiTweaks";

const Switch = ({ checked, onChange, label }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label}
    className={`au-switch au-switch--lg${checked ? " is-on" : ""}`} onClick={() => onChange(!checked)} />
);
const Row = ({ title, desc, children }) => (
  <div className="yt-set__row">
    <div className="yt-set__copy"><strong>{title}</strong>{desc && <span>{desc}</span>}</div>
    <div className="yt-set__ctl">{children}</div>
  </div>
);
const Slider = ({ value, min, max, step = 1, unit = "", onChange, label }) => (
  <div className="yt-set__slider">
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
      onChange={(e) => onChange(Number(e.target.value))} />
    <output>{value}{unit}</output>
  </div>
);

export default function AppearanceSettings() {
  const [t, setT] = useState(getUiTweaks);
  const up = (patch) => setT(saveUiTweaks(patch));

  return (
    <div className="yt-set">
      <h3 className="yt-set__title">Cartes et affiches</h3>
      <div className="yt-set__panel">
        <Row title="Arrondi des cartes" desc="De carré à très arrondi.">
          <Slider label="Arrondi des cartes" value={t.cardRadius} min={0} max={28} unit=" px" onChange={(v) => up({ cardRadius: v })} />
        </Row>
        <Row title="Taille des affiches" desc="Largeur des affiches dans les rangées de l'accueil.">
          <Slider label="Taille des affiches" value={t.posterWidth} min={120} max={240} step={4} unit=" px" onChange={(v) => up({ posterWidth: v })} />
        </Row>
        <Row title="Police de l'interface">
          <select className="yt-set__select" value={t.font} onChange={(e) => up({ font: e.target.value })} aria-label="Police">
            <option value="dm">DM Sans (par défaut)</option>
            <option value="system">Système (Segoe UI)</option>
            <option value="serif">Serif (Georgia)</option>
          </select>
        </Row>
      </div>

      <h3 className="yt-set__title">Effets</h3>
      <div className="yt-set__panel">
        <Row title="Verre dépoli" desc="Effet de transparence de la barre latérale. Désactive-le sur un PC peu puissant.">
          <Switch label="Verre dépoli" checked={t.glass} onChange={(v) => up({ glass: v })} />
        </Row>
        <Row title="Intensité du flou">
          <Slider label="Intensité du flou" value={t.blur} min={0} max={60} unit=" px" onChange={(v) => up({ blur: v })} />
        </Row>
        <Row title="Lueur d'ambiance" desc="Halo coloré (couleur d'accent) en haut de l'écran. 0 pour une interface toute noire.">
          <Slider label="Lueur d'ambiance" value={t.glow} min={0} max={60} unit=" %" onChange={(v) => up({ glow: v })} />
        </Row>
      </div>

      <h3 className="yt-set__title">Barre latérale</h3>
      <div className="yt-set__panel">
        <Row title="Barre épinglée" desc="Toujours visible à gauche. Sinon elle se replie en pastille et s'ouvre au survol.">
          <Switch label="Barre épinglée" checked={t.sidebarPinned} onChange={(v) => up({ sidebarPinned: v })} />
        </Row>
      </div>

      <h3 className="yt-set__title">Grand bandeau de l'accueil</h3>
      <div className="yt-set__panel">
        <Row title="Afficher le bandeau"><Switch label="Afficher le bandeau" checked={t.heroEnabled} onChange={(v) => up({ heroEnabled: v })} /></Row>
        <Row title="Changer de titre automatiquement"><Switch label="Défilement automatique" checked={t.heroAuto} onChange={(v) => up({ heroAuto: v })} /></Row>
        <Row title="Durée par titre">
          <Slider label="Durée par titre" value={t.heroInterval} min={4} max={20} unit=" s" onChange={(v) => up({ heroInterval: v })} />
        </Row>
        <Row title="Nombre de titres">
          <Slider label="Nombre de titres" value={t.heroCount} min={1} max={8} onChange={(v) => up({ heroCount: v })} />
        </Row>
        <Row title="Arrondi du bandeau">
          <Slider label="Arrondi du bandeau" value={t.heroRadius} min={0} max={44} unit=" px" onChange={(v) => up({ heroRadius: v })} />
        </Row>
      </div>

      <div className="yt-set__actions">
        <button className="btn btn-secondary" onClick={() => setT(resetUiTweaks())}>Rétablir les valeurs par défaut</button>
      </div>
      <p className="yt-set__note">
        Le thème, la couleur d'accent, la taille du texte et les animations se règlent dans « Interface ».
      </p>
    </div>
  );
}
