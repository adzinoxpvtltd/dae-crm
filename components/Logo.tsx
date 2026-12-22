/* Brand mark lives in /public/brand (dae-mark-clean.png = transparent DAE wordmark).
   To change the logo, replace that file. Plain <img>: the file is tiny and fixed. */

/** DAE wordmark only, on a transparent background. `size` is the height in pixels. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/dae-mark-clean.png"
      alt="Digital Ads Expert"
      width={Math.round(size * (578 / 186))}
      height={size}
      style={{ height: size, width: "auto", filter: "drop-shadow(0 6px 18px rgb(76 99 255 / 0.45))" }}
      className="shrink-0"
    />
  );
}

/** DAE wordmark with "Digital Ads Expert" set underneath. `width` is the mark width in pixels. */
export function Logo({ stacked = false, width }: { stacked?: boolean; width?: number }) {
  const w = width ?? (stacked ? 120 : 72);
  const h = Math.round(w * (186 / 578));
  return (
    <div className={`flex shrink-0 ${stacked ? "flex-col items-center gap-2 text-center" : "items-center gap-3"}`}>
      <LogoMark size={h} />
      <div className={stacked ? "" : "border-l border-line pl-3"}>
        <p className="whitespace-nowrap text-[13px] font-extrabold leading-none tracking-tight text-strong">Digital Ads Expert</p>
        <p className="mt-1 text-[10px] font-semibold uppercase leading-none tracking-[0.2em] text-muted">CRM Suite</p>
      </div>
    </div>
  );
}
