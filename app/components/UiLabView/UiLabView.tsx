import { useEffect, useState, type PointerEvent } from "react";
import { Link } from "react-router";
import { useTheme } from "@features/settings";
import { DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME } from "@shared/constants";

const SOURCES = {
  glassSurface: "https://www.reactbits.dev/components/glass-surface",
  specularButton: "https://www.reactbits.dev/components/specular-button",
  glassIcons: "https://www.reactbits.dev/components/glass-icons",
  glareHover: "https://www.reactbits.dev/animations/glare-hover",
  haloCard: "https://www.cult-ui.com/docs/components/halo-card",
  haloButton: "https://www.cult-ui.com/docs/components/halo-button",
  haloInput: "https://www.cult-ui.com/docs/components/halo-input",
  haloSegmented: "https://www.cult-ui.com/docs/components/halo-segmented",
  distortedGlass: "https://www.cult-ui.com/docs/components/distorted-glass",
  edgeBlur: "https://www.cult-ui.com/docs/components/edge-blur",
  flutedGlass: "https://www.cult-ui.com/docs/components/fluted-glass",
  borderBeam: "https://libraries.dev/beam",
  liquidButton: "https://animate-ui.com/docs/primitives/animate-ui/liquid-button",
  metal: "https://libraries.dev/metal",
} as const;

function handleSpecularPointerMove(event: PointerEvent<HTMLButtonElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 100;
  event.currentTarget.style.setProperty("--lab-spec-x", `${x}%`);
  event.currentTarget.style.setProperty("--lab-spec-y", `${y}%`);
}

function handleSpecularPointerLeave(event: PointerEvent<HTMLButtonElement>) {
  event.currentTarget.style.removeProperty("--lab-spec-x");
  event.currentTarget.style.removeProperty("--lab-spec-y");
}

function SourceLink({ href }: { href: string }) {
  return (
    <a
      className="ui-lab-source"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      ver original
    </a>
  );
}

function LabIcon({ name }: { name: "calendar" | "moon" | "check" | "page" }) {
  if (name === "calendar") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="6" width="16" height="14" rx="3" />
        <path d="M8 4v4M16 4v4M4 11h16" />
      </svg>
    );
  }
  if (name === "moon") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5Z" />
      </svg>
    );
  }
  if (name === "check") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4h7l4 4v12H7z" />
      <path d="M14 4v4h4M10 13h5M10 16.5h5" />
    </svg>
  );
}

const STRIP_DAYS = [
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
  "domingo",
];

function LabStripDays() {
  return (
    <div className="lab-strip-days" aria-hidden="true">
      {STRIP_DAYS.map((day) => (
        <span key={day}>{day}</span>
      ))}
    </div>
  );
}

