import { useCallback } from "react";
import { usePagesOverlaySwipeBack } from "@features/interaction";
import { useMobileContext } from "@features/mobile/store";
import { filterPages, usePages } from "@features/pages";
import { ConfirmDialog, PagePinButton, UIButton } from "@shared/ui";

interface PagesSheetProps {
  onBack?: () => void;
  onSelectPageFromSheet: (id: string) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

function getPagePreview(content: string) {
  return content
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 86);
}

export function PagesSheet({
  onBack,
  onSelectPageFromSheet,
  searchQuery = "",
  onSearchChange,
}: PagesSheetProps) {
  const { pages, selectedPage, addPage, deletePage, updatePage } = usePages();

  const filteredPages = filterPages(pages, searchQuery);

  const {
    mobilePageSheetOpen: isOpen,
    swipedPageId,
    pageToDelete,
    closeMobilePageSheet: onClose,
    setSwipedPageId: onSetSwipedPageId,
    setPageToDelete,
    handlePageItemPointerDown: onSwipeStart,
    handlePageItemPointerMove: onSwipeMove,
    handlePageItemPointerUp: onSwipeEnd,
    handlePageItemPointerCancel: onSwipeCancel,
  } = useMobileContext();

  const onAddPage = useCallback(() => { void addPage(); }, [addPage]);
  const onRequestDelete = useCallback((id: string) => setPageToDelete(id), [setPageToDelete]);
  const onCancelDelete = useCallback(() => setPageToDelete(null), [setPageToDelete]);
  const onConfirmDelete = useCallback(
    (pageId: string) => {
      void deletePage(pageId);
      setPageToDelete(null);
      onSetSwipedPageId(null);
    },
    [deletePage, setPageToDelete, onSetSwipedPageId],
  );

  const selectedPageId = selectedPage?.id ?? null;

  const pageToDeleteTitle = pageToDelete
    ? pages.find((page) => page.id === pageToDelete)?.title
    : null;
  const {
    handleTouchStart: handleOverlayTouchStart,
    handleTouchMove: handleOverlayTouchMove,
    handleTouchEnd: handleOverlayTouchEnd,
    handleClick: handleOverlayClick,
  } = usePagesOverlaySwipeBack({
    onClose,
    onBack,
  });

  const handleSelect = (pageId: string) => {
    if (swipedPageId !== pageId) {
      onSelectPageFromSheet(pageId);
    }
    onSetSwipedPageId(null);
  };

  return (
    <>
      <div
        className="pages-mobile-sheet-overlay"
        aria-hidden={!isOpen}
        onTouchStart={handleOverlayTouchStart}
        onTouchMove={handleOverlayTouchMove}
        onTouchEnd={handleOverlayTouchEnd}
        onClick={handleOverlayClick}
      />
      <aside
        id="mobile-pages-sheet-global"
        className="pages-mobile-sheet"
        aria-label="Selecionar página"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="pages-mobile-sheet-header">
          <h3>Páginas</h3>
          <button type="button" className="mobile-topbar-icon" aria-label="Fechar páginas" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="pages-mobile-sheet-search">
          <input
            type="search"
            className="input pages-mobile-sheet-search-input"
            placeholder="Pesquisar páginas"
            value={searchQuery}
            onChange={(event) => onSearchChange?.(event.target.value)}
            aria-label="Pesquisar páginas"
          />
        </div>
        <div className="pages-mobile-sheet-list">
          {pages.length === 0 ? (
            <div className="pages-mobile-sheet-empty">
              <p>Você ainda não criou páginas.</p>
              <UIButton type="button" onClick={onAddPage}>
                Criar primeira página
              </UIButton>
            </div>
          ) : filteredPages.length === 0 ? (
            <div className="pages-mobile-sheet-empty">
              <p>Nenhuma página encontrada.</p>
            </div>
          ) : (
            filteredPages.map((page) => (
              <div
                key={page.id}
                className={`pages-mobile-sheet-item-row ${swipedPageId === page.id ? "swiped" : ""}`}
              >
                <button
                  type="button"
                  className={`pages-mobile-sheet-item ${selectedPageId === page.id ? "active" : ""}`}
                  onPointerDown={(e) => onSwipeStart(page.id, e)}
                  onPointerMove={(e) => onSwipeMove(page.id, e)}
                  onPointerUp={(e) => onSwipeEnd(page.id, e)}
                  onPointerCancel={(e) => onSwipeCancel(page.id, e)}
                  onClick={() => handleSelect(page.id)}
                >
                  <span className="pages-mobile-sheet-item-main">
                    <span className="pages-mobile-sheet-item-title">{page.title}</span>
                    <span className="pages-mobile-sheet-item-subtitle">{getPagePreview(page.content)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="pages-mobile-sheet-item-delete"
                  aria-label={`Deletar ${page.title}`}
                  onClick={() => onRequestDelete(page.id)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                  </svg>
                </button>
                <PagePinButton
                  className="pages-mobile-sheet-pin"
                  pinned={page.pinned}
                  onToggle={() => { void updatePage(page.id, { pinned: !page.pinned }); }}
                />
              </div>
            ))
          )}
        </div>
      </aside>

      <ConfirmDialog
        isOpen={!!pageToDelete}
        title="Excluir página?"
        message={
          pageToDeleteTitle
            ? `Tem certeza que deseja excluir "${pageToDeleteTitle}"? Esta ação não pode ser desfeita.`
            : "Esta ação não pode ser desfeita."
        }
        confirmLabel="Excluir"
        onConfirm={() => {
          if (pageToDelete) onConfirmDelete(pageToDelete);
        }}
        onCancel={onCancelDelete}
      />
    </>
  );
}
