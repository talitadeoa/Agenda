export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export const UI_BUTTON_BASE_CLASS = "btn";

export const UI_BUTTON_VARIANT_CLASS = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "bg-red-600 text-white hover:bg-red-700",
  ghost: "bg-transparent text-theme-text-primary hover:bg-theme-hover border border-theme-border",
} as const;

export const UI_BUTTON_SIZE_CLASS = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "",
  lg: "px-4 py-2.5 text-base",
} as const;

export type UIButtonVariant = keyof typeof UI_BUTTON_VARIANT_CLASS;
export type UIButtonSize = keyof typeof UI_BUTTON_SIZE_CLASS;

export const UI_INPUT_CLASS = "input";
export const UI_TEXTAREA_CLASS = "input min-h-24 resize-y";

export const UI_DIALOG_OVERLAY_CLASS = "modal";
export const UI_DIALOG_CONTENT_CLASS = "modal-content";
export const UI_DIALOG_HEADER_CLASS = "modal-header";
export const UI_DIALOG_TITLE_CLASS = "modal-title";
export const UI_DIALOG_CLOSE_CLASS = "modal-close";
export const UI_DIALOG_DESCRIPTION_CLASS = "modal-description";
