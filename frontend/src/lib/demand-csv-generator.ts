/**
 * Deterministic demand-history CSV generator shared by the browser download
 * button and the server action that imports generated data. It uses no Node or
 * DOM APIs so both environments produce byte-identical files.
 *
 * The generated dataset models a 14-SKU retail catalogue across five categories
 * and ten suppliers: seasonal demand with seeded month-to-month noise keyed on
 * seed, SKU and calendar month, per-SKU planned promotions, a November/December
 * holiday lift, occasional unplanned demand spikes, and product lifecycles
 * (launch ramp, mature flatliner, strong grower, declining, slow mover and an
 * overstocked SKU). Stock columns are written for every month from a
 * periodic-review (s, S) inventory policy with case-pack rounding and lost-sales
 * stockouts, so on-hand stock, orders and stockouts behave like a real
 * warehouse instead of a flat target balance.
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
  /** Seed for repeatable demand noise and promotions. Defaults to 313, matching the bundled sample. */
  seed?: number;
}

export interface ResolvedDemandCsvOptions {
  months: number;
  endMonth: string;
  seed: number;
}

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
  /** SKUs whose rows include seeded inventory movements. */
  stockSkus: number;
  /** Stock ledger rows created when importing the generated file (one per non-zero movement). */
  stockMovements: number;
  /** Total on-hand units after the seeded closing month. */
  closingStockUnits: number;
  /** Inventory value at the seeded closing stock levels. */
  closingStockValue: number;
  /** Seeded SKUs at or below their minimum stock level (includes out-of-stock SKUs). */
  lowStockSkus: number;
  /** Seeded SKUs that close at zero units on hand. */
  outOfStockSkus: number;
  /** Seeded SKUs holding stock but with no outbound units in the last three months. */
  dormantSkus: number;
}

export interface GeneratedDemandCsv {
  content: string;
  filename: string;
  stats: DemandCsvStats;
  options: ResolvedDemandCsvOptions;
}

type StockBehavior = "standard" | "runout" | "dormant";

interface ProductTemplate {
  sku: string;
  name: string;
  category: string;
  price: string;
  supplier: string;
  minimumStockLevel: string;
  /** Average monthly demand at the start of the generated window. */
  base: number;
  /** Monthly multiplicative growth applied before seasonality; negative values decline. */
  monthlyGrowth: number;
  /** Share of the base demand available in month 0 of a launch ramp (1 = no ramp). */
  launchFrom?: number;
  /** Months over which a launch ramp reaches full demand. */
  launchMonths?: number;
  /** Calendar-month seasonality factors (January first). */
  season: readonly number[];
  /** Calendar months (1-12) with a planned promotion each year. */
  promoMonths: readonly number[];
  /** Planned promotion demand lift (0.2 = +20%). */
  promoUplift: number;
  /** Relative half-range of seeded month-to-month demand noise (0.1 = ±10%). */
  noise: number;
  /** Periodic-review reorder point in units. */
  reorderPoint: number;
  /** Order-up-to level in units. */
  orderUpTo: number;
  /** Supplier case pack; orders are rounded up to a multiple of this size. */
  packSize: number;
  /**
   * `runout`: no replenishment in the last few months so the SKU sells out.
   * `dormant`: no movements in the last few months so stock sits unsold.
   */
  stockBehavior?: StockBehavior;
}

/** Months at the end of the window with no replenishment for a runout SKU. */
const RUNOUT_RECENT_MONTHS = 4;

/** Months at the end of the window with no outbound demand for a dormant SKU. */
const DORMANT_RECENT_MONTHS = 4;

/** Calendar-month lifts applied to every SKU around the November/December holidays. */
const HOLIDAY_LIFT: Readonly<Record<number, number>> = { 11: 1.08, 12: 1.12 };

/** Closing stock with no outbound units over this many months counts as dormant. */
const DORMANT_OUTBOUND_WINDOW_MONTHS = 3;

/** Chance of an unplanned demand spike in any SKU-month. */
const FLASH_PROMO_CHANCE = 0.05;
const FLASH_PROMO_MIN_LIFT = 0.12;
const FLASH_PROMO_EXTRA_LIFT = 0.18;

const CSV_HEADER =
  "sku,date,demand_qty,product_name,category,unit_price,supplier,minimum_stock_level,stock_in_qty,stock_out_qty";

