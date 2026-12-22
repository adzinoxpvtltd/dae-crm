/** Slow drifting colour clouds behind the whole app. Pure CSS, so it costs almost nothing. */
export function AuroraBackground() {
  return (
    <div aria-hidden className="aurora print:hidden">
      <span className="aurora-blob aurora-a" />
      <span className="aurora-blob aurora-b" />
      <span className="aurora-blob aurora-c" />
      <span className="aurora-grid" />
    </div>
  );
}
