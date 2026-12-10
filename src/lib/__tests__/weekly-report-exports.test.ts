import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildWeeklyReportExportTrend,
  getWeeklyReportExportTrend,
  isAnalysisReportExport,
} from "@/lib/weekly-report-exports";
import { enqueueExportJob, getExportJobs, subscribeExportJobs } from "@/lib/export-jobs";

afterEach(() => {
  vi.unstubAllGlobals();
});

function waitForTerminalJob(id: string) {
  return new Promise<void>((resolve) => {
    const unsubscribe = subscribeExportJobs(() => {
      const job = getExportJobs().find((item) => item.id === id);
      if (job?.status === "done" || job?.status === "failed") {
        unsubscribe();
        resolve();
      }
    });
  });
}

describe("weekly report export metric", () => {
  it("counts analysis report formats, not notebooks or data workbooks", () => {
    expect(isAnalysisReportExport("HTML report")).toBe(true);
    expect(isAnalysisReportExport("PDF report")).toBe(true);
    expect(isAnalysisReportExport("Jupyter notebook")).toBe(false);
    expect(isAnalysisReportExport("Excel workbook")).toBe(false);
  });

  it("groups counts into Monday-start weeks and shows the current week", () => {
    const now = new Date(2026, 10, 4, 12).getTime(); // Wednesday, Nov 4
    const trend = buildWeeklyReportExportTrend(
      {
        "2026-10-26": { succeeded: 3, failed: 0 },
        "2026-11-02": { succeeded: 5, failed: 0 },
      },
      now,
    );
    expect(trend).toHaveLength(8);
    expect(trend.at(-2)).toMatchObject({
      weekStart: "2026-10-26",
      succeeded: 3,
      failed: 0,
      total: 3,
      successRate: 100,
      current: false,
    });
    expect(trend.at(-1)).toMatchObject({
      weekStart: "2026-11-02",
      succeeded: 5,
      failed: 0,
      total: 5,
      successRate: 100,
      current: true,
    });
  });

  it("calculates success rate from completed and terminally failed reports", () => {
    const trend = buildWeeklyReportExportTrend(
      { "2026-11-02": { succeeded: 3, failed: 2 } },
      new Date(2026, 10, 4, 12).getTime(),
      1,
    );
    expect(trend[0]).toMatchObject({ succeeded: 3, failed: 2, total: 5, successRate: 60 });
  });

  it("keeps HTML and PDF weekly reliability separate for comparison", () => {
    const trend = buildWeeklyReportExportTrend(
      {
        "2026-11-02": {
          html: { succeeded: 3, failed: 1 },
          pdf: { succeeded: 1, failed: 3 },
          legacy: { succeeded: 0, failed: 0 },
        },
      },
      new Date(2026, 10, 4, 12).getTime(),
      1,
    );
    expect(trend[0]?.html).toMatchObject({ succeeded: 3, failed: 1, total: 4, successRate: 75 });
    expect(trend[0]?.pdf).toMatchObject({ succeeded: 1, failed: 3, total: 4, successRate: 25 });
    expect(trend[0]).toMatchObject({ succeeded: 4, failed: 4, total: 8, successRate: 50 });
  });

  it("leaves the success rate empty when the week has no report outcomes", () => {
    const trend = buildWeeklyReportExportTrend({}, new Date(2026, 10, 4, 12).getTime(), 1);
    expect(trend[0]).toMatchObject({ succeeded: 0, failed: 0, total: 0, successRate: null });
  });

  it("preserves existing successful counts when reading the older browser storage format", () => {
    const legacy = JSON.stringify({ "2026-11-02": 4 });
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => (key.endsWith("v1") ? legacy : null),
      },
    });
    const trend = getWeeklyReportExportTrend(new Date(2026, 10, 4, 12).getTime());
    expect(trend.at(-1)).toMatchObject({ succeeded: 4, failed: 0, total: 4, successRate: 100 });
    expect(trend.at(-1)?.html).toMatchObject({ total: 0, successRate: null });
    expect(trend.at(-1)?.pdf).toMatchObject({ total: 0, successRate: null });
  });

  it("starts a new bucket on Monday while keeping Sunday in the prior week", () => {
    const sunday = buildWeeklyReportExportTrend({}, new Date(2026, 10, 1, 12).getTime(), 1);
    const monday = buildWeeklyReportExportTrend({}, new Date(2026, 10, 2, 12).getTime(), 1);
    expect(sunday[0]?.weekStart).toBe("2026-10-26");
    expect(monday[0]?.weekStart).toBe("2026-11-02");
  });

  it("emits format-specific success and terminal failure events for analysis reports", async () => {
    const stored = new Map<string, string>();
    const track = vi.fn();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
      },
      dispatchEvent: vi.fn(),
      __lovableEvents: { track },
    });

    const successId = enqueueExportJob({ label: "HTML report", run: async () => {} });
    const successDone = waitForTerminalJob(successId);
    await successDone;

    const failId = enqueueExportJob({
      label: "PDF report",
      maxAttempts: 1,
      run: async () => {
        throw new Error("report rendering failed");
      },
    });
    const failureDone = waitForTerminalJob(failId);
    await failureDone;

    expect(track).toHaveBeenCalledWith("project.analysis_report_export_succeeded", {
      format: "html",
    });
    expect(track).toHaveBeenCalledWith("project.analysis_report_export_failed", {
      format: "pdf",
    });
    const currentWeek = getWeeklyReportExportTrend().at(-1);
    expect(currentWeek).toMatchObject({
      succeeded: 1,
      failed: 1,
      total: 2,
      successRate: 50,
      html: { succeeded: 1, failed: 0, successRate: 100 },
      pdf: { succeeded: 0, failed: 1, successRate: 0 },
    });
  });

  it("does not emit analysis-report events for workbook exports", async () => {
    const stored = new Map<string, string>();
    const track = vi.fn();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
      },
      dispatchEvent: vi.fn(),
      __lovableEvents: { track },
    });
    const id = enqueueExportJob({ label: "Excel workbook", run: async () => {} });
    const done = waitForTerminalJob(id);
    await done;
    expect(track).not.toHaveBeenCalled();
    expect(stored.has("dataiq.weekly-report-exports.v3")).toBe(false);
  });
});
