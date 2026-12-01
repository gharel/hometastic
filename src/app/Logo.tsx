/**
 * Logo de Hometastic (spec 006), d’une seule couleur depuis le 1er décembre 2026 : maison, porte et
 * étincelles blanches sur bleu nuit (perso/socle/icones/hometastic.svg).
 * Toujours la classe `logo` : sans elle, le trait des icônes (`svg { stroke: currentColor }`)
 * dessinait un liseré blanc autour du grand logo en thème sombre.
 */
export function Logo({ classe }: { classe?: string }) {
  return (
    <svg class={classe ? `logo ${classe}` : 'logo'} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#22416a" />
      <path d="M12 33L30 18L48 33V48a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z" fill="#ffffff" />
      <path d="M25 51V41a5 5 0 0 1 10 0V51Z" fill="#22416a" />
      <path d="M48 8L50.2 13.8L56 16L50.2 18.2L48 24L45.8 18.2L40 16L45.8 13.8Z" fill="#ffffff" />
      <path d="M55 25L56 27.6L58.6 28.6L56 29.6L55 32.2L54 29.6L51.4 28.6L54 27.6Z" fill="#ffffff" />
    </svg>
  );
}
