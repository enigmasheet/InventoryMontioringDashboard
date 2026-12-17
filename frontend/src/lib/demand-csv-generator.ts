/**
 * Deterministic demand-history CSV generator shared by the browser download
 * button and the server action that imports generated data. It uses no Node or
 * DOM APIs so both environments produce byte-identical files.
 */

export const DEMAND_CSV_MONTH_OPTIONS = [12, 24, 36, 60] as const;
export type DemandCsvMonths = (typeof DEMAND_CSV_MONTH_OPTIONS)[number];

export const DEMAND_CSV_DEFAULT_OPTIONS = {
  months: 60,
  endMonth: "2026-12",
  seed: 313,
} as const;

export interface DemandCsvOptions {
  /** Number of consecutive monthly periods to generate. Defaults to 60. */
  months?: number;
  /** Last generated month in `YYYY-MM` form. Defaults to `2026-12`. */
  endMonth?: string;
  /** Seed for repeatable noise. Defaults to 313, matching the bundled sample. */
  seed?: number;
}

export interface ResolvedDemandCsvOptions {
  months: number;
  endMonth: string;
  seed: number;
}

/** Number of recent months that carry seeded stock-in/stock-out ledger columns. */
export const DEMAND_CSV_STOCK_MONTHS = 13;

export interface DemandCsvStats {
  skuCount: number;
  categories: string[];
  supplierCount: number;
  rows: number;
  months: number;
  /** First generated month in `YYYY-MM` form. */
  startMonth: string;
  /** Last generated month in `YYYY-MM` form. */
  endMonth: string;
  /** SKUs whose recent months include seeded inventory movements. */
  stockSkus: number;
  /** Stock ledger rows created when importing the generated file. */
  stockMovements: number;
  /** Total on-hand units after the seeded closing month. */
  closingStockUnits: number;
  /** Inventory value at the seeded closing stock levels. */
  closingStockValue: number;
  /** Seeded SKUs at or below their minimum stock level (includes out-of-stock SKUs). */
  lowStockSkus: number;
  /** Seeded SKUs that close at zero units on hand. */
  outOfStockSkus: number;
  /** Seeded SKUs with on-hand stock but no outbound units. */
  dormantSkus: number;
}

export interface GeneratedDemandCsv {
  content: string;
  filename: string;
  stats: DemandCsvStats;
  options: ResolvedDemandCsvOptions;
}

interface ProductTemplate {
  sku: string;
  name: string;
  category: string;
  price: string;
  supplier: string;
  minimumStockLevel: string;
  base: number;
  growth: number;
  season: readonly number[];
  noise: readonly number[];
  /** Closing on-hand units after seeding the stock ledger. */
  targetStock: number;
  /** Share of monthly demand sent out through the ledger; 0 means dormant. */
  outboundRate: number;
}

const CSV_HEADER =
  "sku,date,demand_qty,product_name,category,unit_price,supplier,minimum_stock_level,stock_in_qty,stock_out_qty";

