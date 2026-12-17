import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import type { Page } from '@shared/types';
import { ConfirmDialog, PagePinButton } from '@shared/ui';
import { useConfirmDialog } from '@shared/hooks/useConfirmDialog';
import { sanitizePageContent } from '@shared/utils/validation';
import { filterPages } from '@features/pages';

const MAX_PAGE_PASTE_CHARS = 120_000;

function formatPageTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

interface PagesViewProps {
  pages: Page[];
  selectedPage: Page | null;
  onAddPage: () => void;
  onDeletePage: (id: string) => void;
  onSelectPage: (id: string | null) => void;
  onUpdatePage: (id: string, updates: Partial<Omit<Page, 'id' | 'createdAt'>>) => void;
  onSendPageToBacklog?: (page: Page) => void;
  isMobile?: boolean;
  onMobilePageSheetOpen?: () => void;
  searchQuery?: string;
}

export function PagesView({
  pages,
  selectedPage,
  onAddPage,
  onDeletePage,
  onSelectPage,
  onUpdatePage,
  onSendPageToBacklog,
  isMobile = false,
  onMobilePageSheetOpen,
  searchQuery = "",
}: PagesViewProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [showCreatedAt, setShowCreatedAt] = useState(false);
  const deleteDialog = useConfirmDialog();
  const convertDialog = useConfirmDialog();
  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const filteredPages = filterPages(pages, searchQuery);

  // Focus title input when editing starts
  useEffect(() => {
    if (editingTitle && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [editingTitle]);

  // Sync conteúdo da página no editor (pula quando o editor está em foco)
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const nextContent = selectedPage?.content ?? '';
    if (document.activeElement !== el && el.innerHTML !== nextContent) {
      el.innerHTML = nextContent;
    }
  }, [selectedPage?.id, selectedPage?.content]);

  const handleContentInput = () => {
    if (contentRef.current && selectedPage) {
      onUpdatePage(selectedPage.id, { content: sanitizePageContent(contentRef.current.innerHTML) });
    }
  };

  const handleContentBlur = () => {
    if (!contentRef.current || !selectedPage) return;
    const safeHtml = sanitizePageContent(contentRef.current.innerHTML);
    if (contentRef.current.innerHTML !== safeHtml) {
      contentRef.current.innerHTML = safeHtml;
    }
    onUpdatePage(selectedPage.id, { content: safeHtml });
  };

  const applyFormat = (format: 'bold' | 'italic' | 'underline') => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    const selectedText = range.toString();
    if (!selectedText) return;

    const span = document.createElement('span');
    if (format === 'bold') {
      span.style.fontWeight = 'bold';
    } else if (format === 'italic') {
      span.style.fontStyle = 'italic';
    } else if (format === 'underline') {
      span.style.textDecoration = 'underline';
    }

    span.appendChild(range.extractContents());
    range.insertNode(span);
    range.setStartBefore(span);
    range.setEndAfter(span);
    selection.removeAllRanges();
    selection.addRange(range);

    if (contentRef.current && selectedPage) {
      onUpdatePage(selectedPage.id, { content: sanitizePageContent(contentRef.current.innerHTML) });
    }
  };

  const handleContentKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    const editor = contentRef.current;
    if (!editor) return;
    const selection = window.getSelection();
    if (selection?.anchorNode && !editor.contains(selection.anchorNode)) {
      return;
    }
    if (e.key === 'b' || e.key === 'B') {
      e.preventDefault();
      applyFormat('bold');
    } else if (e.key === 'i' || e.key === 'I') {
      e.preventDefault();
      applyFormat('italic');
    } else if (e.key === 'u' || e.key === 'U') {
      e.preventDefault();
      applyFormat('underline');
    }
  };

  // Cola como texto puro preservando quebras de linha
  const handleContentPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const editor = contentRef.current;
    if (!editor || !selectedPage) return;

    const plain = e.clipboardData.getData('text/plain');
    if (!plain) return;
    const text = plain.length > MAX_PAGE_PASTE_CHARS ? plain.slice(0, MAX_PAGE_PASTE_CHARS) : plain;
    if (plain.length > MAX_PAGE_PASTE_CHARS) {
      console.warn('Paste truncated in PagesView to avoid editor freeze.');
    }

    const selection = window.getSelection();
    if (!selection) return;
    const anchorNode = selection.anchorNode;
    if (!selection.rangeCount || !anchorNode || !editor.contains(anchorNode)) {
      const fallback = document.createRange();
      fallback.selectNodeContents(editor);
      fallback.collapse(false);
      selection.removeAllRanges();
      selection.addRange(fallback);
    }
    if (!selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    range.deleteContents();

    const lines = text.split(/\r?\n/);
    const fragment = document.createDocumentFragment();
    lines.forEach((line, index) => {
      if (index > 0) {
        fragment.appendChild(document.createElement('br'));
      }
      if (line) {
        fragment.appendChild(document.createTextNode(line));
      }
    });
    range.insertNode(fragment);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);

    onUpdatePage(selectedPage.id, { content: sanitizePageContent(editor.innerHTML) });
  };

  // Após recortar, sincroniza e sanitiza o HTML resultante.
  const handleContentCut = () => {
    requestAnimationFrame(() => {
      const editor = contentRef.current;
      if (!editor || !selectedPage) return;

      const safeHtml = sanitizePageContent(editor.innerHTML);
      if (editor.innerHTML !== safeHtml) {
        editor.innerHTML = safeHtml;
      }
      onUpdatePage(selectedPage.id, { content: safeHtml });
    });
  };

  // Handle title double-click to edit
  const handleTitleDoubleClick = () => {
    setEditingTitle(true);
  };

  // Handle title blur (save)
  const handleTitleBlur = () => {
    setEditingTitle(false);
  };

  // Handle title key down
  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      setEditingTitle(false);
      contentRef.current?.focus();
    }
    if (e.key === 'Escape') {
      setEditingTitle(false);
    }
  };

  // Handle delete confirmation
  const handleDelete = () => {
    if (selectedPage) {
      deleteDialog.request();
    }
  };

  const confirmDelete = () => {
    deleteDialog.confirm(() => {
      if (selectedPage) onDeletePage(selectedPage.id);
    });
  };

  const cancelDelete = () => {
    deleteDialog.close();
  };

  const confirmConvert = () => {
    convertDialog.confirm(() => {
      if (selectedPage) onSendPageToBacklog?.(selectedPage);
    });
  };

  const cancelConvert = () => {
    convertDialog.close();
  };

  const handleMobileBack = () => {
    if (onMobilePageSheetOpen) {
      onMobilePageSheetOpen();
      return;
    }
    onSelectPage(null);
  };

  // Mobile Logic: If on mobile and a page is selected, show only content.
  // If on mobile and no page selected, show list.

  const showList = !isMobile || (isMobile && !selectedPage);
  const showContent = !isMobile || (isMobile && selectedPage);

  return (
    <div className={`pages-view ${isMobile ? 'mobile' : ''}`}>
      {/* Pages Sidebar (List) */}
      {showList && (
        <div className={`pages-sidebar ${isMobile ? 'w-full' : ''}`}>
          {isMobile && (
            <div className="pages-header-mobile">
              <h2>Páginas</h2>
            </div>
          )}
          <div className="pages-list">
            {filteredPages.map((page) => (
              <div
                key={page.id}
                className={`page-item ${selectedPage?.id === page.id ? 'active' : ''}`}
                onClick={() => onSelectPage(page.id)}
              >
                <span className="page-item-label">{page.title}</span>
                <PagePinButton
                  pinned={page.pinned}
                  onToggle={() => onUpdatePage(page.id, { pinned: !page.pinned })}
                />
              </div>
            ))}
          </div>
          {!isMobile && (
            <div className="pages-actions">
              <button className="page-action-btn add" onClick={onAddPage}>
                + PÁGINA
              </button>
              <button
                className="page-action-btn delete"
                onClick={handleDelete}
                disabled={!selectedPage}
              >
                − APAGAR
              </button>
            </div>
          )}
        </div>
      )}

      {/* Page Content */}
      {showContent && (
        <div className="page-content">
          {isMobile && (
            <button className="btn-back-pages mb-4" onClick={handleMobileBack}>
              ← Voltar
            </button>
          )}
          {selectedPage ? (
            <>
              <div className="flex justify-between items-start gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  {editingTitle ? (
                    <input
                      ref={titleInputRef}
                      type="text"
                      className="page-title-input min-w-0 flex-1"
                      value={selectedPage.title}
                      onChange={(e) => onUpdatePage(selectedPage.id, { title: e.target.value })}
                      onBlur={handleTitleBlur}
                      onKeyDown={handleTitleKeyDown}
                    />
                  ) : (
                    <>
                      <h1
                        className="page-title min-w-0 flex-1"
                        onDoubleClick={handleTitleDoubleClick}
                        title="Clique duas vezes para editar"
                      >
                        {selectedPage.title}
                      </h1>
                      {isMobile && (
                        <button
                          type="button"
                          className="page-title-edit-btn"
                          onClick={() => setEditingTitle(true)}
                          aria-label="Editar título da página"
                          title="Editar título"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                      )}
                    </>
                  )}
                </div>
                <button
                  type="button"
                  className="page-to-backlog-btn"
                  title="Enviar linhas da página para as Pendências"
                  onClick={() => convertDialog.request()}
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
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                  <span>Pendências</span>
                </button>
              </div>

              <div
                ref={contentRef}
                contentEditable
                onInput={handleContentInput}
                onBlur={handleContentBlur}
                onKeyDown={handleContentKeyDown}
                onPaste={handleContentPaste}
                onCut={handleContentCut}
                data-placeholder="Comece a escrever..."
                className="page-content-editor"
                suppressContentEditableWarning
              />

              {/* Mobile Formatting Buttons */}
              {isMobile && (
                <div className="mt-4 flex gap-2 rounded-xl border border-theme-border bg-theme-bg-tertiary p-2">
                  <button
                    type="button"
                    onClick={() => applyFormat('bold')}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-theme-border bg-theme-bg-secondary px-3 py-2 text-sm font-bold text-theme-text-primary transition-colors hover:bg-theme-hover"
                    title="Negrito (Ctrl+B)"
                    aria-label="Negrito"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('italic')}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-theme-border bg-theme-bg-secondary px-3 py-2 text-sm italic text-theme-text-primary transition-colors hover:bg-theme-hover"
                    title="Itálico (Ctrl+I)"
                    aria-label="Itálico"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('underline')}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-theme-border bg-theme-bg-secondary px-3 py-2 text-sm underline text-theme-text-primary transition-colors hover:bg-theme-hover"
                    title="Sublinhado (Ctrl+U)"
                    aria-label="Sublinhado"
                  >
                    U
                  </button>
                </div>
              )}

              <button
                type="button"
                className="page-timestamp"
                onClick={() => setShowCreatedAt((value) => !value)}
                title="Clique para alternar entre criada e atualizada"
              >
                {showCreatedAt ? 'Criada em ' : 'Atualizada em '}
                {formatPageTimestamp(showCreatedAt ? selectedPage.createdAt : selectedPage.updatedAt)}
              </button>
            </>
          ) : (
            /* Only show empty state on Desktop, because on Mobile we just show list if no page selected */
            !isMobile && (
              <div className="page-empty">
                <p>Nenhuma página selecionada</p>
                <button className="btn btn-primary" onClick={onAddPage}>
                  + Crie sua primeira página
                </button>
              </div>
            )
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Deletar Página"
        message={`Tem certeza que deseja deletar "${selectedPage?.title}"?`}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />

      <ConfirmDialog
        isOpen={convertDialog.isOpen}
        title="Enviar para Pendências"
        message={`Enviar cada linha de "${selectedPage?.title}" para as Pendências? O conteúdo da página será apagado.`}
        confirmLabel="Enviar"
        onConfirm={confirmConvert}
        onCancel={cancelConvert}
      />
    </div>
  );
}

export default PagesView;
