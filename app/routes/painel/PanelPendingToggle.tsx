interface PanelPendingToggleProps {
  open: boolean;
  count: number;
  loaded: boolean;
  onToggle: () => void;
}

export function PanelPendingToggle({
  open,
  count,
  loaded,
  onToggle,
}: PanelPendingToggleProps) {
  return (
    <button
      type="button"
      className="panel-pending-toggle"
      aria-expanded={open}
      aria-controls="panel-pending-body"
      onClick={onToggle}
    >
      <span className="panel-pending-toggle-main">
        <span className="panel-pending-toggle-label">Pendências</span>
        <span className="panel-pending-toggle-count">
          {loaded ? count : "…"}
        </span>
      </span>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`panel-pending-toggle-chevron${open ? " is-expanded" : ""}`}
      >
        <polyline points="9 6 15 12 9 18" />
      </svg>
    </button>
  );
}
