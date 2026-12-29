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

type MenuGlyphName =
  | "palette"
  | "mood"
  | "routine"
  | "stats"
  | "moon"
  | "logout"
  | "search"
  | "chevron";

function MenuGlyph({ name }: { name: MenuGlyphName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "palette" && (
        <>
          <path d="M12 3c4.4 0 8 3.4 8 7.6 0 2.3-1.8 4.2-4 4.2h-1.6a1.7 1.7 0 0 0 0 3.4c0 1.6-1.5 2.8-3.4 2.8-4.4 0-8-3.4-8-7.6S7.6 3 12 3Z" />
          <circle cx="9" cy="8" r="1" fill="currentColor" stroke="none" />
          <circle cx="6.5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="13.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </>
      )}
      {name === "mood" && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8.5 14.2a4.2 4.2 0 0 0 7 0" />
          <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.4" />
        </>
      )}
      {name === "routine" && (
        <>
          <path d="M20 12a8 8 0 0 1-13.7 5.6" />
          <path d="M4 12a8 8 0 0 1 13.7-5.6" />
          <path d="M17 3.5v3.2h-3.2M7 20.5v-3.2h3.2" />
        </>
      )}
      {name === "stats" && (
        <>
          <line x1="6" y1="20" x2="6" y2="12" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="18" y1="20" x2="18" y2="9" />
        </>
      )}
      {name === "moon" && (
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      )}
      {name === "logout" && (
        <>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </>
      )}
      {name === "search" && (
        <>
          <circle cx="11" cy="11" r="7" />
          <line x1="16.65" y1="16.65" x2="21" y2="21" />
        </>
      )}
      {name === "chevron" && <path d="m6 9 6 6 6-6" />}
    </svg>
  );
}

const DESKTOP_MENU_ITEMS: MenuGlyphName[] = [
  "palette",
  "routine",
  "stats",
  "moon",
  "logout",
];

const DESKTOP_MENU_LABELS: Record<string, string> = {
  palette: "Temas",
  routine: "Rotinas",
  stats: "Estatísticas",
  moon: "Lunações",
  logout: "Sair",
};

const MOBILE_MENU_ITEMS: Array<{
  icon: MenuGlyphName;
  title: string;
  hint: string;
  chevron?: boolean;
}> = [
  { icon: "palette", title: "Temas", hint: "Aparência do app", chevron: true },
  {
    icon: "search",
    title: "Pesquisar",
    hint: "Filtrar notas e pendências",
    chevron: true,
  },
  { icon: "routine", title: "Rotinas", hint: "Hábitos recorrentes" },
  { icon: "stats", title: "Estatísticas", hint: "Resumo e histórico" },
  { icon: "moon", title: "Lunações", hint: "Fases da lua" },
];

function DesktopMenuMock({
  panelClass,
  reference = false,
}: {
  panelClass: string;
  reference?: boolean;
}) {
  return (
    <div className={panelClass} role="presentation">
      {DESKTOP_MENU_ITEMS.map((icon) => (
        <button
          key={icon}
          type="button"
          tabIndex={-1}
          className={`${reference ? "user-menu-item" : "lab-menu-item"}${
            icon === "logout"
              ? reference
                ? " danger"
                : " lab-menu-item--danger"
              : ""
          }`}
        >
          <MenuGlyph name={icon} />
          <span>{DESKTOP_MENU_LABELS[icon]}</span>
        </button>
      ))}
    </div>
  );
}

