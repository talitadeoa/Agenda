import { useEffect } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import {
  cx,
  UI_DIALOG_CLOSE_CLASS,
  UI_DIALOG_CONTENT_CLASS,
  UI_DIALOG_DESCRIPTION_CLASS,
  UI_DIALOG_HEADER_CLASS,
  UI_DIALOG_OVERLAY_CLASS,
  UI_DIALOG_TITLE_CLASS,
} from "./tokens";

export interface UIDialogProps {
  isOpen: boolean;
  onClose?: () => void;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  overlayClassName?: string;
  contentClassName?: string;
  children: ReactNode;
}

export function UIDialog({
  isOpen,
  onClose,
  closeOnOverlayClick = true,
  closeOnEscape = true,
  overlayClassName,
  contentClassName,
  children,
}: UIDialogProps) {
  useEffect(() => {
    if (!isOpen || !onClose || !closeOnEscape) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, closeOnEscape]);

  useEffect(() => {
    if (!isOpen) return;

    const previousHtmlOverflow = document.documentElement.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const previousBodyOverscroll = document.body.style.overscrollBehavior;

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "contain";

    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.overscrollBehavior = previousBodyOverscroll;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className={cx(UI_DIALOG_OVERLAY_CLASS, overlayClassName)}
      onClick={() => {
        if (closeOnOverlayClick) onClose?.();
      }}
      role="presentation"
    >
      <div
        className={cx(UI_DIALOG_CONTENT_CLASS, contentClassName)}
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export interface UIDialogHeaderProps {
  title: ReactNode;
  onClose?: () => void;
  className?: string;
  titleClassName?: string;
  closeLabel?: string;
}

export function UIDialogHeader({
  title,
  onClose,
  className,
  titleClassName,
  closeLabel = "Fechar",
}: UIDialogHeaderProps) {
  return (
    <div className={cx(UI_DIALOG_HEADER_CLASS, className)}>
      <h3 className={cx(UI_DIALOG_TITLE_CLASS, titleClassName)}>{title}</h3>
      {onClose && (
        <button
          type="button"
          className={UI_DIALOG_CLOSE_CLASS}
          onClick={onClose}
          aria-label={closeLabel}
        >
          ×
        </button>
      )}
    </div>
  );
}

export interface UIDialogBodyProps extends HTMLAttributes<HTMLDivElement> {}

export function UIDialogBody({ className, ...props }: UIDialogBodyProps) {
  return <div className={cx("px-6 pb-6", className)} {...props} />;
}

export interface UIDialogDescriptionProps
  extends HTMLAttributes<HTMLParagraphElement> {}

export function UIDialogDescription({
  className,
  ...props
}: UIDialogDescriptionProps) {
  return (
    <p className={cx(UI_DIALOG_DESCRIPTION_CLASS, className)} {...props} />
  );
}
