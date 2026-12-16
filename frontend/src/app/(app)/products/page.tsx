import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Package,
  Search,
  SearchX,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ProductCreateCard } from "@/components/products/product-create-card";
import { ProductRow } from "@/components/products/product-row";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import type { NamedOption, PageResponse, Product } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { listCategoryOptions } from "@/lib/categories";
import { listProducts } from "@/lib/products";
import { listSupplierOptions } from "@/lib/suppliers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Products",
};

const PAGE_SIZE = 10;
const MAX_SEARCH_LENGTH = 120;

interface ProductFilters {
  search: string;
  categoryId?: number;
  supplierId?: number;
}

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function parsePage(raw: string): number {
  if (!/^[1-9]\d*$/.test(raw)) {
    return 1;
  }
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) ? parsed : 1;
}

function parseIdFilter(raw: string): number | undefined {
  if (!/^[1-9]\d*$/.test(raw)) {
    return undefined;
  }
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

function productsHref(filters: ProductFilters, page = 1): string {
  const query = new URLSearchParams();
  if (filters.search) {
    query.set("search", filters.search);
  }
  if (filters.categoryId !== undefined) {
    query.set("categoryId", String(filters.categoryId));
  }
  if (filters.supplierId !== undefined) {
    query.set("supplierId", String(filters.supplierId));
  }
  if (page > 1) {
    query.set("page", String(page));
  }
  const queryString = query.toString();
  return queryString ? `/products?${queryString}` : "/products";
}

export default async function ProductsPage(props: PageProps<"/products">) {
  const token = await requireSessionToken();
  const params = await props.searchParams;

  const filters: ProductFilters = {
    search: firstValue(params.search).trim().slice(0, MAX_SEARCH_LENGTH),
    categoryId: parseIdFilter(firstValue(params.categoryId)),
    supplierId: parseIdFilter(firstValue(params.supplierId)),
  };
  const page = parsePage(firstValue(params.page));

  let result: PageResponse<Product>;
  let categories: NamedOption[];
  let suppliers: NamedOption[];
  try {
    [result, categories, suppliers] = await Promise.all([
      listProducts({ ...filters, page: page - 1, size: PAGE_SIZE }, token),
      listCategoryOptions(token),
      listSupplierOptions(token),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const { search, categoryId, supplierId } = filters;
  const hasFilters = Boolean(search) || categoryId !== undefined || supplierId !== undefined;
  const totalPages = result.totalPages;
  const currentPage = result.page + 1;
  const outOfRange = result.content.length === 0 && currentPage > 1 && totalPages > 0;
  const hasRows = result.content.length > 0;
  const startIndex = hasRows ? result.page * result.size + 1 : 0;
  const endIndex = result.page * result.size + result.content.length;
  const filterKey = `${search}|${categoryId ?? ""}|${supplierId ?? ""}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Maintain the product catalogue with unique SKUs, pricing, reorder thresholds, and optional category or supplier links."
        actions={
          <Badge variant="outline">
            {result.totalElements} {result.totalElements === 1 ? "product" : "products"}
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <section aria-labelledby="product-list-heading" className="min-w-0">
          <Card>
            <CardHeader>
              <CardTitle id="product-list-heading">All products</CardTitle>
              <CardDescription>
                Sorted by name. Search matches any part of a product name or SKU, then narrow by
                category or supplier.
              </CardDescription>

              <form
                key={filterKey}
                action="/products"
                method="get"
                role="search"
                aria-label="Filter products"
                className="mt-2 flex flex-wrap items-center gap-2"
              >
                <div className="relative min-w-0 flex-1 basis-44">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    name="search"
                    defaultValue={search}
                    placeholder="Search by name or SKU"
                    aria-label="Search products by name or SKU"
                    maxLength={MAX_SEARCH_LENGTH}
                    className="h-9 pl-8"
                  />
                </div>
                <Select
                  name="categoryId"
                  aria-label="Filter by category"
                  defaultValue={categoryId !== undefined ? String(categoryId) : ""}
                  className="h-9 w-40"
                >
                  <option value="">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
                <Select
                  name="supplierId"
                  aria-label="Filter by supplier"
                  defaultValue={supplierId !== undefined ? String(supplierId) : ""}
                  className="h-9 w-40"
                >
                  <option value="">All suppliers</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </Select>
                <Button type="submit" variant="outline" className="h-9">
                  Apply
                </Button>
                {hasFilters && (
                  <Link
                    href="/products"
                    className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-9")}
                  >
                    Clear
                  </Link>
                )}
              </form>
            </CardHeader>

            <CardContent className={hasRows ? "px-0" : undefined}>
              {hasRows ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[60rem] border-collapse text-left text-sm">
                    <caption className="sr-only">
                      Products sorted by name
                      {search ? `, filtered by “${search}”` : ""}
                      {categoryId !== undefined ? ", filtered by category" : ""}
                      {supplierId !== undefined ? ", filtered by supplier" : ""}
                    </caption>
                    <thead>
                      <tr className="border-y bg-muted/40 text-xs tracking-wide text-muted-foreground uppercase">
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Product
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Category
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Supplier
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">
                          Unit price
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Stock
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.content.map((product) => (
                        <ProductRow
                          key={`${product.id}:${product.updatedAt}`}
                          product={product}
                          categories={categories}
                          suppliers={suppliers}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                    {hasFilters ? (
                      <SearchX className="size-5" aria-hidden="true" />
                    ) : (
                      <Package className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="space-y-1">
                    <p className="font-medium">
                      {outOfRange
                        ? "This page is empty"
                        : hasFilters
                          ? "No products match the current filters"
                          : "No products yet"}
                    </p>
                    <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                      {outOfRange
                        ? "There are fewer pages than requested. Jump to the last page to keep browsing."
                        : hasFilters
                          ? "Try a different search term, category, or supplier, or clear the filters to see every product."
                          : categories.length === 0
                            ? "Create a category first with the link in the form, then add your first product."
                            : "Add your first product with the form to start tracking stock."}
                    </p>
                  </div>
                  {outOfRange ? (
                    <Link
                      href={productsHref(filters, totalPages)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Go to page {totalPages}
                    </Link>
                  ) : hasFilters ? (
                    <Link
                      href="/products"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Clear filters
                    </Link>
                  ) : null}
                </div>
              )}
            </CardContent>

            {hasRows && (
              <CardFooter className="flex-wrap justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Showing {startIndex}–{endIndex} of {result.totalElements}
                </p>
                <nav aria-label="Products pagination" className="flex items-center gap-2">
                  {result.first ? (
                    <span
                      aria-disabled="true"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "pointer-events-none opacity-50",
                      )}
                    >
                      <ChevronLeft aria-hidden="true" />
                      Previous
                    </span>
                  ) : (
                    <Link
                      href={productsHref(filters, currentPage - 1)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <ChevronLeft aria-hidden="true" />
                      Previous
                    </Link>
                  )}

                  <span className="px-1 text-xs text-muted-foreground" aria-live="polite">
                    Page {currentPage} of {Math.max(totalPages, 1)}
                  </span>

                  {result.last ? (
                    <span
                      aria-disabled="true"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "pointer-events-none opacity-50",
                      )}
                    >
                      Next
                      <ChevronRight aria-hidden="true" />
                    </span>
                  ) : (
                    <Link
                      href={productsHref(filters, currentPage + 1)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Next
                      <ChevronRight aria-hidden="true" />
                    </Link>
                  )}
                </nav>
              </CardFooter>
            )}
          </Card>
        </section>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ProductCreateCard categories={categories} suppliers={suppliers} />
        </aside>
      </div>
    </div>
  );
}
