import type { ButtonHTMLAttributes, ReactNode } from "react";
import {
  cx,
  UI_BUTTON_BASE_CLASS,
  UI_BUTTON_SIZE_CLASS,
  UI_BUTTON_VARIANT_CLASS,
  type UIButtonSize,
  type UIButtonVariant,
} from "./tokens";

export interface UIButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: UIButtonVariant;
  size?: UIButtonSize;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function UIButton({
  variant = "primary",
  size = "md",
  fullWidth = false,
  leadingIcon,
  trailingIcon,
  className,
  children,
  ...props
}: UIButtonProps) {
  const classes = cx(
    UI_BUTTON_BASE_CLASS,
    UI_BUTTON_VARIANT_CLASS[variant],
    UI_BUTTON_SIZE_CLASS[size],
    fullWidth && "w-full",
    className,
  );

  return (
    <button className={classes} {...props}>
      {leadingIcon}
      {children}
      {trailingIcon}
    </button>
  );
}
