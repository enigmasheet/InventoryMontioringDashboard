/** @jest-environment node */

import fs from "node:fs";
import path from "node:path";

import {
  buildDemandCsv,
  DEMAND_CSV_DEFAULT_OPTIONS,
  DEMAND_CSV_MONTH_OPTIONS,
  DEMAND_CSV_STOCK_MONTHS,
  resolveDemandCsvOptions,
} from "@/lib/demand-csv-generator";

const REPO_ROOT = path.resolve(__dirname, "../../..");
const DOCS_SAMPLE = path.join(REPO_ROOT, "docs", "sample-demand-history.csv");
const PUBLIC_SAMPLE = path.join(__dirname, "../../public/sample-demand-history.csv");

function dataRows(content: string): string[] {
  return content.trimEnd().split("\n").slice(1);
}

function rowFor(rows: string[][], sku: string, date: string): string[] {
  const cells = rows.find((row) => row[0] === sku && row[1] === date);
  if (!cells) {
    throw new Error(`Missing row for ${sku} on ${date}`);
  }
  return cells;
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
      stockSkus: 9,
      stockMovements: 209,
      closingStockUnits: 2435,
      closingStockValue: 9691,
      lowStockSkus: 3,
      outOfStockSkus: 1,
      dormantSkus: 1,
    });
    expect(generated.content).toBe(fs.readFileSync(DOCS_SAMPLE, "utf8"));
    expect(generated.content).toBe(fs.readFileSync(PUBLIC_SAMPLE, "utf8"));
    expect(Buffer.byteLength(generated.content, "utf8")).toBe(41382);
  });

  it("writes the stock ledger columns in the header and leaves old months blank", () => {
    const generated = buildDemandCsv();
    const [header, ...rows] = generated.content.trimEnd().split("\n");

    expect(header).toBe(
      "sku,date,demand_qty,product_name,category,unit_price,supplier,minimum_stock_level,stock_in_qty,stock_out_qty",
    );

    const parsed = rows.map((row) => row.split(","));
    const firstSeededMonthIndex = 60 - DEMAND_CSV_STOCK_MONTHS;
    expect(parsed[firstSeededMonthIndex * 9][1]).toBe("2025-12-01");

    for (const [index, cells] of parsed.entries()) {
      const monthIndex = Math.floor(index / 9);
      if (monthIndex < firstSeededMonthIndex) {
        expect(cells[8]).toBe("");
        expect(cells[9]).toBe("");
      } else {
        expect(cells[8]).toMatch(/^\d+$/);
        expect(cells[9]).toMatch(/^\d+$/);
      }
    }
  });

  it("closes every seeded SKU at its target stock and models dormant and empty SKUs", () => {
    const generated = buildDemandCsv();
    const rows = dataRows(generated.content).map((row) => row.split(","));
    const balances = new Map<string, number>();

    for (const cells of rows) {
      const sku = cells[0];
      const next =
        (balances.get(sku) ?? 0) + Number(cells[8] || 0) - Number(cells[9] || 0);
      expect(next).toBeGreaterThanOrEqual(0);
      balances.set(sku, next);
    }

    expect(Object.fromEntries(balances)).toEqual({
      "BEV-001": 520,
      "BEV-002": 70,
      "BEV-003": 180,
      "SNK-001": 55,
      "SNK-002": 310,
      "SNK-003": 0,
      "PC-001": 360,
      "PC-002": 420,
      "PC-003": 520,
    });

    // First seeded month stocks up to the closing target, then replenishes outbound units.
    const colaFirst = rowFor(rows, "BEV-001", "2025-12-01");
    expect(Number(colaFirst[8])).toBe(Number(colaFirst[2]) + 520);
    expect(Number(colaFirst[9])).toBe(Number(colaFirst[2]));
    const colaNext = rowFor(rows, "BEV-001", "2026-01-01");
    expect(Number(colaNext[8])).toBe(Number(colaNext[2]));
    expect(Number(colaNext[9])).toBe(Number(colaNext[2]));

    // Dormant SKU has stock but no outbound movement after the opening balance.
    const dormantFirst = rowFor(rows, "BEV-003", "2025-12-01");
    expect(dormantFirst[8]).toBe("180");
    expect(dormantFirst[9]).toBe("0");
    const dormantNext = rowFor(rows, "BEV-003", "2026-01-01");
    expect(dormantNext[8]).toBe("0");
    expect(dormantNext[9]).toBe("0");

    // Out-of-stock SKU ships everything it receives, closing at zero units.
    const outOfStock = rowFor(rows, "SNK-003", "2025-12-01");
    expect(Number(outOfStock[9])).toBeGreaterThan(0);
    expect(Number(outOfStock[8])).toBe(Number(outOfStock[9]));
    expect(Number(rowFor(rows, "SNK-003", "2026-12-01")[8])).toBeGreaterThan(0);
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
      expect(generated.stats.stockSkus).toBe(9);
      expect(generated.stats.closingStockUnits).toBe(2435);
      expect(generated.filename).toBe("demand-history-2026-12.csv");

      const firstLine = rows[0].split(",");
      const lastLine = rows[rows.length - 1].split(",");
      expect(firstLine[0]).toBe("BEV-001");
      expect(firstLine[1]).toBe(`${expectedStartDate}-01`);
      expect(lastLine[0]).toBe("PC-003");
      expect(lastLine[1]).toBe("2026-12-01");

      const uniquePairs = new Set<string>();
      const firstSeededDateIndex = Math.max(0, months - DEMAND_CSV_STOCK_MONTHS);
      for (const [index, row] of rows.entries()) {
        const cells = row.split(",");
        expect(cells).toHaveLength(10);
        expect(cells[1]).toMatch(/^\d{4}-(0[1-9]|1[0-2])-01$/);
        const quantity = Number(cells[2]);
        expect(Number.isInteger(quantity)).toBe(true);
        expect(quantity).toBeGreaterThanOrEqual(0);
        expect(cells[5]).toMatch(/^\d+\.\d{2}$/);
        // Stock columns are written for the most recent months and blank before them.
        if (Math.floor(index / 9) >= firstSeededDateIndex) {
          expect(cells[8]).toMatch(/^\d+$/);
          expect(cells[9]).toMatch(/^\d+$/);
        } else {
          expect(cells[8]).toBe("");
          expect(cells[9]).toBe("");
        }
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
    expect(first.stats).toEqual(second.stats);
    expect(first.stats.stockMovements).toBeGreaterThan(0);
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
