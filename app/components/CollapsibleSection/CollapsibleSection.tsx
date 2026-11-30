import { useState } from "react";
import type { ReactNode } from "react";

interface CollapsibleSectionProps {
  title: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: ReactNode;
}

export function CollapsibleSection({
  title,
  badge,
  defaultOpen = false,
  open,
  onOpenChange,
  className,
  children,
}: CollapsibleSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open ?? internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    onOpenChange?.(next);
    if (open === undefined) setInternalOpen(next);
  };

  return (
    <div className={`collapsible-section ${isOpen ? "open" : ""} ${className ?? ""}`.trim()}>
      <button
        type="button"
        className="collapsible-section-header"
        onClick={handleToggle}
        aria-expanded={isOpen}
      >
        <span className="collapsible-section-title">{title}</span>
        {badge !== undefined && badge !== null && (
          <span className="collapsible-section-badge">{badge}</span>
        )}
        <svg
          className="collapsible-section-chevron"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && <div className="collapsible-section-body">{children}</div>}
    </div>
  );
}
