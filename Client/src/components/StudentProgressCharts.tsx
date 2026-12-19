import { useState } from "react";
import type { ApiDailyActivity } from "../lib/api";
import type { TopicRow } from "../hooks/useTopicStats";

function formatShortDate(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

function shortTopicLabel(name: string): string {
  if (name.length <= 13) return name;
  return `${name.slice(0, 12).trimEnd()}…`;
}

export function StudentProgressCharts({
  dailyActivity,
  rows,
  componentTitle,
}: {
  dailyActivity: ApiDailyActivity[];
  rows: TopicRow[];
  componentTitle: string;
}) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [hoveredTopic, setHoveredTopic] = useState<number | null>(null);

  const total14d = dailyActivity.reduce((s, d) => s + d.count, 0);
  const maxDay = Math.max(...dailyActivity.map((d) => d.count), 4);
  const activeDay = hoveredDay !== null ? dailyActivity[hoveredDay] : null;
  const activeTopic = hoveredTopic !== null ? rows[hoveredTopic] : null;

  const w = 520;
  const h = 164;
  const padL = 30;
  const padR = 10;
  const padT = 12;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slot = dailyActivity.length > 0 ? plotW / dailyActivity.length : plotW;
  const barW = Math.max(8, Math.min(24, slot * 0.62));

  const topicW = Math.max(460, rows.length * 46 + 44);
  const topicPlotW = topicW - padL - padR;
  const topicSlot = rows.length > 0 ? topicPlotW / rows.length : topicPlotW;
  const topicBarW = Math.max(12, Math.min(28, topicSlot * 0.58));
  const targetY = padT + plotH - 0.7 * plotH;

  return (
    <section className="mb-8 grid grid-cols-2 gap-5 max-[960px]:grid-cols-1">
      {/* 14-day practice volume */}
      <div className="rounded-xl border border-line bg-surface px-5 pb-4 pt-[18px]">
        <div className="mb-2.5">
          <h2 className="font-display text-[16px] font-semibold">Practice activity (14 days)</h2>
          <p className="mt-0.5 text-xs text-graphite [font-variant-numeric:tabular-nums]">
            {activeDay ? (
              <>
                <strong className="font-semibold text-ink">{formatShortDate(activeDay.date)}:</strong>{" "}
                {activeDay.count} {activeDay.count === 1 ? "question" : "questions"}
                {activeDay.count > 0 ? ` · ${activeDay.accuracyPct}% avg` : ""}
              </>
            ) : (
              `${total14d} ${total14d === 1 ? "question" : "questions"} solved in the last 14 days`
            )}
          </p>
        </div>

        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Questions solved per day over the last 14 days"
          onMouseLeave={() => setHoveredDay(null)}
        >
          {[0, Math.round(maxDay / 2), maxDay].map((tick) => {
            const y = padT + plotH - (tick / maxDay) * plotH;
            return (
              <g key={tick}>
                <line x1={padL} x2={w - padR} y1={y} y2={y} stroke="var(--color-line)" strokeWidth="1" />
                <text
                  x={padL - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="var(--color-graphite)"
                  fontSize="10"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {dailyActivity.map((d, idx) => {
            const bh = d.count > 0 ? Math.max(3, (d.count / maxDay) * plotH) : 1;
            const x = padL + idx * slot + (slot - barW) / 2;
            const y = padT + plotH - bh;
            const isHovered = hoveredDay === idx;
            const showLabel = idx === 0 || idx === dailyActivity.length - 1 || idx % 3 === 0;
            return (
              <g key={d.date} onMouseEnter={() => setHoveredDay(idx)} className="cursor-pointer">
                <rect
                  x={padL + idx * slot}
                  y={padT}
                  width={slot}
                  height={plotH}
                  fill={isHovered ? "var(--color-tint)" : "transparent"}
                />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={bh}
                  rx="2"
                  fill={
                    d.count === 0
                      ? "var(--color-line)"
                      : isHovered
                        ? "var(--color-ember)"
                        : "var(--color-cobalt)"
                  }
                />
                {showLabel && (
                  <text
                    x={padL + idx * slot + slot / 2}
                    y={h - 6}
                    textAnchor="middle"
                    fill={isHovered ? "var(--color-ink)" : "var(--color-graphite)"}
                    fontSize="10"
                  >
                    {formatShortDate(d.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Topic mastery graph */}
      <div className="rounded-xl border border-line bg-surface px-5 pb-4 pt-[18px]">
        <div className="mb-2.5">
          <h2 className="font-display text-[16px] font-semibold">Topic mastery graph</h2>
          <p className="mt-0.5 text-xs text-graphite [font-variant-numeric:tabular-nums]">
            {activeTopic ? (
              <>
                <strong className="font-semibold text-ink">{activeTopic.name}:</strong>{" "}
                {activeTopic.mastery}% mastery · {activeTopic.attempted}/{activeTopic.total} attempted
              </>
            ) : (
              `${componentTitle} — dashed line marks 70% exam-ready target`
            )}
          </p>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${topicW} ${h}`}
            className="h-auto w-full min-w-[420px] select-none"
            role="img"
            aria-label={`Mastery percentage by topic for ${componentTitle}`}
            onMouseLeave={() => setHoveredTopic(null)}
          >
            {[0, 50, 100].map((tick) => {
              const y = padT + plotH - (tick / 100) * plotH;
              return (
                <g key={tick}>
                  <line x1={padL} x2={topicW - padR} y1={y} y2={y} stroke="var(--color-line)" strokeWidth="1" />
                  <text
                    x={padL - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="var(--color-graphite)"
                    fontSize="10"
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* 70% target line */}
            <line
              x1={padL}
              x2={topicW - padR}
              y1={targetY}
              y2={targetY}
              stroke="var(--color-ember)"
              strokeWidth="1"
              strokeDasharray="4 3"
              opacity="0.7"
            />

            {rows.map((r, idx) => {
              const bh = r.mastery > 0 ? Math.max(3, (r.mastery / 100) * plotH) : 1;
              const x = padL + idx * topicSlot + (topicSlot - topicBarW) / 2;
              const y = padT + plotH - bh;
              const isHovered = hoveredTopic === idx;
              const barColor =
                r.marksPossible === 0
                  ? "var(--color-line)"
                  : r.mastery >= 70
                    ? "var(--color-cobalt)"
                    : "var(--color-ember)";
              return (
                <g key={r.value} onMouseEnter={() => setHoveredTopic(idx)} className="cursor-pointer">
                  <rect
                    x={padL + idx * topicSlot}
                    y={padT}
                    width={topicSlot}
                    height={plotH}
                    fill={isHovered ? "var(--color-tint)" : "transparent"}
                  />
                  <rect x={x} y={y} width={topicBarW} height={bh} rx="2" fill={barColor} />
                  <text
                    x={padL + idx * topicSlot + topicSlot / 2}
                    y={h - 6}
                    textAnchor="middle"
                    fill={isHovered ? "var(--color-ink)" : "var(--color-graphite)"}
                    fontSize="9.5"
                  >
                    {shortTopicLabel(r.name)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
