export const ANALYSIS_REPORT_EXPORT_LABELS = ["HTML report", "PDF report"] as const;

export interface WeeklyReportExportCounts {
  succeeded: number;
  failed: number;
}

export interface WeeklyReportExportPoint {
  weekStart: string;
  label: string;
  succeeded: number;
  failed: number;
  total: number;
  successRate: number | null;
  current: boolean;
}

type WeeklyCounts = Record<string, WeeklyReportExportCounts>;

const STORAGE_KEY = "dataiq.weekly-report-exports.v2";
const LEGACY_STORAGE_KEY = "dataiq.weekly-report-exports.v1";
const CHANGE_EVENT = "dataiq:weekly-report-exports-change";

export function isAnalysisReportExport(label: string): boolean {
  return ANALYSIS_REPORT_EXPORT_LABELS.some((reportLabel) => reportLabel === label);
}

function weekStartDate(timestamp: number): Date {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
}

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseCounts(raw: string | null): WeeklyCounts {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const counts: WeeklyCounts = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
        counts[key] = { succeeded: value, failed: 0 };
        continue;
      }
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const succeeded = "succeeded" in value ? value.succeeded : 0;
      const failed = "failed" in value ? value.failed : 0;
      counts[key] = {
        succeeded:
          typeof succeeded === "number" && Number.isSafeInteger(succeeded) && succeeded >= 0
            ? succeeded
            : 0,
        failed:
          typeof failed === "number" && Number.isSafeInteger(failed) && failed >= 0
            ? failed
            : 0,
      };
    }
    return counts;
  } catch {
    return {};
  }
}

function readCounts(): WeeklyCounts {
  if (typeof window === "undefined") return {};
  try {
    const currentCounts = parseCounts(window.localStorage.getItem(STORAGE_KEY));
    if (Object.keys(currentCounts).length > 0) return currentCounts;
    return parseCounts(window.localStorage.getItem(LEGACY_STORAGE_KEY));
  } catch {
    return {};
  }
}

/** Record a successful or terminally failed HTML/PDF report independently of job cleanup. */
export function recordReportExportOutcome(
  label: string,
  outcome: keyof WeeklyReportExportCounts,
  completedAt = Date.now(),
): boolean {
  if (!isAnalysisReportExport(label) || typeof window === "undefined") return false;
  const counts = readCounts();
  const key = dateKey(weekStartDate(completedAt));
  const week = counts[key] ?? { succeeded: 0, failed: 0 };
  counts[key] = { ...week, [outcome]: week[outcome] + 1 };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(counts));
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

/** Backwards-compatible helper for callers that only record successful reports. */
export function recordSuccessfulReportExport(label: string, completedAt = Date.now()): boolean {
  return recordReportExportOutcome(label, "succeeded", completedAt);
}

export function buildWeeklyReportExportTrend(
  counts: WeeklyCounts,
  now = Date.now(),
  numberOfWeeks = 8,
): WeeklyReportExportPoint[] {
  const weeks = Math.max(1, Math.floor(numberOfWeeks));
  const currentWeek = weekStartDate(now);
  const firstWeek = new Date(currentWeek);
  firstWeek.setDate(firstWeek.getDate() - (weeks - 1) * 7);

  return Array.from({ length: weeks }, (_, index) => {
    const week = new Date(firstWeek);
    week.setDate(firstWeek.getDate() + index * 7);
    const key = dateKey(week);
    const weekCounts = counts[key] ?? { succeeded: 0, failed: 0 };
    const succeeded =
      Number.isSafeInteger(weekCounts.succeeded) && weekCounts.succeeded > 0
        ? weekCounts.succeeded
        : 0;
    const failed =
      Number.isSafeInteger(weekCounts.failed) && weekCounts.failed > 0 ? weekCounts.failed : 0;
    const total = succeeded + failed;
    return {
      weekStart: key,
      label: week.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      succeeded,
      failed,
      total,
      successRate: total > 0 ? (succeeded / total) * 100 : null,
      current: index === weeks - 1,
    };
  });
}

export function getWeeklyReportExportTrend(now = Date.now()): WeeklyReportExportPoint[] {
  return buildWeeklyReportExportTrend(readCounts(), now);
}

export function subscribeWeeklyReportExports(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}