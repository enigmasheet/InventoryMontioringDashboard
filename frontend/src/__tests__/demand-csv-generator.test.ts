/** @jest-environment node */

import fs from "node:fs";
import path from "node:path";

import {
  buildDemandCsv,
  DEMAND_CSV_DEFAULT_OPTIONS,
  DEMAND_CSV_MONTH_OPTIONS,
  resolveDemandCsvOptions,
} from "@/lib/demand-csv-generator";

const REPO_ROOT = path.resolve(__dirname, "../../..");
const DOCS_SAMPLE = path.join(REPO_ROOT, "docs", "sample-demand-history.csv");
const PUBLIC_SAMPLE = path.join(__dirname, "../../public/sample-demand-history.csv");

function dataRows(content: string): string[] {
  return content.trimEnd().split("\n").slice(1);
}

describe("demand CSV generator", () => {
  it("reproduces the bundled 9-SKU, 540-row sample byte for byte by default", () => {
    const generated = buildDemandCsv();

    expect(generated.options).toEqual(DEMAND_CSV_DEFAULT_OPTIONS);
    expect(generated.filename).toBe("demand-history-2026-12.csv");
    expect(generated.stats).toEqual({
      skuCount: 9,
      categories: ["Beverages", "Snacks", "Personal Care"],
      supplierCount: 7,
      rows: 540,
      months: 60,
      startMonth: "2022-01",
      endMonth: "2026-12",
    });
    expect(generated.content).toBe(fs.readFileSync(DOCS_SAMPLE, "utf8"));
    expect(generated.content).toBe(fs.readFileSync(PUBLIC_SAMPLE, "utf8"));
    expect(Buffer.byteLength(generated.content, "utf8")).toBe(39622);
  });

  it.each(DEMAND_CSV_MONTH_OPTIONS)(
    "generates %i consecutive monthly periods for all nine SKUs",
    (months) => {
      const generated = buildDemandCsv({ months, endMonth: "2026-12", seed: 313 });
      const rows = dataRows(generated.content);
      const expectedStartDate = new Date(Date.UTC(2026, 11 - (months - 1), 1))
        .toISOString()
        .slice(0, 7);

      expect(rows).toHaveLength(months * 9);
      expect(generated.stats.startMonth).toBe(expectedStartDate);
      expect(generated.stats.endMonth).toBe("2026-12");
      expect(generated.filename).toBe("demand-history-2026-12.csv");

      const firstLine = rows[0].split(",");
      const lastLine = rows[rows.length - 1].split(",");
      expect(firstLine[0]).toBe("BEV-001");
      expect(firstLine[1]).toBe(`${expectedStartDate}-01`);
      expect(lastLine[0]).toBe("PC-003");
      expect(lastLine[1]).toBe("2026-12-01");

      const uniquePairs = new Set<string>();
      for (const row of rows) {
        const cells = row.split(",");
        expect(cells).toHaveLength(8);
        expect(cells[1]).toMatch(/^\d{4}-(0[1-9]|1[0-2])-01$/);
        const quantity = Number(cells[2]);
        expect(Number.isInteger(quantity)).toBe(true);
        expect(quantity).toBeGreaterThanOrEqual(0);
        expect(cells[5]).toMatch(/^\d+\.\d{2}$/);
        uniquePairs.add(`${cells[0]}|${cells[1]}`);
      }
      expect(uniquePairs.size).toBe(rows.length);
    },
  );

  it("aligns seasonal demand with calendar months for custom end months", () => {
    const generated = buildDemandCsv({ months: 24, endMonth: "2026-06", seed: 313 });
    const rows = dataRows(generated.content);

    expect(generated.stats.startMonth).toBe("2024-07");
    expect(generated.stats.endMonth).toBe("2026-06");
    expect(rows.slice(0, 9).every((row) => row.split(",")[1] === "2024-07-01")).toBe(true);
    expect(rows.slice(-9).every((row) => row.split(",")[1] === "2026-06-01")).toBe(true);
    // July is the 7th seasonal index (1.25 * 420 = 525) plus the July noise (-3 * 4).
    expect(rows[0].split(",")[2]).toBe("513");
  });

  it("is deterministic for a seed and changes quantities for other seeds", () => {
    const first = buildDemandCsv({ months: 12, endMonth: "2026-12", seed: 42 });
    const second = buildDemandCsv({ months: 12, endMonth: "2026-12", seed: 42 });
    const defaultSeed = buildDemandCsv({ months: 12, endMonth: "2026-12", seed: 313 });

    expect(first.content).toBe(second.content);
    expect(first.content).not.toBe(defaultSeed.content);
    const firstRows = dataRows(first.content).map((row) => row.split(","));
    const defaultRows = dataRows(defaultSeed.content).map((row) => row.split(","));
    expect(firstRows.map((cells) => `${cells[0]}|${cells[1]}`)).toEqual(
      defaultRows.map((cells) => `${cells[0]}|${cells[1]}`),
    );
    expect(firstRows.every((cells) => Number.isInteger(Number(cells[2])) && Number(cells[2]) >= 0)).toBe(
      true,
    );
  });

  it("rejects unsupported months, malformed end months and out-of-range seeds", () => {
    expect(() => resolveDemandCsvOptions({ months: 13 })).toThrow(RangeError);
    expect(() => resolveDemandCsvOptions({ months: 18 })).toThrow(
      "Months must be one of 12, 24, 36, or 60.",
    );
    expect(() => resolveDemandCsvOptions({ endMonth: "2026-13" })).toThrow(
      "End month must use YYYY-MM format.",
    );
    expect(() => resolveDemandCsvOptions({ endMonth: "2026-6" })).toThrow(RangeError);
    expect(() => resolveDemandCsvOptions({ seed: 0 })).toThrow(
      "Seed must be a whole number between 1 and 999999.",
    );
    expect(() => resolveDemandCsvOptions({ seed: 1.5 })).toThrow(RangeError);
    expect(() => buildDemandCsv({ months: 60, endMonth: "1904-11" })).toThrow(
      "The selected history starts before year 1900.",
    );
  });
});
