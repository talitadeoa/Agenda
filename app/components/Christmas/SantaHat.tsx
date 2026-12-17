/**
 * Gorrinho de Papai Noel desenhado em SVG para escalar junto com o avatar.
 * As cores vêm dos tokens sazonais de `app/styles/themes.css`.
 */
export function SantaHat() {
  return (
    <span className="christmas-santa-hat" aria-hidden="true">
      <svg viewBox="0 0 64 60" focusable="false">
        <path
          className="christmas-santa-hat__cone"
          d="M12 44C14 27 26 11 47 6C43 18 43 30 51 42C38 38 25 39 12 44Z"
          fill="var(--color-christmas-red)"
          stroke="var(--color-christmas-red-deep)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          className="christmas-santa-hat__highlight"
          d="M21 35C23 24 30 15 40 10"
          fill="none"
          stroke="var(--color-christmas-white)"
          strokeLinecap="round"
          strokeWidth="2.4"
          opacity="0.28"
        />
        <path
          className="christmas-santa-hat__brim"
          d="M7 42C20 36 43 37 57 44C56 50 50 54 43 54H19C12 54 8 49 7 42Z"
          fill="var(--color-christmas-white)"
          stroke="var(--color-christmas-red-deep)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <circle
          className="christmas-santa-hat__pom"
          cx="48"
          cy="7"
          r="6.5"
          fill="var(--color-christmas-white)"
          stroke="var(--color-christmas-red-deep)"
          strokeWidth="1.4"
        />
      </svg>
    </span>
  );
}
