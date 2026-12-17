import type { ReactNode } from "react";

interface PanelSectionProps {
  title: string;
  icon?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  className?: string;
  onTitleClick?: () => void;
  titleClickLabel?: string;
  /** Seta diagonal de "abrir" ao lado do título clicável. */
  showTitleArrow?: boolean;
  children: ReactNode;
}

/**
 * Bloco do painel: título à esquerda, resumo e ação à direita. `meta` e
 * `action` convivem — a contagem não pode sumir por haver um link.
 */
export function PanelSection({
  title,
  icon,
  meta,
  action,
  className,
  onTitleClick,
  titleClickLabel,
  showTitleArrow = true,
  children,
}: PanelSectionProps) {
  const hasHeadRight = Boolean(meta || action);
  const titleContent = (
    <>
      {icon && (
        <span className="panel-section-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{title}</span>
      {onTitleClick && showTitleArrow && (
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
      )}
    </>
  );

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
              {titleContent}
            </button>
          ) : (
            titleContent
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
