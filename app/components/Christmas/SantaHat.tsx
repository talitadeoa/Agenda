/**
 * Gorrinho de Papai Noel chapado, no estilo da referência: cúpula vermelha,
 * barra branca arredondada e pompom à direita. Escala junto com o avatar.
 * As cores vêm dos tokens sazonais de `app/styles/themes.css`.
 */
export function SantaHat() {
  return (
    <span className="christmas-santa-hat" aria-hidden="true">
      <svg viewBox="0 0 153 60" focusable="false">
        <path
          d="M25 34A52 34 0 0 1 129 34Z"
          fill="var(--color-christmas-red)"
        />
        <rect
          x="13"
          y="33"
          width="97"
          height="25"
          rx="12.5"
          fill="var(--color-christmas-white)"
        />
        <circle
          cx="138.5"
          cy="35.5"
          r="13.5"
          fill="var(--color-christmas-white)"
        />
      </svg>
    </span>
  );
}
