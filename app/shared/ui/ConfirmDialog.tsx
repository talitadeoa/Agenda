import { UIButton } from "./Button";
import {
  UIDialog,
  UIDialogBody,
  UIDialogDescription,
  UIDialogHeader,
} from "./Dialog";
import { cx, type UIButtonVariant } from "./tokens";

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: UIButtonVariant;
  contentClassName?: string;
  overlayClassName?: string;
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  confirmVariant = "danger",
  contentClassName,
  overlayClassName,
}: ConfirmDialogProps) {
  return (
    <UIDialog
      isOpen={isOpen}
      onClose={onCancel}
      overlayClassName={overlayClassName}
      contentClassName={cx("w-full max-w-md", contentClassName)}
    >
      <UIDialogHeader title={title} onClose={onCancel} />
      <UIDialogBody className="pt-0">
        <UIDialogDescription>{message}</UIDialogDescription>
        <div className="flex gap-2 justify-end mt-4">
          <UIButton variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </UIButton>
          <UIButton variant={confirmVariant} onClick={onConfirm}>
            {confirmLabel}
          </UIButton>
        </div>
      </UIDialogBody>
    </UIDialog>
  );
}
