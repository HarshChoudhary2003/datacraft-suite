import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildWeeklyReportExportTrend,
  isAnalysisReportExport,
} from "@/lib/weekly-report-exports";
import {
  enqueueExportJob,
  getExportJobs,
  subscribeExportJobs,
} from "@/lib/export-jobs";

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
      { "2026-10-26": 3, "2026-11-02": 5 },
      now,
    );
    expect(trend).toHaveLength(8);
    expect(trend.at(-2)).toMatchObject({ weekStart: "2026-10-26", count: 3, current: false });
    expect(trend.at(-1)).toMatchObject({ weekStart: "2026-11-02", count: 5, current: true });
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
  });

  it("does not emit analysis-report events for workbook exports", async () => {
    const track = vi.fn();
    vi.stubGlobal("window", {
      localStorage: { getItem: () => null, setItem: vi.fn() },
      dispatchEvent: vi.fn(),
      __lovableEvents: { track },
    });
    const id = enqueueExportJob({ label: "Excel workbook", run: async () => {} });
    const done = waitForTerminalJob(id);
    await done;
    expect(track).not.toHaveBeenCalled();
  });
});