function MobileMenuMock({
  itemClass,
}: {
  itemClass: string;
}) {
  return (
    <div className="lab-mobile-menu" role="presentation">
      {MOBILE_MENU_ITEMS.map((item) => (
        <button
          key={item.title}
          type="button"
          tabIndex={-1}
          className={`lab-mobile-item ${itemClass}`}
          onPointerMove={handleSpecularPointerMove}
          onPointerLeave={handleSpecularPointerLeave}
        >
          <span className="lab-mobile-icon" aria-hidden>
            <MenuGlyph name={item.icon} />
          </span>
          <span className="lab-mobile-copy">
            <strong>{item.title}</strong>
            <span>{item.hint}</span>
          </span>
          {item.chevron && (
            <span className="lab-mobile-chevron" aria-hidden>
              <MenuGlyph name="chevron" />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

type TopbarGlyphName = "pages" | "panel";

function TopbarGlyph({ name }: { name: TopbarGlyphName }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "pages" && (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </>
      )}
      {name === "panel" && (
        <>
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </>
      )}
    </svg>
  );
}

type TopbarVariant = "ref" | "halo" | "specular" | "liquid" | "flat";

function MobileTopbarMock({ variant }: { variant: TopbarVariant }) {
  const specular = variant === "specular";
  const pointerProps = specular
    ? {
        onPointerMove: handleSpecularPointerMove,
        onPointerLeave: handleSpecularPointerLeave,
      }
    : {};

  return (
    <div className="lab-topbar" role="presentation">
      <span className="lab-topbar-avatar" aria-hidden />
      <div className="lab-topbar-date">
        <button
          type="button"
          tabIndex={-1}
          className={`lab-date-pill lab-date-pill--${variant}`}
          {...pointerProps}
        >
          qui, 18 de dez
          <span className="lab-date-moon" aria-hidden>
            🌖
          </span>
        </button>
      </div>
      <div className="lab-topbar-actions">
        <button
          type="button"
          tabIndex={-1}
          className={`lab-topbar-btn lab-topbar-btn--${variant}`}
          aria-label="Páginas"
          title="Páginas"
          {...pointerProps}
        >
          <TopbarGlyph name="pages" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          className={`lab-topbar-btn lab-topbar-btn--${variant}`}
          aria-label="Painel"
          title="Painel"
          {...pointerProps}
        >
          <TopbarGlyph name="panel" />
        </button>
      </div>
    </div>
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

      <section className="ui-lab-section">
        <header className="ui-lab-section-head">
          <h2>5. Menu do usuário (desktop) nos temas escuros</h2>
          <p>
            Alvo do ajuste: o painel que abre ao passar o mouse no avatar.
            Ative o tom “Escuro” no topo para comparar. O painel atual usa
            vidro forte, luz branca no topo, brilho interno e sombra em
            camadas; as alternativas tiram esse brilho e ficam chapadas.
          </p>
        </header>

        <div className="ui-lab-demo-grid ui-lab-menu-grid">
          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Painel atual</h3>
              <span className="ui-lab-tag">referência atual</span>
            </div>
            <div className="lab-menu-stage">
              <DesktopMenuMock
                reference
                panelClass="lab-menu-panel lab-menu-panel--ref"
              />
            </div>
            <p className="ui-lab-hint">
              glass.css + components.css: gradiente branco, inset claro,
              backdrop-filter de 28px e sombra profunda.
            </p>
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Halo fosco</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="lab-menu-stage">
              <DesktopMenuMock panelClass="lab-menu-panel lab-menu-panel--halo" />
            </div>
            <p className="ui-lab-hint">
              Superfície chapada com aro em gradiente bem discreto, sem blur
              nem sombra.
            </p>
            <SourceLink href={SOURCES.haloCard} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Vidro fosco</h3>
              <span className="ui-lab-tag">React Bits · adaptado</span>
            </div>
            <div className="lab-menu-stage">
              <DesktopMenuMock panelClass="lab-menu-panel lab-menu-panel--frost" />
            </div>
            <p className="ui-lab-hint">
              Vidro fosco suave, com blur controlado e só uma sombra baixa —
              sem a camada branca por cima.
            </p>
            <SourceLink href={SOURCES.glassSurface} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Border Beam</h3>
              <span className="ui-lab-tag">Libraries.dev · adaptado</span>
            </div>
            <div className="lab-menu-stage">
              <DesktopMenuMock panelClass="lab-menu-panel lab-menu-panel--beam" />
            </div>
            <p className="ui-lab-hint">
              Chapado, com o feixe discreto correndo na borda (desliga em
              reduced-motion).
            </p>
            <SourceLink href={SOURCES.borderBeam} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Chapado</h3>
              <span className="ui-lab-tag">adotado no app</span>
            </div>
            <div className="lab-menu-stage">
              <DesktopMenuMock panelClass="lab-menu-panel lab-menu-panel--flat" />
            </div>
            <p className="ui-lab-hint">
              Superfície opaca e linha fina no tom do texto, na mesma
              linguagem do modo noite do painel — sem luz, blur ou sombra.
            </p>
          </div>
        </div>
      </section>

      <section className="ui-lab-section">
        <header className="ui-lab-section-head">
          <h2>6. Botões do menu lateral (mobile) nos temas escuros</h2>
          <p>
            Alvo do ajuste: os itens do drawer lateral no mobile. Também é
            melhor comparar no tom “Escuro”. Hoje eles carregam a textura de
            vidro dos cards; as alternativas trocam por azulejos mais chapados.
          </p>
        </header>

        <div className="ui-lab-demo-grid ui-lab-menu-grid">
          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Botões atuais</h3>
              <span className="ui-lab-tag">referência atual</span>
            </div>
            <div className="lab-mobile-stage">
              <MobileMenuMock itemClass="lab-mobile-item--ref" />
            </div>
            <p className="ui-lab-hint">
              mobile.css: gradiente de vidro em duas camadas, inset claro,
              backdrop-filter e sombra.
            </p>
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Halo Button</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="lab-mobile-stage">
              <MobileMenuMock itemClass="lab-mobile-item--halo" />
            </div>
            <p className="ui-lab-hint">
              Azulejo chapado com aro em gradiente que aparece no hover/foco.
            </p>
            <SourceLink href={SOURCES.haloButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Specular Button</h3>
              <span className="ui-lab-tag">React Bits · adaptado</span>
            </div>
            <div className="lab-mobile-stage">
              <MobileMenuMock itemClass="lab-mobile-item--specular" />
            </div>
            <p className="ui-lab-hint">
              Reflexo suave que segue o cursor sobre o azulejo chapado.
            </p>
            <SourceLink href={SOURCES.specularButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Liquid Button</h3>
              <span className="ui-lab-tag">Animate UI · adaptado</span>
            </div>
            <div className="lab-mobile-stage">
              <MobileMenuMock itemClass="lab-mobile-item--liquid" />
            </div>
            <p className="ui-lab-hint">
              O acento preenche o item de baixo para cima no hover/foco.
            </p>
            <SourceLink href={SOURCES.liquidButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Chapado</h3>
              <span className="ui-lab-tag">adotado no app</span>
            </div>
            <div className="lab-mobile-stage">
              <MobileMenuMock itemClass="lab-mobile-item--flat" />
            </div>
            <p className="ui-lab-hint">
              Azulejo opaco com linha fina, sem gradiente de vidro, blur ou
              sombra — o mesmo corte do painel do desktop.
            </p>
          </div>
        </div>
      </section>

      <section className="ui-lab-section">
        <header className="ui-lab-section-head">
          <h2>7. Barra superior mobile — pílula de data e botões Páginas/Painel</h2>
          <p>
            Comparação dos controles da topbar mobile: a pílula central com a
            data e os ícones de Páginas/Painel à direita. Alterne entre Claro e
            Escuro no topo para ver os dois tons. A referência replica o vidro
            de mobile.css; as alternativas tiram a textura e testam azulejos
            mais chapados.
          </p>
        </header>

        <div className="ui-lab-demo-grid ui-lab-topbar-grid">
          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Atual</h3>
              <span className="ui-lab-tag">referência atual</span>
            </div>
            <div className="lab-topbar-stage">
              <MobileTopbarMock variant="ref" />
            </div>
            <p className="ui-lab-hint">
              mobile.css: pílula e ícones herdam o vidro dos cards — gradiente
              em duas camadas, inset claro, blur e sombra.
            </p>
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Halo Button</h3>
              <span className="ui-lab-tag">Cult UI · adaptado</span>
            </div>
            <div className="lab-topbar-stage">
              <MobileTopbarMock variant="halo" />
            </div>
            <p className="ui-lab-hint">
              Pílula e ícones chapados; aro em gradiente aparece no hover/foco.
            </p>
            <SourceLink href={SOURCES.haloButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Specular Button</h3>
              <span className="ui-lab-tag">React Bits · adaptado</span>
            </div>
            <div className="lab-topbar-stage">
              <MobileTopbarMock variant="specular" />
            </div>
            <p className="ui-lab-hint">
              Reflexo suave que segue o cursor sobre a pílula e os ícones.
            </p>
            <SourceLink href={SOURCES.specularButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Liquid Button</h3>
              <span className="ui-lab-tag">Animate UI · adaptado</span>
            </div>
            <div className="lab-topbar-stage">
              <MobileTopbarMock variant="liquid" />
            </div>
            <p className="ui-lab-hint">
              O acento preenche a pílula e os ícones de baixo para cima no
              hover/foco.
            </p>
            <SourceLink href={SOURCES.liquidButton} />
          </div>

          <div className="ui-lab-item">
            <div className="ui-lab-item-head">
              <h3>Chapado</h3>
              <span className="ui-lab-tag">adotado no escuro</span>
            </div>
            <div className="lab-topbar-stage">
              <MobileTopbarMock variant="flat" />
            </div>
            <p className="ui-lab-hint">
              Superfície opaca e linha fina, sem gradiente de vidro, blur ou
              sombra — nos temas escuros é o estilo da topbar mobile.
            </p>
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
