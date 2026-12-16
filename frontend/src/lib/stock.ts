import "server-only";

import { apiRequest } from "@/lib/api";
import type {
  PageResponse,
  Product,
  StockMovement,
  StockMovementInput,
  StockTransactionType,
} from "@/lib/api-types";
import { listProducts } from "@/lib/products";

export interface StockMovementListParams {
  productId?: number;
  type?: StockTransactionType;
  page?: number;
  size?: number;
}

/** A compact product view for the movement form and ledger filter. */
export interface StockProductOption {
  id: number;
  sku: string;
  name: string;
  quantityOnHand: number;
  minimumStockLevel: number;
  lowStock: boolean;
}

function buildStockQuery(params: StockMovementListParams): URLSearchParams {
  const query = new URLSearchParams();
  if (params.productId !== undefined) {
    query.set("productId", String(params.productId));
  }
  if (params.type !== undefined) {
    query.set("type", params.type);
  }
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.size !== undefined) {
    query.set("size", String(params.size));
  }
  // The API orders the ledger newest first (createdAt desc, id desc).
  return query;
}

export async function listStockMovements(
  params: StockMovementListParams,
  token: string,
): Promise<PageResponse<StockMovement>> {
  const query = buildStockQuery(params);
  const queryString = query.toString();
  return apiRequest<PageResponse<StockMovement>>(
    queryString ? `/api/stock-movements?${queryString}` : "/api/stock-movements",
    { token },
  );
}

export async function recordStockMovement(
  input: StockMovementInput,
  token: string,
): Promise<StockMovement> {
  return apiRequest<StockMovement>("/api/stock-movements", {
    method: "POST",
    body: input,
    token,
  });
}

/**
 * Loads the product picker for stock movements. The option labels carry the
 * current on-hand quantity so the form reflects server state before recording.
 */
export async function listStockProductOptions(token: string): Promise<StockProductOption[]> {
  const page = await listProducts({ page: 0, size: 100 }, token);
  return page.content.map(toStockProductOption);
}

function toStockProductOption(product: Product): StockProductOption {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    quantityOnHand: product.quantityOnHand,
    minimumStockLevel: product.minimumStockLevel,
    lowStock: product.lowStock,
  };
}
