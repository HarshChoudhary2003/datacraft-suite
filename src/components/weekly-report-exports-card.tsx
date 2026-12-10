import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, TrendingUp } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { tooltipStyle } from "@/lib/chart-theme";
import {
  getWeeklyReportExportTrend,
  subscribeWeeklyReportExports,
  type WeeklyReportExportFormat,
  type WeeklyReportExportPoint,
} from "@/lib/weekly-report-exports";

function formatRate(rate: number | null): string {
  return rate === null ? "—" : `${rate.toFixed(1)}%`;
}

function formatSigned(value: number, suffix = ""): string {
  return `${value > 0 ? "+" : ""}${value}${suffix}`;
}

function FormatReliabilityTrend({
  weeks,
  format,
  label,
}: {
  weeks: WeeklyReportExportPoint[];
  format: WeeklyReportExportFormat;
  label: string;
}) {
  const points = weeks.map((week) => ({
    label: week.label,
    failed: week[format].failed,
    successRate: week[format].successRate,
  }));
  const current = points.at(-1);
  const previous = points.at(-2);
  const failureChange = (current?.failed ?? 0) - (previous?.failed ?? 0);
  const rateChange =
    current?.successRate !== null && current?.successRate !== undefined &&
    previous?.successRate !== null && previous?.successRate !== undefined
      ? current.successRate - previous.successRate
      : null;
  const rateChangeTone =
    rateChange === null || rateChange === 0
      ? "text-muted-foreground"
      : rateChange > 0
        ? "text-chart-4"
        : "text-destructive";
  const failureChangeTone =
    failureChange === 0
      ? "text-muted-foreground"
      : failureChange > 0
        ? "text-destructive"
        : "text-chart-4";

  return (
    <section className="min-w-0 space-y-3 border-t border-border/50 pt-4" aria-labelledby={`${format}-reliability-title`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 id={`${format}-reliability-title`} className="text-sm font-semibold">
          {label} reliability
        </h3>
        <div className="grid min-w-48 grid-cols-2 gap-4">
          <div>
            <div className="text-[11px] font-medium text-muted-foreground">This week rate</div>
            <div className="mt-0.5 text-xl font-bold tabular-nums text-foreground" aria-live="polite">
              {formatRate(current?.successRate ?? null)}
            </div>
            <p className={`text-[11px] ${rateChangeTone}`}>
              {rateChange === null
                ? "No prior rate"
                : `${formatSigned(Number(rateChange.toFixed(1)), " pp")} vs last week`}
            </p>
          </div>
          <div>
            <div className="text-[11px] font-medium text-muted-foreground">Failed</div>
            <div className={`mt-0.5 text-xl font-bold tabular-nums ${current?.failed ? "text-destructive" : "text-foreground"}`} aria-live="polite">
              {current?.failed ?? 0}
            </div>
            <p className={`text-[11px] ${failureChangeTone}`}>
              {formatSigned(failureChange)} vs last week
            </p>
          </div>
        </div>
      </div>

      <div
        className="h-36 min-w-0"
        role="img"
        aria-label={`${label} weekly success rate and failed exports over the last eight weeks`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 2, bottom: 0, left: -18 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              minTickGap={18}
            />
            <YAxis
              yAxisId="failures"
              allowDecimals={false}
              width={34}
              tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="rate"
              orientation="right"
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              width={38}
              tickFormatter={(value: number) => `${value}%`}
              tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value, name) =>
                name === "Success rate"
                  ? [value === null ? "—" : `${Number(value).toFixed(1)}%`, name]
                  : [`${value} reports`, name]
              }
              labelFormatter={(value) => `Week of ${value}`}
            />
            <Bar yAxisId="failures" dataKey="failed" name="Failed" fill="var(--destructive)" radius={[2, 2, 0, 0]} />
            <Line
              yAxisId="rate"
              type="monotone"
              dataKey="successRate"
              name="Success rate"
              stroke="var(--chart-2)"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "var(--chart-2)", strokeWidth: 0 }}
              activeDot={{ r: 5, stroke: "var(--background)", strokeWidth: 2 }}
              connectNulls={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function WeeklyReportExportsCard() {
  const [weeks, setWeeks] = useState<WeeklyReportExportPoint[] | null>(null);

  useEffect(() => {
    const refresh = () => setWeeks(getWeeklyReportExportTrend());
    refresh();
    return subscribeWeeklyReportExports(refresh);
  }, []);

  if (!weeks) return null;

  const current = weeks.at(-1);
  const previous = weeks.at(-2);
  const succeeded = current?.succeeded ?? 0;
  const failed = current?.failed ?? 0;
  const rate = current?.successRate ?? null;
  const successChange = succeeded - (previous?.succeeded ?? 0);
  const failureChange = failed - (previous?.failed ?? 0);
  const rateChange =
    current?.successRate !== null && current?.successRate !== undefined &&
    previous?.successRate !== null && previous?.successRate !== undefined
      ? current.successRate - previous.successRate
      : null;
  const rateChangeTone =
    rateChange === null || rateChange === 0
      ? "text-muted-foreground"
      : rateChange > 0
        ? "text-chart-4"
        : "text-destructive";
  const failureChangeTone =
    failureChange === 0
      ? "text-muted-foreground"
      : failureChange > 0
        ? "text-destructive"
        : "text-chart-4";
  const hasReports = weeks.some((week) => week.total > 0);

  return (
    <section className="neo p-4 sm:p-5 space-y-4" aria-labelledby="weekly-report-exports-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center border border-primary/25 bg-primary/10 text-primary">
            <TrendingUp className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 id="weekly-report-exports-title" className="font-semibold text-sm">
              Weekly report exports
            </h2>
            <p className="text-xs text-muted-foreground">Analysis reports exported each week</p>
          </div>
        </div>
        <Link
          to="/export"
          className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Export report <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-muted-foreground">Successful</div>
          <div className="mt-1 text-3xl font-black tabular-nums text-foreground" aria-live="polite">
            {succeeded}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {formatSigned(successChange)} vs last week
          </p>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-muted-foreground">Success rate</div>
          <div className="mt-1 text-3xl font-black tabular-nums text-foreground" aria-live="polite">
            {formatRate(rate)}
          </div>
          <p className={`mt-1 text-[11px] ${rateChangeTone}`}>
            {rateChange === null ? "No prior rate to compare" : `${formatSigned(Number(rateChange.toFixed(1)), " pp")} vs last week`}
          </p>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-muted-foreground">Failed</div>
          <div className={`mt-1 text-3xl font-black tabular-nums ${failed > 0 ? "text-destructive" : "text-foreground"}`} aria-live="polite">
            {failed}
          </div>
          <p className={`mt-1 text-[11px] ${failureChangeTone}`}>
            {formatSigned(failureChange)} vs last week
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground" aria-hidden="true">
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-4" />Successful</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-destructive" />Failed</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-chart-2" />Success rate</span>
        </div>
        <div
          className="h-40 min-w-0"
          role="img"
          aria-label="Successful and failed report exports, with the success rate, over the last eight weeks"
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={weeks} margin={{ top: 8, right: 2, bottom: 0, left: -18 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                minTickGap={18}
              />
              <YAxis
                yAxisId="reports"
                allowDecimals={false}
                width={34}
                tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="rate"
                orientation="right"
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                width={38}
                tickFormatter={(value: number) => `${value}%`}
                tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(value, name) =>
                  name === "Success rate"
                    ? [`${Number(value).toFixed(1)}%`, name]
                    : [`${value} reports`, name]
                }
                labelFormatter={(label) => `Week of ${label}`}
              />
              <Bar yAxisId="reports" dataKey="succeeded" name="Successful" fill="var(--chart-4)" radius={[2, 2, 0, 0]} />
              <Bar yAxisId="reports" dataKey="failed" name="Failed" fill="var(--destructive)" radius={[2, 2, 0, 0]} />
              <Line
                yAxisId="rate"
                type="monotone"
                dataKey="successRate"
                name="Success rate"
                stroke="var(--chart-2)"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "var(--chart-2)", strokeWidth: 0 }}
                activeDot={{ r: 5, stroke: "var(--background)", strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2" aria-label="Reliability by report format">
        <FormatReliabilityTrend weeks={weeks} format="html" label="HTML" />
        <FormatReliabilityTrend weeks={weeks} format="pdf" label="PDF" />
      </div>

      <p className="border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
        {hasReports
          ? "History is saved in this browser. Older combined totals aren't attributed to either format."
          : "Tracking starts with your next completed or terminally failed HTML/PDF report; earlier outcomes aren't included."}
      </p>
    </section>
  );
}