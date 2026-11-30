interface PagePinButtonProps {
  pinned: boolean;
  onToggle: () => void;
  className?: string;
}

export function PagePinButton({ pinned, onToggle, className }: PagePinButtonProps) {
  const label = pinned ? "Desafixar página do topo" : "Fixar página no topo";

  return (
    <button
      type="button"
      className={["page-pin-btn", pinned ? "pinned" : "", className ?? ""]
        .filter(Boolean)
        .join(" ")}
      aria-label={label}
      aria-pressed={pinned}
      title={label}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill={pinned ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 17v5" />
        <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
      </svg>
    </button>
  );
}
