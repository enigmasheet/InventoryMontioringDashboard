import "server-only";

import { apiRequest } from "@/lib/api";
import type { Category, CategoryInput, NamedOption, PageResponse } from "@/lib/api-types";

export interface CategoryListParams {
  search?: string;
  page?: number;
  size?: number;
}

/**
 * Category endpoints. These functions only run on the server so the JWT stays
 * inside the BFF boundary and never reaches browser JavaScript.
 */
export async function listCategories(
  params: CategoryListParams,
  token: string,
): Promise<PageResponse<Category>> {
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

  return apiRequest<PageResponse<Category>>(`/api/categories?${query.toString()}`, { token });
}

/**
 * Loads category choices for product forms and filters. A single large page is
 * enough for the small, stable taxonomy this dashboard manages.
 */
export async function listCategoryOptions(token: string): Promise<NamedOption[]> {
  const result = await listCategories({ size: 1000 }, token);
  return result.content.map((category) => ({ id: category.id, name: category.name }));
}

export async function createCategory(input: CategoryInput, token: string): Promise<Category> {
  return apiRequest<Category>("/api/categories", {
    method: "POST",
    body: input,
    token,
  });
}

export async function updateCategory(
  id: number,
  input: CategoryInput,
  token: string,
): Promise<Category> {
  return apiRequest<Category>(`/api/categories/${id}`, {
    method: "PUT",
    body: input,
    token,
  });
}

export async function deleteCategory(id: number, token: string): Promise<void> {
  await apiRequest<void>(`/api/categories/${id}`, {
    method: "DELETE",
    token,
  });
}
