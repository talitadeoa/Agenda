interface PanelGreetingArtProps {
  night: boolean;
}

/**
 * Ilustração decorativa do cartão de saudação: sol/lua no horizonte, colinas
 * suaves, estrelas e pássaros. Tudo em SVG com cores vindas de tokens do tema
 * (nenhuma cor fixa) e sem capturar toque/clique.
 */
export function PanelGreetingArt({ night }: PanelGreetingArtProps) {
  return (
    <div
      className="panel-greeting-art"
      data-time={night ? "night" : "day"}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 420 190"
        preserveAspectRatio="xMaxYMax slice"
        focusable="false"
      >
        <circle
          className="panel-greeting-art-halo-soft"
          cx="338"
          cy="50"
          r="78"
        />
        <circle
          className="panel-greeting-art-halo"
          cx="338"
          cy="50"
          r="50"
        />
        <circle
          className="panel-greeting-art-ring panel-greeting-art-ring--outer"
          cx="338"
          cy="50"
          r="88"
        />
        <circle
          className="panel-greeting-art-ring"
          cx="338"
          cy="50"
          r="60"
        />
        <circle
          className="panel-greeting-art-sun"
          cx="338"
          cy="50"
          r="27"
        />
        <circle
          className="panel-greeting-art-sun-shine"
          cx="329"
          cy="41"
          r="9"
        />

        <g className="panel-greeting-art-stars">
          <circle className="panel-greeting-art-star" cx="84" cy="36" r="1.6" />
          <circle className="panel-greeting-art-star" cx="126" cy="62" r="1.1" />
          <circle className="panel-greeting-art-star" cx="172" cy="30" r="1.4" />
          <circle className="panel-greeting-art-star" cx="220" cy="52" r="1" />
          <circle className="panel-greeting-art-star" cx="254" cy="84" r="1.2" />
          <circle className="panel-greeting-art-star" cx="302" cy="18" r="1.3" />
          <circle className="panel-greeting-art-star" cx="384" cy="28" r="1.2" />
          <circle className="panel-greeting-art-star" cx="396" cy="98" r="1.5" />
          <circle className="panel-greeting-art-star" cx="148" cy="88" r="0.9" />
          <path
            className="panel-greeting-art-star panel-greeting-art-star--sparkle"
            d="M194 66l2.2 6.2 6.2 2.2-6.2 2.2-2.2 6.2-2.2-6.2-6.2-2.2 6.2-2.2z"
          />
        </g>

        <g className="panel-greeting-art-birds">
          <path
            className="panel-greeting-art-bird"
            d="M242 66q7-6 14 0q7-6 14 0"
          />
          <path
            className="panel-greeting-art-bird"
            d="M274 50q6-5 12 0q6-5 12 0"
          />
        </g>

        <path
          className="panel-greeting-art-hill panel-greeting-art-hill--far"
          d="M0 130C54 104 98 112 150 120c54 8 94-24 148-18 40 4 86 20 122 28v60H0z"
        />
        <path
          className="panel-greeting-art-hill panel-greeting-art-hill--mid"
          d="M0 150c60-20 112-12 172-6 60 6 100-20 156-14 38 4 68 14 92 20v40H0z"
        />
        <path
          className="panel-greeting-art-hill panel-greeting-art-hill--near"
          d="M0 170c52-12 102-8 156-2 60 8 108-10 162-8 42 2 76 8 102 12v18H0z"
        />
      </svg>
    </div>
  );
}