const PRODUCTS: readonly ProductTemplate[] = [
  {
    sku: "BEV-001",
    name: "Sparkling Cola 330ml",
    category: "Beverages",
    price: "1.20",
    supplier: "Acme Beverages",
    minimumStockLevel: "120",
    base: 420,
    growth: 0.004,
    season: [0.92, 0.95, 1.02, 1.08, 1.15, 1.22, 1.25, 1.2, 1.05, 0.98, 0.95, 1.08],
    noise: [3, -2, 4, -5, 2, 6, -3, 1, -4, 2, 5, -3],
    targetStock: 520,
    outboundRate: 1,
  },
  {
    sku: "BEV-002",
    name: "Orange Juice 1L",
    category: "Beverages",
    price: "3.25",
    supplier: "FreshPress",
    minimumStockLevel: "90",
    base: 240,
    growth: 0.003,
    season: [1.08, 1.1, 1.12, 1.05, 0.98, 0.92, 0.9, 0.92, 0.96, 1.0, 1.04, 1.12],
    noise: [-3, 2, -1, 4, -2, 1, 3, -4, 2, -1, 3, -2],
    targetStock: 70,
    outboundRate: 0.9,
  },
  {
    sku: "BEV-003",
    name: "Green Tea 500ml",
    category: "Beverages",
    price: "1.80",
    supplier: "FreshPress",
    minimumStockLevel: "100",
    base: 300,
    growth: 0.005,
    season: [0.96, 0.94, 0.98, 1.02, 1.1, 1.16, 1.2, 1.18, 1.06, 1.0, 0.98, 1.02],
    noise: [2, -4, 3, -1, 5, -2, 1, -3, 4, -2, 2, -1],
    targetStock: 180,
    outboundRate: 0,
  },
  {
    sku: "SNK-001",
    name: "Sea Salt Chips 150g",
    category: "Snacks",
    price: "2.10",
    supplier: "CrispCo",
    minimumStockLevel: "80",
    base: 260,
    growth: 0.002,
    season: [1.05, 0.98, 1.0, 1.02, 1.04, 0.96, 0.92, 0.95, 1.03, 1.1, 1.18, 1.25],
    noise: [-2, 3, 1, -3, 4, -1, 2, -4, 1, 3, -2, 2],
    targetStock: 55,
    outboundRate: 0.8,
  },
  {
    sku: "SNK-002",
    name: "Roasted Almonds 200g",
    category: "Snacks",
    price: "5.40",
    supplier: "NutHouse",
    minimumStockLevel: "50",
    base: 140,
    growth: 0.006,
    season: [1.0, 0.95, 0.92, 0.9, 0.94, 0.98, 1.0, 1.02, 1.06, 1.1, 1.12, 1.18],
    noise: [1, -2, 2, -1, 3, -2, 1, -3, 2, -1, 2, -2],
    targetStock: 310,
    outboundRate: 0.85,
  },
  {
    sku: "SNK-003",
    name: "Dark Chocolate Bar 90g",
    category: "Snacks",
    price: "2.75",
    supplier: "CocoaTrail",
    minimumStockLevel: "70",
    base: 190,
    growth: 0.004,
    season: [1.02, 1.04, 1.0, 0.96, 0.92, 0.9, 0.9, 0.94, 0.98, 1.06, 1.15, 1.24],
    noise: [-1, 2, -3, 2, 1, -2, 3, -1, 2, -3, 1, 2],
    targetStock: 0,
    outboundRate: 0.95,
  },
  {
    sku: "PC-001",
    name: "Aloe Hand Wash 250ml",
    category: "Personal Care",
    price: "4.75",
    supplier: "PureCare",
    minimumStockLevel: "40",
    base: 150,
    growth: 0.006,
    season: [1.1, 1.08, 1.02, 0.98, 0.95, 0.92, 0.9, 0.94, 0.98, 1.02, 1.08, 1.16],
    noise: [2, -1, 3, -2, 1, -2, 2, -1, 3, -2, 1, -1],
    targetStock: 360,
    outboundRate: 1,
  },
  {
    sku: "PC-002",
    name: "Mint Toothpaste 150g",
    category: "Personal Care",
    price: "3.40",
    supplier: "PureCare",
    minimumStockLevel: "60",
    base: 210,
    growth: 0.002,
    season: [1.0, 1.0, 1.02, 1.0, 0.98, 0.98, 1.0, 1.0, 1.02, 1.0, 0.98, 1.02],
    noise: [-2, 1, 2, -1, 1, -2, 2, -1, 1, -2, 1, 2],
    targetStock: 420,
    outboundRate: 0.9,
  },
  {
    sku: "PC-003",
    name: "Daily Shampoo 400ml",
    category: "Personal Care",
    price: "6.90",
    supplier: "GlowLab",
    minimumStockLevel: "45",
    base: 130,
    growth: 0.007,
    season: [0.98, 0.96, 0.96, 0.98, 1.02, 1.06, 1.08, 1.06, 1.02, 0.98, 0.96, 1.02],
    noise: [2, -3, 1, -1, 3, -2, 2, -1, 1, -2, 3, -1],
    targetStock: 520,
    outboundRate: 0.85,
  },
];

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;
const ALLOWED_MONTHS: readonly number[] = DEMAND_CSV_MONTH_OPTIONS;

export function resolveDemandCsvOptions(options: DemandCsvOptions = {}): ResolvedDemandCsvOptions {
  const months = options.months ?? DEMAND_CSV_DEFAULT_OPTIONS.months;
  const endMonth = options.endMonth ?? DEMAND_CSV_DEFAULT_OPTIONS.endMonth;
  const seed = options.seed ?? DEMAND_CSV_DEFAULT_OPTIONS.seed;

  if (!Number.isInteger(months) || !ALLOWED_MONTHS.includes(months)) {
    throw new RangeError("Months must be one of 12, 24, 36, or 60.");
  }
  if (typeof endMonth !== "string" || !MONTH_PATTERN.test(endMonth)) {
    throw new RangeError("End month must use YYYY-MM format.");
  }
  if (!Number.isInteger(seed) || seed < 1 || seed > 999999) {
    throw new RangeError("Seed must be a whole number between 1 and 999999.");
  }
  return { months, endMonth, seed };
}

