import type { ReactNode } from "react";

interface PanelSectionProps {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  className?: string;
  onTitleClick?: () => void;
  titleClickLabel?: string;
  children: ReactNode;
}

/**
 * Bloco do painel: título à esquerda, resumo e ação à direita. `meta` e
 * `action` convivem — a contagem não pode sumir por haver um link.
 */
export function PanelSection({
  title,
  meta,
  action,
  className,
  onTitleClick,
  titleClickLabel,
  children,
}: PanelSectionProps) {
  const hasHeadRight = Boolean(meta || action);

  return (
    <section
      className={`panel-section${className ? ` ${className}` : ""}`}
      aria-label={title}
    >
      <div className="panel-section-head">
        <h2 className="panel-section-title">
          {onTitleClick ? (
            <button
              type="button"
              className="panel-section-title-btn"
              onClick={onTitleClick}
              title={titleClickLabel ?? title}
            >
              <span>{title}</span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M7 17 17 7" />
                <path d="M7 7h10v10" />
              </svg>
            </button>
          ) : (
            title
          )}
        </h2>
        {hasHeadRight && (
          <div className="panel-section-extra">
            {meta && <span className="panel-section-meta">{meta}</span>}
            {action}
          </div>
        )}
      </div>
      {children}
    </section>
  );
}
