/** @jest-environment node */

import {
  clampSharePercent,
  formatAnalyticsInteger,
  formatAnalyticsMoney,
  formatAnalyticsPercent,
  formatAnalyticsUnits,
  formatDaysOfCover,
  formatSignedUnits,
} from "@/lib/analytics-format";

describe("analytics formatters", () => {
  it("formats money, percentages, integers, and fractional units", () => {
    expect(formatAnalyticsMoney(1234.5)).toBe("1,234.50");
    expect(formatAnalyticsMoney(0)).toBe("0.00");
    expect(formatAnalyticsPercent(12.3)).toBe("12.30%");
    expect(formatAnalyticsInteger(12345)).toBe("12,345");
    expect(formatAnalyticsUnits(2.5)).toBe("2.5");
    expect(formatAnalyticsUnits(0.07)).toBe("0.07");
  });

  it("formats missing numeric values as an em dash", () => {
    expect(formatAnalyticsMoney(undefined)).toBe("—");
    expect(formatAnalyticsMoney(null)).toBe("—");
    expect(formatAnalyticsPercent(Number.NaN)).toBe("—");
    expect(formatAnalyticsInteger(undefined)).toBe("—");
    expect(formatAnalyticsUnits(undefined)).toBe("—");
  });

  it("describes days of cover and the no-outbound case", () => {
    expect(formatDaysOfCover(1)).toBe("1.00 day");
    expect(formatDaysOfCover(12.5)).toBe("12.50 days");
    expect(formatDaysOfCover(null)).toBe("No outbound in window");
    expect(formatDaysOfCover(undefined)).toBe("No outbound in window");
  });

  it("clamps share percentages between 0 and 100", () => {
    expect(clampSharePercent(-5)).toBe(0);
    expect(clampSharePercent(42.5)).toBe(42.5);
    expect(clampSharePercent(140)).toBe(100);
    expect(clampSharePercent(Number.NaN)).toBe(0);
  });

  it("formats signed net movement values", () => {
    expect(formatSignedUnits(125)).toBe("+125");
    expect(formatSignedUnits(-40)).toBe("-40");
    expect(formatSignedUnits(0)).toBe("0");
    expect(formatSignedUnits(Number.NaN)).toBe("—");
  });
});