export function UiLabView() {
  const { theme, lightTheme, darkTheme } = useTheme();
  const [previewTone, setPreviewTone] = useState<"light" | "dark" | null>(null);
  const [segment, setSegment] = useState<"lista" | "time">("lista");
  const [inputValue, setInputValue] = useState("");

  const previewTheme =
    previewTone === "light"
      ? (lightTheme ?? DEFAULT_LIGHT_THEME)
      : previewTone === "dark"
        ? (darkTheme ?? DEFAULT_DARK_THEME)
        : null;

  useEffect(() => {
    if (!previewTheme) return;
    const root = document.documentElement;
    root.setAttribute("data-theme", previewTheme);
    return () => {
      root.setAttribute("data-theme", theme);
    };
  }, [previewTheme, theme]);

  return (
    <main className="ui-lab">
      <div className="ui-lab-inner">
        <svg className="ui-lab-svg-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id="ui-lab-distort">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.012 0.028"
              numOctaves="2"
              seed="7"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="18"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <header className="ui-lab-header">
        <div>
          <p className="ui-lab-eyebrow">Laboratório de UI</p>
          <h1 className="ui-lab-title">Vidro fosco &amp; discreto</h1>
          <p className="ui-lab-subtitle">
            Comparação dos efeitos adaptados aos tokens do tema. Nada de
            refração forte: só brilho de borda, rim suave e profundidade
            controlada — em claro e escuro.
          </p>
        </div>
        <div className="ui-lab-actions">
          <span className="ui-lab-theme-chip">
            Tema: {previewTheme ?? theme}
          </span>
          <button
            type="button"
            className={`lab-btn ui-lab-tone-btn${
              previewTone === "light" ? " is-active" : ""
            }`}
            aria-pressed={previewTone === "light"}
            onClick={() =>
              setPreviewTone((current) =>
                current === "light" ? null : "light",
              )
            }
          >
            Claro
          </button>
          <button
            type="button"
            className={`lab-btn ui-lab-tone-btn${
              previewTone === "dark" ? " is-active" : ""
            }`}
            aria-pressed={previewTone === "dark"}
            onClick={() =>
              setPreviewTone((current) => (current === "dark" ? null : "dark"))
            }
          >
            Escuro
          </button>
          <Link className="ui-lab-back" to="/painel">
            Voltar ao painel
          </Link>
        </div>
      </header>

      <section className="ui-lab-section">
        <header className="ui-lab-section-head">
          <h2>1. Superfícies de vidro</h2>
          <p>
            Mesmo fundo atrás de todos os cartões para ver a diferença de blur,
            brilho interno e borda.
          </p>
        </header>

        <div className="ui-lab-stage">
          <article className="lab-card lab-card--base">
            <span className="ui-lab-tag">referência atual</span>
            <h3>Vidro base</h3>
            <p>
              Receita que o app já usa: blur do tema, borda branca e brilho
              interno.
            </p>
            <span className="ui-lab-card-meta">agenda · glass.css</span>
          </article>

          <article className="lab-card lab-card--frost">
            <span className="ui-lab-tag">React Bits · adaptado</span>
            <h3>Glass Surface fosco</h3>
            <p>
              Blur mais profundo, brilho especular no topo e aro interno mais
              luminoso, sem canvas nem refração.
            </p>
            <SourceLink href={SOURCES.glassSurface} />
          </article>

          <article className="lab-card lab-card--halo" tabIndex={0}>
            <span className="ui-lab-tag">Cult UI · adaptado</span>
            <h3>Halo Card</h3>
            <p>
              Superfície fosca com rim em gradiente que acende no hover e no
              foco.
            </p>
            <SourceLink href={SOURCES.haloCard} />
          </article>

          <article className="lab-card lab-card--beam">
            <span className="ui-lab-tag">Libraries.dev · adaptado</span>
            <h3>Border Beam discreto</h3>
            <p>
              Feixe lento e de baixa opacidade correndo na borda. Fácil de
              desligar em reduced-motion.
            </p>
            <SourceLink href={SOURCES.borderBeam} />
          </article>
        </div>
      </section>

      <section className="ui-lab-section">
        <header className="ui-lab-section-head">
          <h2>2. Faixas de vidro</h2>
          <p>
            Cada opção isolada sobre o mesmo fundo colorido: vidro base, blur
            progressivo nas bordas, distorção e canelado.
          </p>
        </header>

        <div className="ui-lab-demo-grid">
          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Vidro base</h3>
              <span className="ui-lab-tag">referência atual</span>
            </div>
            <div className="lab-strip lab-strip--base">
              <LabStripDays />
              <div className="lab-strip-glass" aria-hidden="true" />
            </div>
            <p className="ui-lab-hint">
              Receita atual do app: blur do tema, borda clara e brilho interno.
            </p>
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Edge Blur</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="lab-strip lab-strip--edge">
              <LabStripDays />
              <div
                className="lab-strip-edge lab-strip-edge--top"
                aria-hidden="true"
              />
              <div
                className="lab-strip-edge lab-strip-edge--bottom"
                aria-hidden="true"
              />
            </div>
            <SourceLink href={SOURCES.edgeBlur} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Distorted Glass</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="lab-strip lab-strip--distort">
              <LabStripDays />
              <div className="lab-strip-distort" aria-hidden="true">
                <span>Distorted</span>
              </div>
            </div>
            <SourceLink href={SOURCES.distortedGlass} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Fluted Glass</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="lab-strip lab-strip--fluted">
              <LabStripDays />
              <div className="lab-strip-fluted" aria-hidden="true" />
            </div>
            <SourceLink href={SOURCES.flutedGlass} />
          </div>
        </div>
      </section>

      <section className="ui-lab-section">
        <header className="ui-lab-section-head">
          <h2>3. Botões</h2>
          <p>
            A mesma altura e raio em pílula, mudando só o tratamento do vidro.
          </p>
        </header>

        <div className="ui-lab-demo-grid">
          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Atual</h3>
              <span className="ui-lab-tag">referência</span>
            </div>
            <div className="ui-lab-item-body">
              <button type="button" className="btn btn-primary">
                Botão atual
              </button>
            </div>
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Specular Button</h3>
              <span className="ui-lab-tag">React Bits · adaptado</span>
            </div>
            <div className="ui-lab-item-body">
              <button
                type="button"
                className="lab-btn lab-btn--specular"
                onPointerMove={handleSpecularPointerMove}
                onPointerLeave={handleSpecularPointerLeave}
              >
                Brilho na borda
              </button>
            </div>
            <SourceLink href={SOURCES.specularButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Halo Button</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="ui-lab-item-body">
              <button type="button" className="lab-btn lab-btn--halo">
                Rim em gradiente
              </button>
            </div>
            <SourceLink href={SOURCES.haloButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Liquid Button</h3>
              <span className="ui-lab-tag">Animate UI · adaptado</span>
            </div>
            <div className="ui-lab-item-body">
              <button type="button" className="lab-btn lab-btn--liquid">
                Preenche no hover
              </button>
            </div>
            <SourceLink href={SOURCES.liquidButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Glare Hover</h3>
              <span className="ui-lab-tag">React Bits · adaptado</span>
            </div>
            <div className="ui-lab-item-body">
              <button type="button" className="lab-btn lab-btn--glare">
                Faixa de luz
              </button>
            </div>
            <SourceLink href={SOURCES.glareHover} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Selo metálico</h3>
              <span className="ui-lab-tag">Libraries.dev · CSS</span>
            </div>
            <div className="ui-lab-item-body">
              <span className="lab-metal-pill">Metal</span>
            </div>
            <SourceLink href={SOURCES.metal} />
          </div>
        </div>
      </section>

      <section className="ui-lab-section">
        <header className="ui-lab-section-head">
          <h2>4. Controles</h2>
          <p>Input, segmentado e ícones de vidro — os mais próximos do uso diário.</p>
        </header>

        <div className="ui-lab-demo-grid">
          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Halo Input</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="ui-lab-item-body">
              <label className="lab-input-wrap">
                <span className="ui-lab-sr-only">Nova tarefa</span>
                <input
                  className="lab-input"
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  placeholder="Nova tarefa..."
                />
              </label>
            </div>
            <SourceLink href={SOURCES.haloInput} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Halo Segmented</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="ui-lab-item-body">
              <div
                className="lab-segmented"
                role="group"
                aria-label="Modo da semana (amostra)"
              >
                <span
                  className={`lab-segmented-thumb${
                    segment === "time" ? " is-second" : ""
                  }`}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  className={`lab-segmented-btn${
                    segment === "lista" ? " is-active" : ""
                  }`}
                  aria-pressed={segment === "lista"}
                  onClick={() => setSegment("lista")}
                >
                  Lista
                </button>
                <button
                  type="button"
                  className={`lab-segmented-btn${
                    segment === "time" ? " is-active" : ""
                  }`}
                  aria-pressed={segment === "time"}
                  onClick={() => setSegment("time")}
                >
                  Time blocking
                </button>
              </div>
            </div>
            <SourceLink href={SOURCES.haloSegmented} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Glass Icons</h3>
              <span className="ui-lab-tag">React Bits · adaptado</span>
            </div>
            <div className="ui-lab-item-body">
              <div className="lab-dock">
                {(
                  [
                    ["calendar", "Agenda"],
                    ["moon", "Lunações"],
                    ["check", "Tarefas"],
                    ["page", "Páginas"],
                  ] as const
                ).map(([name, label]) => (
                  <button
                    key={name}
                    type="button"
                    className="lab-glass-icon"
                    aria-label={label}
                    title={label}
                  >
                    <LabIcon name={name} />
                  </button>
                ))}
              </div>
            </div>
            <SourceLink href={SOURCES.glassIcons} />
          </div>
        </div>
      </section>

        <footer className="ui-lab-footer">
          <p>
            Todos os efeitos são adaptações leves em CSS/tokens — nenhuma
            biblioteca instalada. Links e decisões em
            docs/plans/2026-12-24-bibliotecas-ui-motion.md.
          </p>
        </footer>
      </div>
    </main>
  );
}
