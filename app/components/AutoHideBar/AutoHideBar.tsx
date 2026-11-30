import type { ReactNode } from "react";
import {
  useAutoHideBar,
  type AutoHideOrientation,
} from "@shared/hooks/useAutoHideBar";

interface AutoHideBarProps {
  orientation: AutoHideOrientation;
  enabled?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Envolve a barra de navegação do desktop e deixa o espaço dela animável.
 * Com `enabled`, a barra recolhe e volta quando o ponteiro encosta na borda
 * (topo na horizontal, esquerda na vertical).
 */
export function AutoHideBar({
  orientation,
  enabled = true,
  className,
  children,
}: AutoHideBarProps) {
  const { isHidden, slotRef, slotStyle, onFocus, onBlur } = useAutoHideBar({
    orientation,
    enabled,
  });

  const classes = [
    "auto-hide-bar-slot",
    `auto-hide-bar-slot--${orientation}`,
    isHidden ? "is-hidden" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={slotRef}
      className={classes}
      style={slotStyle}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="auto-hide-bar-content">{children}</div>
    </div>
  );
}