const PRODUCTS: readonly ProductTemplate[] = [
  {
    sku: "BEV-001",
    name: "Sparkling Cola 330ml",
    category: "Beverages",
    price: "1.20",
    supplier: "Acme Beverages",
    minimumStockLevel: "200",
    base: 420,
    monthlyGrowth: 0.0015,
    season: [0.9, 0.92, 0.98, 1.04, 1.12, 1.2, 1.26, 1.22, 1.05, 0.96, 0.93, 1.06],
    promoMonths: [5, 6],
    promoUplift: 0.18,
    noise: 0.1,
    reorderPoint: 672,
    orderUpTo: 1176,
    packSize: 24,
  },
  {
    sku: "BEV-002",
    name: "Orange Juice 1L",
    category: "Beverages",
    price: "3.25",
    supplier: "FreshPress",
    minimumStockLevel: "140",
    base: 240,
    monthlyGrowth: 0.002,
    season: [1.1, 1.1, 1.1, 1.04, 0.97, 0.92, 0.88, 0.9, 0.95, 1.0, 1.04, 1.1],
    promoMonths: [1],
    promoUplift: 0.12,
    noise: 0.11,
    reorderPoint: 384,
    orderUpTo: 660,
    packSize: 12,
  },
  {
    sku: "BEV-003",
    name: "Green Tea 500ml",
    category: "Beverages",
    price: "1.80",
    supplier: "FreshPress",
    minimumStockLevel: "120",
    base: 300,
    monthlyGrowth: -0.003,
    season: [0.94, 0.92, 0.97, 1.02, 1.1, 1.17, 1.22, 1.19, 1.05, 0.98, 0.95, 1.0],
    promoMonths: [6, 7],
    promoUplift: 0.15,
    noise: 0.12,
    reorderPoint: 456,
    orderUpTo: 744,
    packSize: 24,
    stockBehavior: "dormant",
  },
  {
    sku: "BEV-004",
    name: "Cold Brew Coffee 250ml",
    category: "Beverages",
    price: "2.65",
    supplier: "FreshPress",
    minimumStockLevel: "100",
    base: 130,
    monthlyGrowth: 0.01,
    launchFrom: 0.45,
    launchMonths: 24,
    season: [0.95, 0.95, 1.0, 1.05, 1.12, 1.2, 1.22, 1.18, 1.05, 0.98, 0.92, 0.9],
    promoMonths: [7, 8],
    promoUplift: 0.2,
    noise: 0.14,
    reorderPoint: 336,
    orderUpTo: 528,
    packSize: 12,
  },
  {
    sku: "SNK-001",
    name: "Sea Salt Chips 150g",
    category: "Snacks",
    price: "2.10",
    supplier: "CrispCo",
    minimumStockLevel: "160",
    base: 260,
    monthlyGrowth: 0.001,
    season: [1.05, 0.98, 1.0, 1.02, 1.04, 0.96, 0.92, 0.95, 1.03, 1.1, 1.18, 1.25],
    promoMonths: [11, 12],
    promoUplift: 0.2,
    noise: 0.1,
    reorderPoint: 492,
    orderUpTo: 792,
    packSize: 12,
  },
  {
    sku: "SNK-002",
    name: "Roasted Almonds 200g",
    category: "Snacks",
    price: "5.40",
    supplier: "NutHouse",
    minimumStockLevel: "50",
    base: 140,
    monthlyGrowth: 0.004,
    season: [1.0, 0.95, 0.92, 0.9, 0.94, 0.98, 1.0, 1.02, 1.06, 1.1, 1.12, 1.18],
    promoMonths: [11, 12],
    promoUplift: 0.15,
    noise: 0.09,
    reorderPoint: 1300,
    orderUpTo: 1650,
    packSize: 6,
  },
  {
    sku: "SNK-003",
    name: "Dark Chocolate Bar 90g",
    category: "Snacks",
    price: "2.75",
    supplier: "CocoaTrail",
    minimumStockLevel: "70",
    base: 190,
    monthlyGrowth: 0.002,
    season: [1.02, 1.04, 1.0, 0.96, 0.92, 0.9, 0.9, 0.94, 0.98, 1.06, 1.15, 1.24],
    promoMonths: [2, 11],
    promoUplift: 0.12,
    noise: 0.1,
    reorderPoint: 180,
    orderUpTo: 324,
    packSize: 12,
    stockBehavior: "runout",
  },
  {
    sku: "PAN-001",
    name: "Instant Noodles 85g",
    category: "Pantry",
    price: "0.95",
    supplier: "GoldenGrain",
    minimumStockLevel: "150",
    base: 360,
    monthlyGrowth: 0,
    season: [1.0, 0.98, 0.99, 1.0, 1.01, 1.0, 0.99, 1.0, 1.01, 1.02, 1.0, 1.0],
    promoMonths: [1, 10],
    promoUplift: 0.15,
    noise: 0.09,
    reorderPoint: 456,
    orderUpTo: 840,
    packSize: 24,
  },
  {
    sku: "PAN-002",
    name: "Extra Virgin Olive Oil 500ml",
    category: "Pantry",
    price: "18.50",
    supplier: "OliveRoute",
    minimumStockLevel: "40",
    base: 75,
    monthlyGrowth: 0.004,
    season: [1.05, 1.03, 1.0, 0.97, 0.95, 0.93, 0.92, 0.94, 0.97, 1.02, 1.06, 1.12],
    promoMonths: [11, 12],
    promoUplift: 0.15,
    noise: 0.1,
    reorderPoint: 138,
    orderUpTo: 228,
    packSize: 6,
  },
  {
    sku: "HSH-001",
    name: "Citrus Dish Soap 750ml",
    category: "Household",
    price: "3.60",
    supplier: "CleanWorks",
    minimumStockLevel: "100",
    base: 180,
    monthlyGrowth: 0.002,
    season: [1.0, 0.99, 1.02, 1.04, 1.03, 1.0, 0.98, 0.97, 0.98, 1.0, 1.0, 1.0],
    promoMonths: [3, 4],
    promoUplift: 0.2,
    noise: 0.1,
    reorderPoint: 300,
    orderUpTo: 504,
    packSize: 12,
  },
  {
    sku: "HSH-002",
    name: "Microfibre Cloth Pack",
    category: "Household",
    price: "6.20",
    supplier: "CleanWorks",
    minimumStockLevel: "50",
    base: 95,
    monthlyGrowth: 0.001,
    season: [0.95, 0.95, 1.08, 1.15, 1.12, 1.02, 0.95, 0.92, 0.95, 1.0, 0.98, 0.93],
    promoMonths: [3, 4, 5],
    promoUplift: 0.18,
    noise: 0.12,
    reorderPoint: 150,
    orderUpTo: 258,
    packSize: 6,
  },
  {
    sku: "HSH-003",
    name: "Paper Towels 2-Roll",
    category: "Household",
    price: "4.10",
    supplier: "CleanWorks",
    minimumStockLevel: "120",
    base: 220,
    monthlyGrowth: 0.003,
    season: [1.02, 1.0, 1.0, 0.98, 0.97, 0.96, 0.96, 0.98, 1.0, 1.03, 1.04, 1.06],
    promoMonths: [10],
    promoUplift: 0.12,
    noise: 0.09,
    reorderPoint: 420,
    orderUpTo: 672,
    packSize: 12,
  },
  {
    sku: "PC-001",
    name: "Aloe Hand Wash 250ml",
    category: "Personal Care",
    price: "4.75",
    supplier: "PureCare",
    minimumStockLevel: "80",
    base: 150,
    monthlyGrowth: 0.001,
    season: [1.12, 1.1, 1.04, 0.99, 0.95, 0.92, 0.9, 0.93, 0.97, 1.0, 1.06, 1.14],
    promoMonths: [11, 12],
    promoUplift: 0.15,
    noise: 0.1,
    reorderPoint: 252,
    orderUpTo: 420,
    packSize: 12,
  },
  {
    sku: "PC-002",
    name: "Daily Shampoo 400ml",
    category: "Personal Care",
    price: "9.90",
    supplier: "GlowLab",
    minimumStockLevel: "60",
    base: 140,
    monthlyGrowth: -0.007,
    season: [0.98, 0.96, 0.96, 0.98, 1.02, 1.06, 1.08, 1.06, 1.02, 0.98, 0.96, 1.02],
    promoMonths: [6],
    promoUplift: 0.12,
    noise: 0.1,
    reorderPoint: 180,
    orderUpTo: 300,
    packSize: 12,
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

/** Small deterministic PRNG returning floats in [0, 1). */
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

/**
 * Independent random stream keyed on seed, SKU and absolute calendar month, so
 * a given SKU-month keeps the same noise regardless of the chosen window.
 */
function monthRandom(seed: number, productIndex: number, dateIndex: number): () => number {
  const mixed =
    Math.imul(seed, 0x9e3779b1) ^
    Math.imul(productIndex + 1, 0x85ebca6b) ^
    Math.imul(dateIndex + 1, 0xc2b2ae35);
  return mulberry32(mixed >>> 0);
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

function demandForMonth(
  product: ProductTemplate,
  calendarMonth: number,
  monthIndex: number,
  random: () => number,
): number {
  const growth = Math.pow(1 + product.monthlyGrowth, monthIndex);
  const launch =
    product.launchFrom === undefined
      ? 1
      : product.launchFrom +
        (1 - product.launchFrom) * Math.min(1, monthIndex / (product.launchMonths ?? 24));
  const seasonal = product.base * growth * launch * product.season[calendarMonth - 1];
  const plannedPromo = product.promoMonths.includes(calendarMonth)
    ? 1 + product.promoUplift
    : 1;
  const holiday = HOLIDAY_LIFT[calendarMonth] ?? 1;
  const residual = 1 + product.noise * (random() * 2 - 1);
  const spikeRoll = random();
  const spike =
    spikeRoll < FLASH_PROMO_CHANCE
      ? 1 + FLASH_PROMO_MIN_LIFT + random() * FLASH_PROMO_EXTRA_LIFT
      : 1;
  return Math.max(0, Math.round(seasonal * plannedPromo * holiday * residual * spike));
}

interface ProductSimulation {
  demand: number[];
  stockIn: number[];
  stockOut: number[];
  closingStock: number;
  recentOutbound: number;
}

function simulateProduct(
  product: ProductTemplate,
  productIndex: number,
  months: number,
  startCalendarMonth: number,
  startDateIndex: number,
  seed: number,
): ProductSimulation {
  const demand: number[] = [];
  const stockIn: number[] = [];
  const stockOut: number[] = [];
  let onHand = 0;

  for (let monthIndex = 0; monthIndex < months; monthIndex++) {
    const calendarMonth = ((startCalendarMonth - 1 + monthIndex) % 12) + 1;
    const random = monthRandom(seed, productIndex, startDateIndex + monthIndex);
    const quantity = demandForMonth(product, calendarMonth, monthIndex, random);
    demand.push(quantity);

    const inDormantTail =
      product.stockBehavior === "dormant" && monthIndex >= months - DORMANT_RECENT_MONTHS;
    const inRunoutTail =
      product.stockBehavior === "runout" && monthIndex >= months - RUNOUT_RECENT_MONTHS;

    let inbound = 0;
    // A dormant SKU stops shipping but still receives a final reorder when it
    // falls to its reorder point, so stock sits on hand unsold. A runout SKU
    // stops ordering in its tail and sells down to zero.
    if (!inRunoutTail && onHand <= product.reorderPoint) {
      const gap = product.orderUpTo - onHand;
      if (gap > 0) {
        inbound = Math.ceil(gap / product.packSize) * product.packSize;
      }
    }
    onHand += inbound;

    const outbound = inDormantTail ? 0 : Math.min(quantity, onHand);
    onHand -= outbound;

    stockIn.push(inbound);
    stockOut.push(outbound);
  }

  const recentStart = Math.max(0, months - DORMANT_OUTBOUND_WINDOW_MONTHS);
  const recentOutbound = stockOut
    .slice(recentStart)
    .reduce((total, quantity) => total + quantity, 0);

  return { demand, stockIn, stockOut, closingStock: onHand, recentOutbound };
}

export function buildDemandCsv(options: DemandCsvOptions = {}): GeneratedDemandCsv {
  const resolved = resolveDemandCsvOptions(options);
  const [endYear, endMonthNumber] = resolved.endMonth.split("-").map(Number);
  const endIndex = endYear * 12 + (endMonthNumber - 1);
  const startIndex = endIndex - (resolved.months - 1);
  const startYear = Math.floor(startIndex / 12);
  const startMonthNumber = (startIndex % 12) + 1;
  const startCalendarMonth = (startIndex % 12) + 1;
  if (startYear < 1900) {
    throw new RangeError("The selected history starts before year 1900.");
  }

  const simulations = PRODUCTS.map((product, productIndex) =>
    simulateProduct(
      product,
      productIndex,
      resolved.months,
      startCalendarMonth,
      startIndex,
      resolved.seed,
    ),
  );

  const lines: string[] = [CSV_HEADER];
  let stockMovements = 0;

  for (let m = 0; m < resolved.months; m++) {
    const dateIndex = startIndex + m;
    const year = Math.floor(dateIndex / 12);
    const month = (dateIndex % 12) + 1;
    const date = formatDate(year, month, 1);

    for (const [productIndex, product] of PRODUCTS.entries()) {
      const simulation = simulations[productIndex];
      const stockIn = simulation.stockIn[m];
      const stockOut = simulation.stockOut[m];
      if (stockIn > 0) {
        stockMovements++;
      }
      if (stockOut > 0) {
        stockMovements++;
      }
      lines.push(
        [
          product.sku,
          date,
          simulation.demand[m],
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

  const closingStockUnits = simulations.reduce(
    (total, simulation) => total + simulation.closingStock,
    0,
  );
  const closingStockValueCents = PRODUCTS.reduce(
    (total, product, productIndex) =>
      total + Math.round(Number(product.price) * 100) * simulations[productIndex].closingStock,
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
        (product, productIndex) =>
          simulations[productIndex].closingStock <= Number(product.minimumStockLevel),
      ).length,
      outOfStockSkus: PRODUCTS.filter(
        (_product, productIndex) => simulations[productIndex].closingStock === 0,
      ).length,
      dormantSkus: PRODUCTS.filter(
        (_product, productIndex) =>
          simulations[productIndex].closingStock > 0 &&
          simulations[productIndex].recentOutbound === 0,
      ).length,
    },
    options: resolved,
  };
}
