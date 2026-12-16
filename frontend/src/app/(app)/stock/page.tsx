import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  PackagePlus,
  SearchX,
  Settings2,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { StockMovementForm } from "@/components/stock/stock-movement-form";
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
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import type {
  PageResponse,
  StockMovement,
  StockTransactionType,
} from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { formatTimestamp } from "@/lib/format";
import {
  listStockMovements,
  listStockProductOptions,
  type StockProductOption,
} from "@/lib/stock";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Stock movements",
};

const PAGE_SIZE = 10;

const TYPE_META: Record<StockTransactionType, { label: string; className: string }> = {
  STOCK_IN: {
    label: "Stock in",
    className: "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
  },
  STOCK_OUT: {
    label: "Stock out",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  ADJUSTMENT: {
    label: "Adjustment",
    className: "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-400",
  },
};

const TYPE_ICONS = {
  STOCK_IN: ArrowDownToLine,
  STOCK_OUT: ArrowUpFromLine,
  ADJUSTMENT: Settings2,
} as const satisfies Record<StockTransactionType, unknown>;

interface StockFilters {
  productId?: number;
  type?: StockTransactionType;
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

function parseTypeFilter(raw: string): StockTransactionType | undefined {
  return raw === "STOCK_IN" || raw === "STOCK_OUT" || raw === "ADJUSTMENT" ? raw : undefined;
}

function stockHref(filters: StockFilters, page = 1): string {
  const query = new URLSearchParams();
  if (filters.productId !== undefined) {
    query.set("productId", String(filters.productId));
  }
  if (filters.type !== undefined) {
    query.set("type", filters.type);
  }
  if (page > 1) {
    query.set("page", String(page));
  }
  const queryString = query.toString();
  return queryString ? `/stock?${queryString}` : "/stock";
}

/** Displays a movement as a signed stock change regardless of how the ledger stores it. */
function signedQuantity(movement: StockMovement): string {
  if (movement.type === "STOCK_IN") {
    return `+${movement.quantity}`;
  }
  if (movement.type === "STOCK_OUT") {
    return `-${movement.quantity}`;
  }
  return movement.quantity > 0 ? `+${movement.quantity}` : String(movement.quantity);
}

function quantityClass(type: StockTransactionType): string {
  if (type === "STOCK_IN") {
    return "text-emerald-700 dark:text-emerald-400";
  }
  if (type === "STOCK_OUT") {
    return "text-destructive";
  }
  return "text-amber-700 dark:text-amber-400";
}

export default async function StockPage(props: PageProps<"/stock">) {
  const token = await requireSessionToken();
  const params = await props.searchParams;

  const filters: StockFilters = {
    productId: parseIdFilter(firstValue(params.productId)),
    type: parseTypeFilter(firstValue(params.type)),
  };
  const page = parsePage(firstValue(params.page));

  let result: PageResponse<StockMovement>;
  let products: StockProductOption[];
  try {
    [result, products] = await Promise.all([
      listStockMovements({ ...filters, page: page - 1, size: PAGE_SIZE }, token),
      listStockProductOptions(token),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const { productId, type } = filters;
  const hasFilters = productId !== undefined || type !== undefined;
  const totalPages = result.totalPages;
  const currentPage = result.page + 1;
  const outOfRange = result.content.length === 0 && currentPage > 1 && totalPages > 0;
  const hasRows = result.content.length > 0;
  const startIndex = hasRows ? result.page * result.size + 1 : 0;
  const endIndex = result.page * result.size + result.content.length;
  const filterKey = `${productId ?? ""}|${type ?? ""}`;
  const productById = new Map(products.map((product) => [product.id, product]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock movements"
        description="Record stock in, stock out, and signed adjustments. Each movement updates the product quantity and appends to the ledger in one locked transaction."
        actions={
          <Badge variant="outline">
            {result.totalElements} {result.totalElements === 1 ? "movement" : "movements"}
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <section aria-labelledby="stock-ledger-heading" className="min-w-0">
          <Card>
            <CardHeader>
              <CardTitle id="stock-ledger-heading">Movement ledger</CardTitle>
              <CardDescription>
                Newest movements first. Filter by product or movement type to trace how a stock
                level changed over time.
              </CardDescription>

              <form
                key={filterKey}
                action="/stock"
                method="get"
                role="search"
                aria-label="Filter stock movements"
                className="mt-2 flex flex-wrap items-center gap-2"
              >
                <Select
                  name="productId"
                  aria-label="Filter by product"
                  defaultValue={productId !== undefined ? String(productId) : ""}
                  className="h-9 min-w-44 flex-1 basis-44"
                >
                  <option value="">All products</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.sku})
                    </option>
                  ))}
                </Select>
                <Select
                  name="type"
                  aria-label="Filter by movement type"
                  defaultValue={type ?? ""}
                  className="h-9 w-40"
                >
                  <option value="">All types</option>
                  <option value="STOCK_IN">Stock in</option>
                  <option value="STOCK_OUT">Stock out</option>
                  <option value="ADJUSTMENT">Adjustment</option>
                </Select>
                <Button type="submit" variant="outline" className="h-9">
                  Apply
                </Button>
                {hasFilters && (
                  <Link
                    href="/stock"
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
                  <table className="w-full min-w-[64rem] border-collapse text-left text-sm">
                    <caption className="sr-only">
                      Stock movements newest first
                      {productId !== undefined ? ", filtered by product" : ""}
                      {type !== undefined ? `, filtered by ${TYPE_META[type].label}` : ""}
                    </caption>
                    <thead>
                      <tr className="border-y bg-muted/40 text-xs tracking-wide text-muted-foreground uppercase">
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          When
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Product
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Type
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">
                          Change
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Stock level
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Note
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Recorded by
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.content.map((movement) => {
                        const meta = TYPE_META[movement.type];
                        const TypeIcon = TYPE_ICONS[movement.type];
                        const product = productById.get(movement.productId);
                        const lowAfter = product
                          ? movement.newQuantity <= product.minimumStockLevel
                          : false;
                        return (
                          <tr key={movement.id} className="border-b align-top last:border-b-0">
                            <td className="px-4 py-3 text-xs whitespace-nowrap text-muted-foreground">
                              {formatTimestamp(movement.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <span className="block font-medium">{movement.productName}</span>
                              <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                                {movement.productSku}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className={meta.className}>
                                <TypeIcon aria-hidden="true" />
                                {meta.label}
                              </Badge>
                            </td>
                            <td
                              className={cn(
                                "px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums",
                                quantityClass(movement.type),
                              )}
                            >
                              {signedQuantity(movement)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                              <span className="text-muted-foreground">
                                {movement.previousQuantity}
                              </span>
                              <span aria-hidden="true" className="px-1 text-muted-foreground">
                                →
                              </span>
                              <span className="sr-only"> to </span>
                              <span className="font-medium">{movement.newQuantity}</span>
                              {lowAfter && (
                                <Badge variant="destructive" className="ml-2">
                                  Low stock
                                </Badge>
                              )}
                            </td>
                            <td className="max-w-56 px-4 py-3 text-muted-foreground">
                              {movement.note ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-xs whitespace-nowrap text-muted-foreground">
                              {movement.performedBy ?? "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                    {hasFilters ? (
                      <SearchX className="size-5" aria-hidden="true" />
                    ) : (
                      <ArrowLeftRight className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="space-y-1">
                    <p className="font-medium">
                      {outOfRange
                        ? "This page is empty"
                        : hasFilters
                          ? "No stock movements match the current filters"
                          : "No stock movements yet"}
                    </p>
                    <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                      {outOfRange
                        ? "There are fewer pages than requested. Jump to the last page to keep browsing."
                        : hasFilters
                          ? "Try a different product or movement type, or clear the filters to see the full ledger."
                          : products.length === 0
                            ? "Create a product first with the link in the form, then record stock in, stock out, or adjustments."
                            : "Record your first stock movement with the form to start the ledger."}
                    </p>
                  </div>
                  {outOfRange ? (
                    <Link
                      href={stockHref(filters, totalPages)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Go to page {totalPages}
                    </Link>
                  ) : hasFilters ? (
                    <Link
                      href="/stock"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Clear filters
                    </Link>
                  ) : products.length === 0 ? (
                    <Link
                      href="/products"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <PackagePlus aria-hidden="true" />
                      Go to products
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
                <nav aria-label="Stock movements pagination" className="flex items-center gap-2">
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
                      href={stockHref(filters, currentPage - 1)}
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
                      href={stockHref(filters, currentPage + 1)}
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

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ArrowLeftRight className="size-4 text-emerald-600" aria-hidden="true" />
                How stock stays consistent
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>
                Stock in adds units, stock out removes them and is rejected when it would oversell,
                and an adjustment applies a signed correction that cannot drop stock below zero.
              </p>
              <p>
                Each movement runs in one database transaction that locks the product row, writes
                the ledger entry, and updates the on-hand quantity together. If either write fails,
                neither is kept.
              </p>
            </CardContent>
          </Card>
        </section>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <StockMovementForm products={products} />
        </aside>
      </div>
    </div>
  );
}
