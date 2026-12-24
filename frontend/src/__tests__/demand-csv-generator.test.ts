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
const SKU_COUNT = 14;

function dataRows(content: string): string[] {
  return content.trimEnd().split("\n").slice(1);
}

function parsedRows(content: string): string[][] {
  return dataRows(content).map((row) => row.split(","));
}

function rowFor(rows: string[][], sku: string, date: string): string[] {
  const cells = rows.find((row) => row[0] === sku && row[1] === date);
  if (!cells) {
    throw new Error(`Missing row for ${sku} on ${date}`);
  }
  return cells;
}

describe("demand CSV generator", () => {
  it("reproduces the bundled 14-SKU, 840-row sample byte for byte by default", () => {
    const generated = buildDemandCsv();

    expect(generated.options).toEqual(DEMAND_CSV_DEFAULT_OPTIONS);
    expect(generated.filename).toBe("demand-history-2026-12.csv");
    expect(generated.stats).toEqual({
      skuCount: 14,
      categories: ["Beverages", "Snacks", "Pantry", "Household", "Personal Care"],
      supplierCount: 10,
      rows: 840,
      months: 60,
      startMonth: "2022-01",
      endMonth: "2026-12",
      stockSkus: 14,
      stockMovements: 1362,
      closingStockUnits: 4702,
      closingStockValue: 18014.05,
      lowStockSkus: 2,
      outOfStockSkus: 1,
      dormantSkus: 1,
    });
    expect(generated.content).toBe(fs.readFileSync(DOCS_SAMPLE, "utf8"));
    expect(generated.content).toBe(fs.readFileSync(PUBLIC_SAMPLE, "utf8"));
    expect(Buffer.byteLength(generated.content, "utf8")).toBe(68781);
  });

  it("writes stock ledger columns for every generated month", () => {
    const generated = buildDemandCsv();
    const [header, ...rows] = generated.content.trimEnd().split("\n");

    expect(header).toBe(
      "sku,date,demand_qty,product_name,category,unit_price,supplier,minimum_stock_level,stock_in_qty,stock_out_qty",
    );
    expect(rows).toHaveLength(840);

    for (const row of rows) {
      const cells = row.split(",");
      expect(cells).toHaveLength(10);
      expect(cells[8]).toMatch(/^\d+$/);
      expect(cells[9]).toMatch(/^\d+$/);
    }
  });

  it("keeps parser invariants and produces varied, realistic inventory behaviour", () => {
    const generated = buildDemandCsv();
    const rows = parsedRows(generated.content);
    const balances = new Map<string, number>();
    const metadata = new Map<string, string>();
    const prices = new Set<number>();
    const minimums = new Set<number>();
    const belowMinimumMonths = new Map<string, number>();
    const stockInMonths = new Map<string, number>();

    for (const cells of rows) {
      const [
        sku,
        date,
        demandText,
        name,
        category,
        priceText,
        supplier,
        minimumText,
        stockInText,
        stockOutText,
      ] = cells;
      expect(date).toMatch(/^\d{4}-(0[1-9]|1[0-2])-01$/);
      const demand = Number(demandText);
      const stockIn = Number(stockInText);
      const stockOut = Number(stockOutText);
      const minimum = Number(minimumText);
      expect(Number.isInteger(demand) && demand >= 0).toBe(true);
      expect(Number.isInteger(stockIn) && stockIn >= 0).toBe(true);
      expect(Number.isInteger(stockOut) && stockOut >= 0).toBe(true);
      expect(priceText).toMatch(/^\d+\.\d{2}$/);
      expect(cells).toHaveLength(10);

      const signature = [name, category, priceText, supplier, minimumText].join("|");
      if (metadata.has(sku)) {
        expect(metadata.get(sku)).toBe(signature);
      } else {
        metadata.set(sku, signature);
      }
      prices.add(Number(priceText));
      minimums.add(minimum);

      const balance = (balances.get(sku) ?? 0) + stockIn - stockOut;
      expect(balance).toBeGreaterThanOrEqual(0);
      balances.set(sku, balance);

      if (balance < minimum) {
        belowMinimumMonths.set(sku, (belowMinimumMonths.get(sku) ?? 0) + 1);
      }
      if (stockIn > 0) {
        stockInMonths.set(sku, (stockInMonths.get(sku) ?? 0) + 1);
      }
    }

    expect(metadata.size).toBe(SKU_COUNT);
    expect(Math.min(...prices)).toBe(0.95);
    expect(Math.max(...prices)).toBe(18.5);
    expect(minimums.size).toBeGreaterThanOrEqual(10);

    expect(Object.fromEntries(balances)).toEqual({
      "BEV-001": 189,
      "BEV-002": 344,
      "BEV-003": 744,
      "BEV-004": 269,
      "SNK-001": 358,
      "SNK-002": 1123,
      "SNK-003": 0,
      "PAN-001": 461,
      "PAN-002": 99,
      "HSH-001": 281,
      "HSH-002": 149,
      "HSH-003": 392,
      "PC-001": 177,
      "PC-002": 116,
    });

    // Sawtooth replenishment: standard SKUs reorder repeatedly over the window.
    expect(stockInMonths.get("BEV-001")).toBeGreaterThan(10);
    expect(stockInMonths.get("PAN-001")).toBeGreaterThan(10);

    // Occasional below-minimum months across most of the catalogue.
    expect([...belowMinimumMonths.values()].filter((count) => count > 0).length).toBeGreaterThanOrEqual(8);
    expect(
      [...belowMinimumMonths.values()].reduce((total, count) => total + count, 0),
    ).toBeGreaterThan(30);

    // Dormant SKU: healthy stock on hand, no outbound in the last four months,
    // but still shipped earlier in the year (dormant at 30/90 days, not 365).
    for (const date of ["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"]) {
      expect(rowFor(rows, "BEV-003", date)[9]).toBe("0");
    }
    expect(Number(rowFor(rows, "BEV-003", "2026-08-01")[9])).toBeGreaterThan(0);
    expect(Number(balances.get("BEV-003"))).toBeGreaterThan(
      Number(rowFor(rows, "BEV-003", "2026-12-01")[7]),
    );

    // Runout SKU: stops receiving stock, loses sales to stockouts and closes at zero.
    for (const date of ["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"]) {
      expect(rowFor(rows, "SNK-003", date)[8]).toBe("0");
    }
    const runoutMonths = rows.filter(
      (cells) =>
        cells[0] === "SNK-003" && Number(cells[9]) < Number(cells[2]),
    );
    expect(runoutMonths.length).toBeGreaterThan(0);
    expect(rowFor(rows, "SNK-003", "2026-12-01")[9]).toBe("0");
    expect(Number(rowFor(rows, "SNK-003", "2026-12-01")[2])).toBeGreaterThan(0);

    // High days-of-cover SKU closes with well over four months of cover.
    const overstockedRecentOutbound = rows
      .filter((cells) => cells[0] === "SNK-002")
      .slice(-3)
      .reduce((total, cells) => total + Number(cells[9]), 0);
    const overstockedCoverDays =
      (Number(balances.get("SNK-002")) / (overstockedRecentOutbound / 3)) * 30;
    expect(overstockedCoverDays).toBeGreaterThan(120);
  });

  it.each(DEMAND_CSV_MONTH_OPTIONS)(
    "generates %i consecutive monthly periods for all 14 SKUs",
    (months) => {
      const generated = buildDemandCsv({ months, endMonth: "2026-12", seed: 313 });
      const rows = dataRows(generated.content);
      const expectedStartDate = new Date(Date.UTC(2026, 11 - (months - 1), 1))
        .toISOString()
        .slice(0, 7);

      expect(rows).toHaveLength(months * SKU_COUNT);
      expect(generated.stats.startMonth).toBe(expectedStartDate);
      expect(generated.stats.endMonth).toBe("2026-12");
      expect(generated.stats.skuCount).toBe(SKU_COUNT);
      expect(generated.stats.stockSkus).toBe(SKU_COUNT);
      expect(generated.stats.outOfStockSkus).toBe(1);
      expect(generated.stats.dormantSkus).toBe(1);
      expect(generated.filename).toBe("demand-history-2026-12.csv");

      const firstLine = rows[0].split(",");
      const lastLine = rows[rows.length - 1].split(",");
      expect(firstLine[0]).toBe("BEV-001");
      expect(firstLine[1]).toBe(`${expectedStartDate}-01`);
      expect(lastLine[0]).toBe("PC-002");
      expect(lastLine[1]).toBe("2026-12-01");

      const uniquePairs = new Set<string>();
      const metadata = new Map<string, string>();
      const balances = new Map<string, number>();
      for (const row of rows) {
        const cells = row.split(",");
        expect(cells).toHaveLength(10);
        expect(cells[1]).toMatch(/^\d{4}-(0[1-9]|1[0-2])-01$/);
        const quantity = Number(cells[2]);
        const stockIn = Number(cells[8]);
        const stockOut = Number(cells[9]);
        expect(Number.isInteger(quantity) && quantity >= 0).toBe(true);
        expect(Number.isInteger(stockIn) && stockIn >= 0).toBe(true);
        expect(Number.isInteger(stockOut) && stockOut >= 0).toBe(true);
        expect(cells[5]).toMatch(/^\d+\.\d{2}$/);
        const cells2 = `${cells[3]}|${cells[4]}|${cells[5]}|${cells[6]}|${cells[7]}`;
        if (metadata.has(cells[0])) {
          expect(metadata.get(cells[0])).toBe(cells2);
        } else {
          metadata.set(cells[0], cells2);
        }
        const balance = (balances.get(cells[0]) ?? 0) + stockIn - stockOut;
        expect(balance).toBeGreaterThanOrEqual(0);
        balances.set(cells[0], balance);
        uniquePairs.add(`${cells[0]}|${cells[1]}`);
      }
      expect(metadata.size).toBe(SKU_COUNT);
      expect(uniquePairs.size).toBe(rows.length);
    },
  );

  it("aligns seasonal demand with calendar months for custom end months", () => {
    const custom = buildDemandCsv({ months: 24, endMonth: "2026-06", seed: 313 });
    const defaultWindow = buildDemandCsv();
    const customRows = parsedRows(custom.content);
    const defaultRows = parsedRows(defaultWindow.content);

    expect(custom.stats.startMonth).toBe("2024-07");
    expect(custom.stats.endMonth).toBe("2026-06");
    expect(customRows.slice(0, SKU_COUNT).every((row) => row[1] === "2024-07-01")).toBe(true);
    expect(
      customRows.slice(-SKU_COUNT).every((row) => row[1] === "2026-06-01"),
    ).toBe(true);

    // PAN-001 is a flatliner, so its seeded monthly demand depends only on the
    // calendar month and must match in overlapping windows.
    const customFlat = customRows.filter((cells) => cells[0] === "PAN-001");
    const defaultFlat = defaultRows.filter((cells) => cells[0] === "PAN-001");
    const defaultByDate = new Map(defaultFlat.map((cells) => [cells[1], cells[2]]));
    for (const cells of customFlat) {
      expect(cells[2]).toBe(defaultByDate.get(cells[1]));
    }

    // The November/December holiday lift raises flatliner demand over autumn.
    const december = defaultFlat
      .filter((cells) => cells[1].slice(5, 7) === "12")
      .map((cells) => Number(cells[2]));
    const september = defaultFlat
      .filter((cells) => cells[1].slice(5, 7) === "09")
      .map((cells) => Number(cells[2]));
    const average = (values: number[]) =>
      values.reduce((total, value) => total + value, 0) / values.length;
    expect(average(december)).toBeGreaterThan(average(september));
  });

  it.each(DEMAND_CSV_MONTH_OPTIONS)(
    "is deterministic for a seed and changes quantities for other seeds across %i-month windows",
    (months) => {
      const first = buildDemandCsv({ months, endMonth: "2026-12", seed: 42 });
      const second = buildDemandCsv({ months, endMonth: "2026-12", seed: 42 });
      const defaultSeed = buildDemandCsv({ months, endMonth: "2026-12", seed: 313 });

      expect(first.content).toBe(second.content);
      expect(first.content).not.toBe(defaultSeed.content);
      expect(first.stats).toEqual(second.stats);
      expect(first.stats.stockMovements).toBeGreaterThan(0);
      const firstRows = parsedRows(first.content);
      const defaultRows = parsedRows(defaultSeed.content);
      expect(firstRows.map((cells) => `${cells[0]}|${cells[1]}`)).toEqual(
        defaultRows.map((cells) => `${cells[0]}|${cells[1]}`),
      );
      expect(
        firstRows.every(
          (cells) => Number.isInteger(Number(cells[2])) && Number(cells[2]) >= 0,
        ),
      ).toBe(true);
      expect(firstRows.some((cells, index) => cells[2] !== defaultRows[index][2])).toBe(true);
    },
  );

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
