import "server-only";

import { apiRequest } from "@/lib/api";
import type {
  PageResponse,
  Product,
  ProductInput,
  ProductUpdateInput,
} from "@/lib/api-types";

export interface ProductListParams {
  search?: string;
  categoryId?: number;
  supplierId?: number;
  page?: number;
  size?: number;
}

function buildProductQuery(params: ProductListParams): URLSearchParams {
  const query = new URLSearchParams();
  const search = params.search?.trim();
  if (search) {
    query.set("search", search);
  }
  if (params.categoryId !== undefined) {
    query.set("categoryId", String(params.categoryId));
  }
  if (params.supplierId !== undefined) {
    query.set("supplierId", String(params.supplierId));
  }
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.size !== undefined) {
    query.set("size", String(params.size));
  }
  query.set("sort", "name,asc");
  return query;
}

/**
 * Product endpoints. These functions only run on the server so the JWT stays
 * inside the BFF boundary and never reaches browser JavaScript.
 */
export async function listProducts(
  params: ProductListParams,
  token: string,
): Promise<PageResponse<Product>> {
  const query = buildProductQuery(params);
  return apiRequest<PageResponse<Product>>(`/api/products?${query.toString()}`, { token });
}

export async function createProduct(input: ProductInput, token: string): Promise<Product> {
  return apiRequest<Product>("/api/products", {
    method: "POST",
    body: input,
    token,
  });
}

export async function updateProduct(
  id: number,
  input: ProductUpdateInput,
  token: string,
): Promise<Product> {
  return apiRequest<Product>(`/api/products/${id}`, {
    method: "PUT",
    body: input,
    token,
  });
}

export async function deleteProduct(id: number, token: string): Promise<void> {
  await apiRequest<void>(`/api/products/${id}`, {
    method: "DELETE",
    token,
  });
}
