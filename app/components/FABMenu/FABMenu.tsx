import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
    initialFabPressState,
    reduceFabPress,
    type FabPressEvent,
} from "@shared/utils/fabPress";

interface FABMenuProps {
    onAddNote: () => void;
    onAddTask: () => void;
    onAddPage?: () =>
        | Promise<{ id: string } | null | void>
        | { id: string }
        | null
        | void;
    onSelectPage?: (pageId: string) => void;
    onNavigateToPages?: () => void;
    mode?: "notes" | "pages";
    /**
     * Optional key representing the current context (e.g., active tab/view).
     * When it changes, the menu will auto-close to avoid lingering UI.
     */
    contextKey?: string;
}

export function FABMenu({
    onAddNote,
    onAddTask,
    onAddPage,
    onSelectPage,
    onNavigateToPages,
    mode = "notes",
    contextKey,
}: FABMenuProps) {
    const [showFabMenu, setShowFabMenu] = useState(false);
    const isPagesMode = mode === "pages";

    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pressState = useRef(initialFabPressState);
    const pressStart = useRef<{ x: number; y: number } | null>(null);

    const sendPress = (event: FabPressEvent) => {
        const { state, action } = reduceFabPress(pressState.current, event);
        pressState.current = state;
        return action;
    };

    // Close menu whenever the parent context changes (e.g., tab switch)
    useEffect(() => {
        setShowFabMenu(false);
    }, [contextKey]);

    const clearLongPress = () => {
        if (longPressTimer.current !== null) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
    };

    useEffect(() => () => {
        clearLongPress();
    }, []);

    const handleAddPageClick = async () => {
        const newPage = await onAddPage?.();
        if (newPage?.id) {
            onSelectPage?.(newPage.id);
            onNavigateToPages?.();
        }
        setShowFabMenu(false);
    };

    const handleMainClick = () => {
        // O click pode chegar depois do pointerleave; quem manda é o estado da
        // pressão, não os eventos intermediários.
        if (sendPress({ type: "click" }) !== "primary") return;

        if (isPagesMode) {
            handleAddPageClick();
            return;
        }

        if (showFabMenu) {
            setShowFabMenu(false);
            return;
        }

        // Toque simples: cria tarefa direto, sem abrir o menu.
        onAddTask();
    };

    const handleMainPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
        sendPress({ type: "down" });
        if (isPagesMode) return;
        pressStart.current = { x: e.clientX, y: e.clientY };
        // Mantém os eventos de ponteiro no botão mesmo se o dedo escorregar:
        // sem isso o navegador manda pointerleave/pointercancel no meio do
        // toque e a pressão longa nunca chega aos 450ms.
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
            // pointer capture não é suportado em todos os WebViews
        }
        clearLongPress();
        longPressTimer.current = setTimeout(() => {
            longPressTimer.current = null;
            if (sendPress({ type: "longPress" }) === "openMenu") {
                // Abre no ato: não dependemos de pointerup/click para nada.
                setShowFabMenu((o) => !o);
            }
        }, 450);
    };

    const handleMainPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
        const start = pressStart.current;
        if (!start) return;
        if (Math.abs(e.clientX - start.x) > 10 || Math.abs(e.clientY - start.y) > 10) {
            clearLongPress();
            pressStart.current = null;
            sendPress({ type: "cancel" });
        }
    };

    const handleMainPointerUp = () => {
        clearLongPress();
        pressStart.current = null;
        sendPress({ type: "up" });
    };

    // Leave/cancel apenas encerram a pressão. Se a pressão longa já disparou, o
    // menu já está aberto e nada precisa ser feito aqui.
    const handleMainPointerCancel = () => {
        clearLongPress();
        pressStart.current = null;
        sendPress({ type: "cancel" });
    };

    return (
        <>
            {!isPagesMode && (
                <div
                    className={`mobile-fab-overlay ${showFabMenu ? "open" : ""}`}
                    onClick={() => setShowFabMenu(false)}
                    aria-hidden
                />
            )}
            <div className={`mobile-fab ${showFabMenu ? "open" : ""}`}>
                {!isPagesMode && showFabMenu && (
                    <div className="mobile-fab-menu">
                        <button
                            onClick={() => {
                                onAddNote();
                                setShowFabMenu(false);
                            }}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="17" y1="10" x2="3" y2="10" />
                                <line x1="21" y1="6" x2="3" y2="6" />
                                <line x1="21" y1="14" x2="3" y2="14" />
                                <line x1="17" y1="18" x2="3" y2="18" />
                            </svg>
                            Nova nota
                        </button>
                        <button
                            onClick={() => {
                                onAddTask();
                                setShowFabMenu(false);
                            }}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="9 11 12 14 22 4" />
                                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                            </svg>
                            Nova tarefa
                        </button>
                        {onAddPage && (
                            <button
                                onClick={handleAddPageClick}
                            >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                                    <polyline points="13 2 13 9 20 9" />
                                    <line x1="12" y1="12" x2="12" y2="18" />
                                    <line x1="9" y1="15" x2="15" y2="15" />
                                </svg>
                                Nova página
                            </button>
                        )}
                    </div>
                )}
                <button
                    className="mobile-fab-main"
                    onClick={handleMainClick}
                    onPointerDown={handleMainPointerDown}
                    onPointerMove={handleMainPointerMove}
                    onPointerUp={handleMainPointerUp}
                    onPointerCancel={handleMainPointerCancel}
                    onPointerLeave={handleMainPointerCancel}
                    onContextMenu={(e) => e.preventDefault()}
                    title={isPagesMode ? "Adicionar página" : "Toque para criar tarefa · Segure para opções"}
                    aria-label={isPagesMode ? "Adicionar página" : "Adicionar"}
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>
            </div>
        </>
    );
}
