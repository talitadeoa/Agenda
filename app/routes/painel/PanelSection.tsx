import type { ReactNode } from "react";

interface PanelSectionProps {
  title: string;
  meta?: string;
  action?: ReactNode;
  children: ReactNode;
}

/**
 * Bloco do painel: título à esquerda, resumo e ação à direita. `meta` e
 * `action` convivem — a contagem não pode sumir por haver um link.
 */
export function PanelSection({ title, meta, action, children }: PanelSectionProps) {
  const hasHeadRight = Boolean(meta || action);

  return (
    <section className="panel-section" aria-label={title}>
      <div className="panel-section-head">
        <h2 className="panel-section-title">{title}</h2>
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
