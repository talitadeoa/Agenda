import type { MouseEvent } from "react";
import { Link } from "react-router";
import type { Page } from "@shared/types";
import { buildPagesPath, PANEL_PATH } from "../agenda/navigation";

interface PanelPinnedPagesProps {
  pages: Page[];
  recentPages: Page[];
  loading: boolean;
  addingPage?: boolean;
  /** Para onde voltar ao abrir uma página (painel v1 ou v2). */
  returnTo?: string;
  onAddPage: () => void;
  /** Abre a lista de páginas (no mobile, a folha padrão; no desktop, /paginas). */
  onOpenPages: () => void;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        "button, a, input, textarea, select, [role='button'], [role='link']",
      ),
    )
  );
}

function PageLink({
  page,
  icon,
  returnTo,
}: {
  page: Page;
  icon: "pin" | "recent";
  returnTo: string;
}) {
  return (
    <li>
      <Link
        className="panel-pinned-link"
        to={buildPagesPath(page.id)}
        state={{ returnTo }}
        title={`Abrir página ${page.title || "Sem título"}`}
      >
        {icon === "pin" ? (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 17v5" />
            <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
          </svg>
        ) : (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="13" y2="17" />
          </svg>
        )}
        <span>{page.title.trim() || "Sem título"}</span>
      </Link>
    </li>
  );
}

export function PanelPinnedPages({
  pages,
  recentPages,
  loading,
  addingPage = false,
  returnTo = PANEL_PATH,
  onAddPage,
  onOpenPages,
}: PanelPinnedPagesProps) {
  const isEmpty = pages.length === 0 && recentPages.length === 0;

  const handleHeadClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isInteractiveTarget(event.target)) return;
    onOpenPages();
  };

  return (
    <footer className="panel-pinned panel-pages" aria-label="Páginas">
      <div
        className="panel-pinned-head"
        data-clickable="true"
        onClick={handleHeadClick}
      >
        <h2 className="panel-pinned-title">
          <button
            type="button"
            className="panel-pinned-title-btn"
            onClick={onOpenPages}
            title="Abrir páginas"
          >
            Páginas
          </button>
        </h2>
        <div className="panel-pages-actions">
          <button
            type="button"
            className="panel-add-btn"
            onClick={onAddPage}
            disabled={loading || addingPage}
            title="Nova página"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span>{addingPage ? "Criando…" : "Nova página"}</span>
          </button>
        </div>
      </div>

      {loading ? (
        <p className="panel-loading">Carregando páginas…</p>
      ) : isEmpty ? (
        <p className="panel-empty">Nenhuma página ainda.</p>
      ) : (
        <>
          {pages.length > 0 && (
            <section className="panel-pages-group" aria-label="Páginas fixadas">
              <h3 className="panel-pages-subtitle">Fixadas</h3>
              <ul className="panel-pinned-list">
                {pages.map((page) => (
                  <PageLink
                    key={page.id}
                    page={page}
                    icon="pin"
                    returnTo={returnTo}
                  />
                ))}
              </ul>
            </section>
          )}
          {recentPages.length > 0 && (
            <section className="panel-pages-group" aria-label="Páginas recentes">
              <h3 className="panel-pages-subtitle">Recentes</h3>
              <ul className="panel-pinned-list panel-recent-list">
                {recentPages.map((page) => (
                  <PageLink
                    key={page.id}
                    page={page}
                    icon="recent"
                    returnTo={returnTo}
                  />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </footer>
  );
}
