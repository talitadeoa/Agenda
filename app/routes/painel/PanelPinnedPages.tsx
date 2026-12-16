import { Link } from "react-router";
import type { Page } from "@shared/types";
import { buildPagesPath } from "../agenda/navigation";

interface PanelPinnedPagesProps {
  pages: Page[];
  loading: boolean;
}

export function PanelPinnedPages({ pages, loading }: PanelPinnedPagesProps) {
  return (
    <footer className="panel-pinned" aria-label="Páginas fixadas">
      <div className="panel-pinned-head">
        <h2 className="panel-pinned-title">Páginas fixadas</h2>
        <Link className="panel-section-link" to="/paginas">
          Ver páginas
        </Link>
      </div>

      {loading ? (
        <p className="panel-loading">Carregando páginas…</p>
      ) : pages.length === 0 ? (
        <p className="panel-empty">Nenhuma página fixada ainda.</p>
      ) : (
        <ul className="panel-pinned-list">
          {pages.map((page) => (
            <li key={page.id}>
              <Link
                className="panel-pinned-link"
                to={buildPagesPath(page.id)}
                title={`Abrir página ${page.title || "Sem título"}`}
              >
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
                <span>{page.title.trim() || "Sem título"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </footer>
  );
}
