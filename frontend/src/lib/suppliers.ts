import "server-only";

import { apiRequest } from "@/lib/api";
import type { NamedOption, PageResponse, Supplier, SupplierInput } from "@/lib/api-types";

export interface SupplierListParams {
  search?: string;
  page?: number;
  size?: number;
}

/**
 * Supplier endpoints. These functions only run on the server so the JWT stays
 * inside the BFF boundary and never reaches browser JavaScript.
 */
export async function listSuppliers(
  params: SupplierListParams,
  token: string,
): Promise<PageResponse<Supplier>> {
  const query = new URLSearchParams();
  const search = params.search?.trim();
  if (search) {
    query.set("search", search);
  }
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.size !== undefined) {
    query.set("size", String(params.size));
  }
  query.set("sort", "name,asc");

  return apiRequest<PageResponse<Supplier>>(`/api/suppliers?${query.toString()}`, { token });
}

/**
 * Loads supplier choices for product forms and filters. A single large page is
 * enough for the small, stable supplier list this dashboard manages.
 */
export async function listSupplierOptions(token: string): Promise<NamedOption[]> {
  const result = await listSuppliers({ size: 1000 }, token);
  return result.content.map((supplier) => ({ id: supplier.id, name: supplier.name }));
}

export async function createSupplier(input: SupplierInput, token: string): Promise<Supplier> {
  return apiRequest<Supplier>("/api/suppliers", {
    method: "POST",
    body: input,
    token,
  });
}

export async function updateSupplier(
  id: number,
  input: SupplierInput,
  token: string,
): Promise<Supplier> {
  return apiRequest<Supplier>(`/api/suppliers/${id}`, {
    method: "PUT",
    body: input,
    token,
  });
}

export async function deleteSupplier(id: number, token: string): Promise<void> {
  await apiRequest<void>(`/api/suppliers/${id}`, {
    method: "DELETE",
    token,
  });
}
