import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

interface ConfettiPiece {
  id: string;
  left: number;
  delay: number;
  duration: number;
  drift: number;
  hue: number;
  rotate: number;
  width: number;
  height: number;
  radius: string;
}

interface CelebrationProps {
  trigger: number;
  label?: string | null;
  /**
   * Portão de exibição: retorna `false` quando este evento já foi animado.
   * Evita repetir o confete ao remontar o overlay (ex.: voltando de Páginas).
   */
  claim?: (trigger: number) => boolean;
}

const CONFETTI_COUNT = 90;

export function Celebration({ trigger, label, claim }: CelebrationProps) {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);
  const [visible, setVisible] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const shouldReduceMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const scheduleHide = (delay: number) => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => {
      hideTimeoutRef.current = null;
      setVisible(false);
    }, delay);
  };

  // O timer de esconder vive fora do efeito: reexecutar o efeito (StrictMode)
  // não pode cancelar o timer da animação que já está em curso.
  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (trigger <= 0) return;
    if (claim && !claim(trigger)) return;

    if (shouldReduceMotion) {
      setPieces([]);
      setVisible(true);
      scheduleHide(1200);
      return;
    }

    const nextPieces: ConfettiPiece[] = Array.from({ length: CONFETTI_COUNT }, (_, index) => {
      const size = 6 + Math.random() * 8;
      const isCircle = Math.random() > 0.7;
      return {
        id: `${trigger}-${index}`,
        left: Math.random() * 100,
        delay: Math.random() * 0.35,
        duration: 1.6 + Math.random() * 1.2,
        drift: (Math.random() * 2 - 1) * 80,
        hue: Math.floor(200 + Math.random() * 140),
        rotate: Math.floor(Math.random() * 360),
        width: size,
        height: isCircle ? size : size * 1.35,
        radius: isCircle ? "999px" : "3px",
      };
    });

    setPieces(nextPieces);
    setVisible(true);
    scheduleHide(2600);
  }, [trigger, shouldReduceMotion, claim]);

  if (!visible) return null;

  return (
    <div className="celebration-overlay" aria-live="polite" aria-atomic="true">
      {label && (
        <div className="celebration-badge">
          {label}
        </div>
      )}
      <div className="confetti-layer">
        {pieces.map((piece) => (
          <span
            key={piece.id}
            className="confetti-piece"
            style={{
              "--confetti-x": `${piece.left}vw`,
              "--confetti-delay": `${piece.delay}s`,
              "--confetti-duration": `${piece.duration}s`,
              "--confetti-drift": `${piece.drift}px`,
              "--confetti-hue": `${piece.hue}deg`,
              "--confetti-rotate": `${piece.rotate}deg`,
              "--confetti-w": `${piece.width}px`,
              "--confetti-h": `${piece.height}px`,
              "--confetti-radius": piece.radius,
            } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
