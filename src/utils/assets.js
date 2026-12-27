// Les fichiers de /public sont servis relativement à index.html dans l'app
// empaquetée (file://) : un chemin « /logo.svg » pointerait vers la racine du disque.
export const LOGO_URL = `${import.meta.env.BASE_URL}logo.svg`;
