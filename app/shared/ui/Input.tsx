import type { InputHTMLAttributes } from "react";
import { cx, UI_INPUT_CLASS } from "./tokens";

export interface UIInputProps extends InputHTMLAttributes<HTMLInputElement> {}

export function UIInput({ className, ...props }: UIInputProps) {
  return <input className={cx(UI_INPUT_CLASS, className)} {...props} />;
}
