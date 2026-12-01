// What shows while a page or panel loads: a few soft placeholder bars (still when motion is reduced) and the label.
export default function Loading({ label = "Loading…", compact = false }: { label?: string; compact?: boolean }) {
  return (
    <div className={`ld${compact ? " ld-compact" : ""}`} role="status" aria-live="polite">
      {!compact && (
        <div className="ld-bars" aria-hidden="true">
          <span className="ld-bar ld-head" />
          <span className="ld-bar" />
          <span className="ld-bar" />
          <span className="ld-bar ld-short" />
        </div>
      )}
      <p className="ld-label">{label}</p>
    </div>
  );
}
