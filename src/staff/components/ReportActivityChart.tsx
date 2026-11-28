import type { StaffDailyActivityPoint } from '../types/staff';
import { StatusBadge } from './StatusBadge';

export interface ReportActivityChartProps {
  data: StaffDailyActivityPoint[];
}

export function ReportActivityChart({ data }: ReportActivityChartProps) {
  const maxTotal = Math.max(1, ...data.map((d) => d.total));
  const chartHeight = 148;
  const barWidth = 26;
  const gap = 28;
  const leftPad = 28;
  const width = Math.max(320, leftPad + data.length * (barWidth + gap) + 12);

  // Polyline points for daily total trend
  const linePoints = data
    .map((d, idx) => {
      const cx = leftPad + idx * (barWidth + gap) + barWidth / 2;
      const cy = chartHeight - (d.total / maxTotal) * (chartHeight - 24) - 8;
      return `${cx},${cy}`;
    })
    .join(' ');

  return (
    <div className="staff-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Report Activity</h3>
          <p className="text-xs text-slate-500">
            Daily intake trend & category mix (Sample Dataset)
          </p>
        </div>
        <StatusBadge label="DEMO DATA" tone="pending" />
      </div>

      <div className="overflow-x-auto">
        <p className="sr-only">
          Daily report activity across {data.length} day(s):{' '}
          {data.map((d) => `${d.label}: ${d.total} total`).join('; ')}.
        </p>
        <svg
          viewBox={`0 0 ${width} ${chartHeight + 28}`}
          className="w-full min-w-[320px] h-48"
          role="img"
          aria-label="Daily report activity bar and trend chart"
        >
          <title>Daily report activity bar and trend chart</title>
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((ratio) => {
            const y = chartHeight - ratio * (chartHeight - 24) - 8;
            const tickVal = Math.round(ratio * maxTotal);
            return (
              <g key={ratio}>
                <line
                  x1={leftPad - 6}
                  y1={y}
                  x2={width - 8}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text
                  x={leftPad - 10}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748b"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {/* Stacked bars per day */}
          {data.map((d, idx) => {
            const x = leftPad + idx * (barWidth + gap);
            const scale = (chartHeight - 24) / maxTotal;
            const hEmg = d.emergency * scale;
            const hDmg = d.damage * scale;
            const hMp = d.missing * scale;
            const baseY = chartHeight - 8;

            return (
              <g key={d.date}>
                {/* Emergency (bottom) */}
                {hEmg > 0 && (
                  <rect
                    x={x}
                    y={baseY - hEmg}
                    width={barWidth}
                    height={hEmg}
                    rx="2"
                    fill="#dc2626"
                  />
                )}
                {/* Personal Damage (middle) */}
                {hDmg > 0 && (
                  <rect
                    x={x}
                    y={baseY - hEmg - hDmg}
                    width={barWidth}
                    height={hDmg}
                    rx="2"
                    fill="#ea580c"
                  />
                )}
                {/* Missing Persons (top) */}
                {hMp > 0 && (
                  <rect
                    x={x}
                    y={baseY - hEmg - hDmg - hMp}
                    width={barWidth}
                    height={hMp}
                    rx="2"
                    fill="#1d4ed8"
                  />
                )}

                <text
                  x={x + barWidth / 2}
                  y={chartHeight + 14}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#475569"
                >
                  {d.label}
                </text>
              </g>
            );
          })}

          {/* Daily trend line */}
          {data.length > 1 && (
            <polyline
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.75"
              points={linePoints}
            />
          )}
          {data.map((d, idx) => {
            const cx = leftPad + idx * (barWidth + gap) + barWidth / 2;
            const cy = chartHeight - (d.total / maxTotal) * (chartHeight - 24) - 8;
            return (
              <circle
                key={`pt-${d.date}`}
                cx={cx}
                cy={cy}
                r="3"
                fill="#0f172a"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 flex-wrap text-xs text-slate-600 pt-1 border-t border-slate-100">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-red-600" aria-hidden="true" />
          Emergency
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-orange-600" aria-hidden="true" />
          Personal Damage
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-blue-700" aria-hidden="true" />
          Missing Persons
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-900" aria-hidden="true" />
          Daily Total Trend
        </span>
      </div>
    </div>
  );
}
