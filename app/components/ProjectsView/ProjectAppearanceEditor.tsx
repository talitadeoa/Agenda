import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Project } from "@shared/types";
import { sanitizeProjectImageUrl } from "@shared/utils/validation";
import { PROJECT_COLOR_OPTIONS } from "@features/projects";
import { ProjectThumbnail } from "./ProjectThumbnail";

interface ProjectAppearanceEditorProps {
  project: Project;
  onUpdate: (
    updates: Partial<Pick<Project, "imageUrl" | "color">>,
  ) => void | Promise<void>;
}

const POPOVER_WIDTH = 320;
const POPOVER_HEIGHT = 300;

/**
 * Botão de edição da aparência do projeto: abre um popover com a foto (link)
 * e a paleta de cor, mantendo o cabeçalho do projeto limpo.
 */
export function ProjectAppearanceEditor({
  project,
  onUpdate,
}: ProjectAppearanceEditorProps) {
  const savedUrl = project.imageUrl ?? "";
  const inputId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(savedUrl);
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(savedUrl);
    setError(null);
  }, [project.id, savedUrl]);

  const commit = useCallback(() => {
    const trimmed = draft.trim();
    const normalized = sanitizeProjectImageUrl(trimmed);
    if (trimmed && !normalized) {
      setError("Use um link http(s) de uma imagem.");
      return false;
    }
    setError(null);
    setDraft(normalized);
    if (normalized !== savedUrl) void onUpdate({ imageUrl: normalized });
    return true;
  }, [draft, savedUrl, onUpdate]);

  const commitRef = useRef(commit);
  commitRef.current = commit;

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - 16);
    const height = popoverRef.current?.offsetHeight ?? POPOVER_HEIGHT;
    const left = Math.min(
      Math.max(8, rect.right - width),
      Math.max(8, window.innerWidth - width - 8),
    );
    let top = rect.bottom + 8;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 8);
    }
    setPosition({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleViewportChange = () => updatePosition();
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      if (commitRef.current()) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDraft(savedUrl);
        setError(null);
        setOpen(false);
      }
    };

    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, updatePosition, savedUrl]);

  const clear = () => {
    setDraft("");
    setError(null);
    if (savedUrl) void onUpdate({ imageUrl: "" });
  };

  const previewUrl = sanitizeProjectImageUrl(draft);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="project-detail-edit"
        title="Editar foto e cor"
        aria-label="Editar foto e cor"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            if (commitRef.current()) setOpen(false);
            return;
          }
          setPosition(null);
          setOpen(true);
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            className="project-appearance-popover"
            role="dialog"
            aria-label="Editar foto e cor do projeto"
            style={{
              top: position?.top ?? -9999,
              left: position?.left ?? -9999,
            }}
          >
            <div className="project-appearance-preview">
              <ProjectThumbnail
                src={previewUrl}
                name={project.name}
                color={project.color}
                size="detail"
              />
              <div className="project-detail-cover-field">
                <label className="project-detail-cover-label" htmlFor={inputId}>
                  Foto do projeto (link da imagem)
                </label>
                <div className="project-detail-cover-input-row">
                  <input
                    id={inputId}
                    className="project-detail-cover-input"
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="https://exemplo.com/foto.jpg"
                    value={draft}
                    aria-invalid={error ? "true" : undefined}
                    aria-describedby={error ? errorId : undefined}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      if (error) setError(null);
                    }}
                    onBlur={() => {
                      commitRef.current();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitRef.current();
                      } else if (event.key === "Escape") {
                        event.stopPropagation();
                        setDraft(savedUrl);
                        setError(null);
                        setOpen(false);
                      }
                    }}
                  />
                  {draft.trim().length > 0 && (
                    <button
                      type="button"
                      className="project-detail-cover-clear"
                      title="Remover foto do projeto"
                      onClick={clear}
                    >
                      Remover
                    </button>
                  )}
                </div>
                {error && (
                  <span
                    id={errorId}
                    className="project-detail-cover-error"
                    role="alert"
                  >
                    {error}
                  </span>
                )}
              </div>
            </div>

            <div className="project-detail-cover-field">
              <span className="project-detail-cover-label">Cor do projeto</span>
              <div
                className="project-appearance-colors"
                role="group"
                aria-label="Cor do projeto"
              >
                {PROJECT_COLOR_OPTIONS.map(({ color, label }) => (
                  <button
                    key={color}
                    type="button"
                    className={`project-color-dot ${project.color === color ? "active" : ""}`}
                    data-project-color={String(color)}
                    title={label}
                    aria-label={`Cor ${label}`}
                    aria-pressed={project.color === color}
                    onClick={() => {
                      void onUpdate({ color });
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="project-appearance-footer">
              <button
                type="button"
                className="projects-text-btn project-appearance-done"
                onClick={() => {
                  if (commitRef.current()) setOpen(false);
                }}
              >
                Concluir
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
