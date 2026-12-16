export type UserRole = "ADMIN" | "STAFF";

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: AuthUser;
}

/** Stable pagination envelope returned by the Spring Boot API. */
export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryInput {
  name: string;
  description: string | null;
}

export interface Supplier {
  id: number;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierInput {
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export interface NamedOption {
  id: number;
  name: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string | null;
  categoryId: number;
  categoryName: string;
  supplierId: number | null;
  supplierName: string | null;
  unitPrice: number;
  quantityOnHand: number;
  minimumStockLevel: number;
  lowStock: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInput {
  sku: string;
  name: string;
  description: string | null;
  categoryId: number;
  supplierId: number | null;
  unitPrice: number;
  minimumStockLevel: number;
}

export interface ProductUpdateInput extends ProductInput {
  version: number;
}

export type StockTransactionType = "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT";

export interface StockMovement {
  id: number;
  productId: number;
  productSku: string;
  productName: string;
  type: StockTransactionType;
  /** Positive amount for stock in/out; signed delta for adjustments. */
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  note: string | null;
  performedBy: string | null;
  createdAt: string;
}

export interface StockMovementInput {
  productId: number;
  type: StockTransactionType;
  quantity: number;
  note: string | null;
}

export interface CategoryStock {
  categoryId: number;
  categoryName: string;
  productCount: number;
  unitsOnHand: number;
  stockValue: number;
}

export interface MovementTrendPoint {
  /** UTC calendar day in ISO form, e.g. `2026-12-16`. */
  date: string;
  unitsIn: number;
  unitsOut: number;
  /** Total absolute units adjusted, so shrinkage and surplus both count. */
  adjustmentUnits: number;
}

export interface LowStockProduct {
  id: number;
  sku: string;
  name: string;
  categoryName: string;
  quantityOnHand: number;
  minimumStockLevel: number;
  unitPrice: number;
}

/** Single read model returned by `GET /api/dashboard/summary`. */
export interface DashboardSummary {
  totalProducts: number;
  totalCategories: number;
  totalSuppliers: number;
  totalUnitsOnHand: number;
  totalStockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalMovements: number;
  stockByCategory: CategoryStock[];
  /** 14 UTC days, oldest first, ending today. */
  movementTrend: MovementTrendPoint[];
  lowStockProducts: LowStockProduct[];
  recentMovements: StockMovement[];
}

export type NotificationType = "LOW_STOCK";
export type NotificationSeverity = "OUT_OF_STOCK" | "LOW_STOCK";
export type NotificationStatus = "UNREAD" | "READ";

/** Persisted low-stock alert returned by `GET /api/notifications`. */
export interface NotificationItem {
  id: number;
  productId: number;
  productSku: string;
  productName: string;
  type: NotificationType;
  /** Derived from the quantity captured when the alert was raised. */
  severity: NotificationSeverity;
  status: NotificationStatus;
  message: string;
  /** Units on hand when the alert was raised. */
  quantity: number;
  /** The product's minimum stock level when the alert was raised. */
  threshold: number;
  createdAt: string;
  readAt?: string;
}

/** Unread alert count used by the shell badge and the notifications page. */
export interface UnreadCount {
  count: number;
}

/** Number of unread alerts transitioned by a mark-all-read request. */
export interface MarkAllReadResult {
  updated: number;
}

export type ReportType = "INVENTORY_SUMMARY" | "STOCK_MOVEMENTS" | "LOW_STOCK";
export type ReportStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

/**
 * Persisted asynchronous CSV report job from `GET /api/reports`. Nullable
 * metadata is omitted by the API until the job lifecycle sets it.
 */
export interface ReportJob {
  id: number;
  type: ReportType;
  status: ReportStatus;
  fileName?: string | null;
  rowCount?: number | null;
  errorMessage?: string | null;
  requestedBy?: string | null;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
}

export interface DemandHistoryPoint {
  /** First day of the month in ISO form, e.g. `2023-01-01`. */
  period: string;
  demandQuantity: number;
}

export interface DemandForecastPoint {
  /** First day of the forecast month in ISO form, e.g. `2026-01-01`. */
  period: string;
  forecastQuantity: number;
}

export type ForecastModel = "SEASONAL_TREND" | "MOVING_AVERAGE";
export type ForecastGranularity = "WEEKLY" | "MONTHLY" | "QUARTERLY" | "YEARLY";

/** One SKU's stored demand history and its on-request demand forecast. */
export interface ProductForecast {
  productId: number;
  sku: string;
  name: string;
  category: string;
  supplier?: string;
  unitPrice: number;
  averageMonthlyDemand: number;
  model: ForecastModel;
  historyMonths: number;
  historyStart: string;
  historyEnd: string;
  forecastTotal: number;
  /** Mean absolute error over the holdout backtest, in demand units. */
  backtestMae: number;
  /** Mean absolute percentage error over the holdout; null when held-out actuals are zero. */
  backtestMape: number | null;
  /** Number of most-recent months held out for the backtest. */
  backtestHoldoutMonths: number;
  history: DemandHistoryPoint[];
  forecast: DemandForecastPoint[];
}

/** Response returned by `GET /api/forecast` for the requested horizon and granularity. */
export interface DemandForecastResponse {
  forecastMonths: number;
  granularity: ForecastGranularity;
  products: ProductForecast[];
}

/** Per-SKU row in the CSV import result. */
export interface ImportedProductSummary {
  sku: string;
  name: string;
  category: string;
  supplier?: string;
  created: boolean;
  historyMonths: number;
  totalDemand: number;
  periodStart: string;
  periodEnd: string;
}

/** Response returned by `POST /api/forecast/import`. */
export interface DemandImportSummary {
  productsImported: number;
  productsCreated: number;
  categoriesCreated: number;
  suppliersCreated: number;
  monthlyObservations: number;
  periodStart: string;
  periodEnd: string;
  products: ImportedProductSummary[];
}

/** Response returned by `POST /api/admin/reset`. */
export interface ResetSummaryResponse {
  demandHistoryDeleted: number;
  notificationsDeleted: number;
  reportJobsDeleted: number;
  stockMovementsDeleted: number;
  productsDeleted: number;
  suppliersDeleted: number;
  categoriesDeleted: number;
  usersPreserved: number;
}

/** RFC 9457 problem detail returned by the Spring Boot API. */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string>;
  timestamp?: string;
}
