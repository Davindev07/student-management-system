/**
 * Lightweight, zero-dependency accessible SVG data visualizations tailored to
 * Scholia's warm editorial palette (light & dark theme semantic tokens).
 */
export interface BarDatum {
  label: string;
  value: number | null;
  meta?: string;
}

export function HorizontalBarChart({
  data,
  unit = "%",
  maxValue = 100,
  emptyLabel = "No measured data yet.",
  tone = "accent"
}: {
  data: BarDatum[];
  unit?: string;
  maxValue?: number;
  emptyLabel?: string;
  tone?: "accent" | "bronze" | "terracotta";
}) {
  if (!data.length) {
    return <p className="text-[0.875rem] text-text-muted m-0">{emptyLabel}</p>;
  }

  const fillClass =
    tone === "bronze"
      ? "bg-secondary"
      : tone === "terracotta"
        ? "bg-danger"
        : "bg-accent";

  return (
    <div className="space-y-3" role="list">
      {data.map((row) => {
        const clamped =
          row.value === null ? 0 : Math.max(0, Math.min(1, row.value / maxValue));
        return (
          <div key={row.label} role="listitem" className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-[0.85rem]">
              <span className="text-text font-medium truncate">{row.label}</span>
              <span className="font-mono text-[0.8rem] tabular-nums text-text-muted shrink-0">
                {row.value === null ? "No data" : `${row.value}${unit}`}
                {row.meta ? ` · ${row.meta}` : ""}
              </span>
            </div>
            <div
              className="h-1.5 w-full rounded-full bg-surface-alt overflow-hidden"
              role="progressbar"
              aria-label={row.label}
              aria-valuenow={row.value ?? undefined}
              aria-valuemin={0}
              aria-valuemax={maxValue}
            >
              <div
                className={`h-full w-full rounded-full bar-scale ${fillClass}`}
                style={{ transform: `scaleX(${clamped})` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SparklineTrend({
  points,
  ariaLabel
}: {
  points: Array<{ date: string; value: number | null }>;
  ariaLabel: string;
}) {
  const valid = points.filter((p): p is { date: string; value: number } => p.value !== null);
  if (valid.length < 2) {
    return (
      <p className="text-[0.875rem] text-text-muted m-0">
        At least two recorded sessions are needed to render a trend line.
      </p>
    );
  }

  const width = 420;
  const height = 112;
  const padX = 16;
  const padY = 14;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = valid.map((p, idx) => ({
    x: padX + (idx / (valid.length - 1)) * innerW,
    y: padY + innerH - (Math.max(0, Math.min(100, p.value)) / 100) * innerH,
    ...p
  }));

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto max-h-[140px] overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="var(--border-subtle)" strokeDasharray="3 3" />
        <line x1={padX} y1={padY + innerH * 0.25} x2={width - padX} y2={padY + innerH * 0.25} stroke="var(--border-subtle)" strokeDasharray="3 3" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="var(--border)" />
        <path d={areaPath} fill="var(--accent-soft)" opacity="0.55" />
        <path d={linePath} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c) => (
          <circle key={c.date} cx={c.x} cy={c.y} r="3.2" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2">
            <title>{`${c.date}: ${c.value}%`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="flex justify-between text-[0.75rem] font-mono text-text-subtle mt-1 tabular-nums">
        <span>{valid[0].date}</span>
        <span>{valid[valid.length - 1].date} ({valid[valid.length - 1].value}%)</span>
      </figcaption>
    </figure>
  );
}
