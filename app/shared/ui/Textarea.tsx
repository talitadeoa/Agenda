import type { TextareaHTMLAttributes } from "react";
import { cx, UI_TEXTAREA_CLASS } from "./tokens";

export interface UITextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {}

export function UITextarea({ className, ...props }: UITextareaProps) {
  return <textarea className={cx(UI_TEXTAREA_CLASS, className)} {...props} />;
}