/** Small deterministic PRNG; only used when the seed differs from the bundled sample. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

export function buildDemandCsv(options: DemandCsvOptions = {}): GeneratedDemandCsv {
  const resolved = resolveDemandCsvOptions(options);
  const [endYear, endMonthNumber] = resolved.endMonth.split("-").map(Number);
  const endIndex = endYear * 12 + (endMonthNumber - 1);
  const startIndex = endIndex - (resolved.months - 1);
  const startYear = Math.floor(startIndex / 12);
  const startMonthNumber = (startIndex % 12) + 1;
  if (startYear < 1900) {
    throw new RangeError("The selected history starts before year 1900.");
  }

  const lines: string[] = [CSV_HEADER];
  const random = resolved.seed === DEMAND_CSV_DEFAULT_OPTIONS.seed ? null : mulberry32(resolved.seed);
  const stockStartIndex = Math.max(0, resolved.months - DEMAND_CSV_STOCK_MONTHS);
  let stockMovements = 0;

  for (let m = 0; m < resolved.months; m++) {
    const dateIndex = startIndex + m;
    const year = Math.floor(dateIndex / 12);
    const month = (dateIndex % 12) + 1;
    const calendarMonthIndex = month - 1;
    const date = formatDate(year, month, 1);
    const seededMonth = m >= stockStartIndex;
    const firstStockMonth = m === stockStartIndex;

    for (const product of PRODUCTS) {
      const seasonalBase =
        product.base * (1 + product.growth * m) * product.season[calendarMonthIndex] +
        product.noise[calendarMonthIndex] * 4;
      const quantity =
        random === null
          ? Math.max(0, Math.round(seasonalBase))
          : Math.max(0, Math.round(seasonalBase * (0.9 + random() * 0.2)));
      let stockIn = "";
      let stockOut = "";
      if (seededMonth) {
        const outbound =
          product.outboundRate > 0 ? Math.max(1, Math.round(quantity * product.outboundRate)) : 0;
        // The first seeded month brings stock up to its closing target; later
        // months replenish exactly what went out so the target stays stable.
        const inbound = firstStockMonth ? outbound + product.targetStock : outbound;
        stockIn = String(inbound);
        stockOut = String(outbound);
        if (inbound > 0) {
          stockMovements++;
        }
        if (outbound > 0) {
          stockMovements++;
        }
      }
      lines.push(
        [
          product.sku,
          date,
          quantity,
          `"${product.name}"`,
          product.category,
          product.price,
          product.supplier,
          product.minimumStockLevel,
          stockIn,
          stockOut,
        ].join(","),
      );
    }
  }

  const closingStockUnits = PRODUCTS.reduce((total, product) => total + product.targetStock, 0);
  const closingStockValueCents = PRODUCTS.reduce(
    (total, product) => total + Math.round(Number(product.price) * 100) * product.targetStock,
    0,
  );

  return {
    content: `${lines.join("\n")}\n`,
    filename: `demand-history-${resolved.endMonth}.csv`,
    stats: {
      skuCount: PRODUCTS.length,
      categories: [...new Set(PRODUCTS.map((product) => product.category))],
      supplierCount: new Set(PRODUCTS.map((product) => product.supplier)).size,
      rows: resolved.months * PRODUCTS.length,
      months: resolved.months,
      startMonth: `${String(startYear).padStart(4, "0")}-${pad2(startMonthNumber)}`,
      endMonth: resolved.endMonth,
      stockSkus: PRODUCTS.length,
      stockMovements,
      closingStockUnits,
      closingStockValue: closingStockValueCents / 100,
      lowStockSkus: PRODUCTS.filter(
        (product) => product.targetStock <= Number(product.minimumStockLevel),
      ).length,
      outOfStockSkus: PRODUCTS.filter((product) => product.targetStock === 0).length,
      dormantSkus: PRODUCTS.filter((product) => product.outboundRate === 0).length,
    },
    options: resolved,
  };
}
