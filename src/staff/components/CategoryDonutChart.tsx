import type { StaffCategoryBreakdownItem } from '../types/staff';
import { StatusBadge } from './StatusBadge';

export interface CategoryDonutChartProps {
  categories: StaffCategoryBreakdownItem[];
  totalCount: number;
}

export function CategoryDonutChart({
  categories,
  totalCount,
}: CategoryDonutChartProps) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = totalCount > 0 ? totalCount : 1;

  let cumulativeOffset = 0;

  return (
    <div className="staff-card p-5 space-y-4 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Report Category Distribution
          </h3>
          <p className="text-xs text-slate-500">
            Derived from centralized sample dataset
          </p>
        </div>
        <StatusBadge label="DEMO DATA" tone="neutral" />
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
        <p className="sr-only">
          Category distribution across {totalCount} reports:{' '}
          {categories.map((c) => `${c.category}: ${c.count} (${c.percentage}%)`).join(', ')}.
        </p>
        <div className="relative h-36 w-36 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 140 140"
            className="h-36 w-36 -rotate-90"
            role="img"
            aria-label="Report category distribution donut chart"
          >
            <title>Report category distribution donut chart</title>
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth="18"
            />
            {categories.map((cat) => {
              const fraction = cat.count / safeTotal;
              const dashLength = fraction * circumference;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += dashLength;
              if (cat.count === 0) return null;
              return (
                <circle
                  key={cat.category}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke={cat.accentColor}
                  strokeWidth="18"
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold text-slate-900 leading-none">
              {totalCount}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mt-1">
              Reports
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-3">
          {categories.map((cat) => (
            <div key={cat.category} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.accentColor }}
                    aria-hidden="true"
                  />
                  {cat.category}
                </span>
                <span className="font-mono text-slate-600">
                  {cat.count} ({cat.percentage}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${cat.percentage}%`,
                    backgroundColor: cat.accentColor,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
