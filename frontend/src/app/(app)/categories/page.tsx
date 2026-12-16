import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SearchX,
  Tags,
} from "lucide-react";

import { CategoryCreateCard } from "@/components/categories/category-create-card";
import { CategoryRow } from "@/components/categories/category-row";
import { PageHeader } from "@/components/layout/page-header";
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
import { ApiError } from "@/lib/api";
import type { Category, PageResponse } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { listCategories } from "@/lib/categories";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Categories",
};

const PAGE_SIZE = 10;
const MAX_SEARCH_LENGTH = 80;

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

function categoriesHref(search: string, page: number): string {
  const query = new URLSearchParams();
  if (search) {
    query.set("search", search);
  }
  if (page > 1) {
    query.set("page", String(page));
  }
  const queryString = query.toString();
  return queryString ? `/categories?${queryString}` : "/categories";
}

export default async function CategoriesPage(props: PageProps<"/categories">) {
  const token = await requireSessionToken();
  const params = await props.searchParams;
  const search = firstValue(params.search).trim().slice(0, MAX_SEARCH_LENGTH);
  const page = parsePage(firstValue(params.page));

  let result: PageResponse<Category>;
  try {
    result = await listCategories({ search, page: page - 1, size: PAGE_SIZE }, token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const totalPages = result.totalPages;
  const currentPage = result.page + 1;
  const outOfRange = result.content.length === 0 && currentPage > 1 && totalPages > 0;
  const hasRows = result.content.length > 0;
  const startIndex = hasRows ? result.page * result.size + 1 : 0;
  const endIndex = result.page * result.size + result.content.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Group products into a small, consistent taxonomy. Names are unique regardless of letter case."
        actions={
          <Badge variant="outline">
            {result.totalElements} {result.totalElements === 1 ? "category" : "categories"}
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-labelledby="category-list-heading" className="min-w-0">
          <Card>
            <CardHeader>
              <CardTitle id="category-list-heading">All categories</CardTitle>
              <CardDescription>
                Sorted by name. Search matches any part of a category name.
              </CardDescription>

              <form
                action="/categories"
                method="get"
                role="search"
                className="mt-2 flex flex-wrap items-center gap-2"
              >
                <div className="relative min-w-0 flex-1 basis-56">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    name="search"
                    defaultValue={search}
                    placeholder="Search categories by name"
                    aria-label="Search categories by name"
                    maxLength={MAX_SEARCH_LENGTH}
                    className="h-9 pl-8"
                  />
                </div>
                <Button type="submit" variant="outline" className="h-9">
                  Search
                </Button>
                {search && (
                  <Link
                    href="/categories"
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
                  <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
                    <caption className="sr-only">
                      Categories sorted by name
                      {search ? `, filtered by “${search}”` : ""}
                    </caption>
                    <thead>
                      <tr className="border-y bg-muted/40 text-xs tracking-wide text-muted-foreground uppercase">
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Name
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Description
                        </th>
                        <th scope="col" className="px-4 py-2.5 font-medium">
                          Last updated
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.content.map((category) => (
                        <CategoryRow key={`${category.id}:${category.updatedAt}`} category={category} />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                    {search ? (
                      <SearchX className="size-5" aria-hidden="true" />
                    ) : (
                      <Tags className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="space-y-1">
                    <p className="font-medium">
                      {outOfRange
                        ? "This page is empty"
                        : search
                          ? `No categories match “${search}”`
                          : "No categories yet"}
                    </p>
                    <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                      {outOfRange
                        ? "There are fewer pages than requested. Jump to the last page to keep browsing."
                        : search
                          ? "Try a different search term, or clear the search to see every category."
                          : "Create your first category with the form to start organizing products."}
                    </p>
                  </div>
                  {outOfRange ? (
                    <Link
                      href={categoriesHref(search, totalPages)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Go to page {totalPages}
                    </Link>
                  ) : search ? (
                    <Link
                      href="/categories"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Clear search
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
                <nav aria-label="Categories pagination" className="flex items-center gap-2">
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
                      href={categoriesHref(search, currentPage - 1)}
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
                      href={categoriesHref(search, currentPage + 1)}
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
          <CategoryCreateCard />
        </aside>
      </div>
    </div>
  );
}
