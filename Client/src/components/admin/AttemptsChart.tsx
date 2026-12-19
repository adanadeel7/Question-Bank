import { useMemo, useState } from "react";

export interface DailyAttemptPoint {
  date: string;
  count: number;
  uniqueUsers: number;
  avgAccuracyPct: number;
}

export interface SubjectAttemptPoint {
  code: number;
  name: string;
  count: number;
  avgAccuracyPct: number;
}

function formatShortDate(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

export function AttemptsChart({
  daily,
  bySubject,
}: {
  daily: DailyAttemptPoint[];
  bySubject: SubjectAttemptPoint[];
}) {
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => daily.slice(-range), [daily, range]);
  const totalInRange = useMemo(() => series.reduce((s, d) => s + d.count, 0), [series]);
  const peakInRange = useMemo(() => Math.max(...series.map((d) => d.count), 0), [series]);
  const maxVal = Math.max(peakInRange, 4);

  const chartWidth = 680;
  const chartHeight = 190;
  const padLeft = 36;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 28;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const yTicks = [0, Math.round(maxVal / 2), maxVal];
  const barSlot = series.length > 0 ? plotW / series.length : plotW;
  const barW = Math.max(6, Math.min(28, barSlot * 0.64));

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;
  const maxSubjectCount = Math.max(...bySubject.map((s) => s.count), 1);

  return (
    <section className="mb-5 grid grid-cols-[minmax(0,1.5fr)_minmax(260px,0.9fr)] gap-5 max-[920px]:grid-cols-1">
      {/* Daily questions solved bar chart */}
      <div className="border border-admin-line bg-surface px-5 pb-4 pt-[18px]">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-[15px] font-semibold">Questions solved by users</h2>
            <p className="mt-0.5 text-[12px] text-admin-graphite [font-variant-numeric:tabular-nums]">
              {activePoint ? (
                <>
                  <strong className="font-semibold text-admin-ink">
                    {formatShortDate(activePoint.date)}:
                  </strong>{" "}
                  {activePoint.count} solved · {activePoint.uniqueUsers} active{" "}
                  {activePoint.uniqueUsers === 1 ? "student" : "students"}
                  {activePoint.count > 0 ? ` · ${activePoint.avgAccuracyPct}% avg` : ""}
                </>
              ) : (
                <>
                  {totalInRange} solved in last {range} days · peak {peakInRange}/day (hover bars for detail)
                </>
              )}
            </p>
          </div>

          <div className="flex border border-admin-line bg-admin-paper">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setRange(days);
                  setHoveredIdx(null);
                }}
                className="cursor-pointer border-r border-admin-line px-2.5 py-1 text-xs font-medium last:border-r-0 [font-variant-numeric:tabular-nums]"
                style={{
                  background: range === days ? "var(--color-admin-ink)" : "transparent",
                  color: range === days ? "#ffffff" : "var(--color-admin-graphite)",
                }}
              >
                {days}d
              </button>
            ))}
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="h-auto w-full min-w-[420px] select-none"
            role="img"
            aria-label={`Daily questions solved over the last ${range} days`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Horizontal grid lines */}
            {yTicks.map((tick) => {
              const y = padTop + plotH - (tick / maxVal) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    x2={chartWidth - padRight}
                    y1={y}
                    y2={y}
                    stroke="#E2E6EC"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="#667085"
                    fontSize="10"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Bars */}
            {series.map((d, idx) => {
              const h = d.count > 0 ? Math.max(3, (d.count / maxVal) * plotH) : 1;
              const x = padLeft + idx * barSlot + (barSlot - barW) / 2;
              const y = padTop + plotH - h;
              const isHovered = hoveredIdx === idx;
              const showLabel =
                range === 7 ||
                idx === 0 ||
                idx === series.length - 1 ||
                idx % (range === 14 ? 3 : 6) === 0;

              return (
                <g
                  key={d.date}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  className="cursor-pointer"
                >
                  {/* Full-height invisible hit target for easy hovering */}
                  <rect
                    x={padLeft + idx * barSlot}
                    y={padTop}
                    width={barSlot}
                    height={plotH}
                    fill={isHovered ? "rgba(59,91,219,0.06)" : "transparent"}
                  />
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    fill={
                      d.count === 0
                        ? "#D5DCE4"
                        : isHovered
                          ? "#B85708"
                          : "#3B5BDB"
                    }
                  />
                  {showLabel && (
                    <text
                      x={padLeft + idx * barSlot + barSlot / 2}
                      y={chartHeight - 8}
                      textAnchor="middle"
                      fill={isHovered ? "#101827" : "#667085"}
                      fontSize="10"
                      fontWeight={isHovered ? "600" : "400"}
                    >
                      {formatShortDate(d.date)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Questions solved by subject */}
      <div className="border border-admin-line bg-surface px-5 pb-4 pt-[18px]">
        <div className="mb-3">
          <h2 className="font-display text-[15px] font-semibold">Solved by subject</h2>
          <p className="mt-0.5 text-[12px] text-admin-graphite">
            All-time user attempts and average score per subject.
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-admin-line pt-3">
          {bySubject.map((s) => {
            const widthPct = s.count > 0 ? Math.max(4, Math.round((s.count / maxSubjectCount) * 100)) : 0;
            return (
              <div key={s.code}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="font-medium text-admin-ink">
                    {s.name}{" "}
                    <span className="text-xs font-normal text-admin-graphite">{s.code}</span>
                  </span>
                  <span className="text-xs text-admin-graphite [font-variant-numeric:tabular-nums]">
                    <strong className="font-semibold text-admin-ink">{s.count}</strong>
                    {s.count > 0 ? ` · ${s.avgAccuracyPct}%` : ""}
                  </span>
                </div>
                <div className="h-[7px] w-full overflow-hidden bg-admin-line">
                  <div
                    className="h-full"
                    style={{
                      width: `${widthPct}%`,
                      background: "var(--color-cobalt)",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
