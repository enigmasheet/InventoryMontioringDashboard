"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  CircleCheck,
  CircleExclamationPoint,
  LoaderCircle,
  Plus,
  Tags,
} from "lucide-react";

import {
  createProductAction,
  type ProductFormState,
} from "@/app/actions/products";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { NamedOption } from "@/lib/api-types";

const initialState: ProductFormState = { status: "idle" };

export function ProductCreateCard({
  categories,
  suppliers,
}: {
  categories: NamedOption[];
  suppliers: NamedOption[];
}) {
  const [state, formAction, pending] = useActionState(createProductAction, initialState);
  const errors = state.fieldErrors;
  // Remount the uncontrolled form after a successful create so it starts empty.
  const formKey = state.status === "success" ? `created-${state.completedAt}` : "create";

  if (categories.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-muted text-muted-foreground">
              <Tags className="size-4" aria-hidden="true" />
            </span>
            New product
          </CardTitle>
          <CardDescription>
            Every product belongs to a category, so create a category before adding products.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Categories keep the catalogue organized and power the product filters.
          </p>
          <Link
            href="/categories"
            className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}
          >
            <Tags aria-hidden="true" />
            Go to categories
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
            <Plus className="size-4" aria-hidden="true" />
          </span>
          New product
        </CardTitle>
        <CardDescription>
          Add a product with a unique SKU. New products start with zero stock on hand.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {state.status === "success" && state.message && (
          <Alert className="mb-4 border-emerald-600/30 bg-emerald-600/5">
            <CircleCheck className="text-emerald-600" aria-hidden="true" />
            <AlertDescription className="text-foreground">{state.message}</AlertDescription>
          </Alert>
        )}

        <form key={formKey} action={formAction} className="space-y-4">
          {state.status === "error" && state.message && (
            <Alert variant="destructive">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="new-product-sku">SKU</Label>
            <Input
              id="new-product-sku"
              name="sku"
              type="text"
              placeholder="e.g. BEV-COLA-500"
              autoComplete="off"
              maxLength={40}
              required
              defaultValue={state.values?.sku ?? ""}
              aria-invalid={errors?.sku ? true : undefined}
              aria-describedby={errors?.sku ? "new-product-sku-error" : "new-product-sku-hint"}
            />
            {errors?.sku ? (
              <p id="new-product-sku-error" className="text-sm text-destructive">
                {errors.sku}
              </p>
            ) : (
              <p id="new-product-sku-hint" className="text-xs text-muted-foreground">
                Unique regardless of letter case · up to 40 characters.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-product-name">Name</Label>
            <Input
              id="new-product-name"
              name="name"
              type="text"
              placeholder="e.g. Cola 500 ml"
              autoComplete="off"
              maxLength={120}
              required
              defaultValue={state.values?.name ?? ""}
              aria-invalid={errors?.name ? true : undefined}
              aria-describedby={errors?.name ? "new-product-name-error" : undefined}
            />
            {errors?.name && (
              <p id="new-product-name-error" className="text-sm text-destructive">
                {errors.name}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-product-category">Category</Label>
            <Select
              // Remount after an action result so the restored value wins over React's form reset.
              key={`category-${state.status}-${state.completedAt ?? ""}-${state.values?.categoryId ?? ""}`}
              id="new-product-category"
              name="categoryId"
              required
              defaultValue={state.values?.categoryId ?? ""}
              aria-invalid={errors?.categoryId ? true : undefined}
              aria-describedby={errors?.categoryId ? "new-product-category-error" : undefined}
            >
              <option value="" disabled>
                Select a category
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
            {errors?.categoryId && (
              <p id="new-product-category-error" className="text-sm text-destructive">
                {errors.categoryId}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-product-supplier">Supplier (optional)</Label>
            <Select
              key={`supplier-${state.status}-${state.completedAt ?? ""}-${state.values?.supplierId ?? ""}`}
              id="new-product-supplier"
              name="supplierId"
              defaultValue={state.values?.supplierId ?? ""}
              aria-invalid={errors?.supplierId ? true : undefined}
              aria-describedby={errors?.supplierId ? "new-product-supplier-error" : undefined}
            >
              <option value="">No supplier</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </Select>
            {errors?.supplierId && (
              <p id="new-product-supplier-error" className="text-sm text-destructive">
                {errors.supplierId}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="space-y-2">
              <Label htmlFor="new-product-price">Unit price</Label>
              <Input
                id="new-product-price"
                name="unitPrice"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                autoComplete="off"
                className="tabular-nums"
                defaultValue={state.values?.unitPrice ?? ""}
                aria-invalid={errors?.unitPrice ? true : undefined}
                aria-describedby={
                  errors?.unitPrice ? "new-product-price-error" : "new-product-price-hint"
                }
              />
              {errors?.unitPrice ? (
                <p id="new-product-price-error" className="text-sm text-destructive">
                  {errors.unitPrice}
                </p>
              ) : (
                <p id="new-product-price-hint" className="text-xs text-muted-foreground">
                  Up to 10 digits and 2 decimal places.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-product-min-stock">Minimum stock level</Label>
              <Input
                id="new-product-min-stock"
                name="minimumStockLevel"
                type="text"
                inputMode="numeric"
                placeholder="e.g. 10"
                autoComplete="off"
                className="tabular-nums"
                defaultValue={state.values?.minimumStockLevel ?? ""}
                aria-invalid={errors?.minimumStockLevel ? true : undefined}
                aria-describedby={
                  errors?.minimumStockLevel
                    ? "new-product-min-stock-error"
                    : "new-product-min-stock-hint"
                }
              />
              {errors?.minimumStockLevel ? (
                <p id="new-product-min-stock-error" className="text-sm text-destructive">
                  {errors.minimumStockLevel}
                </p>
              ) : (
                <p id="new-product-min-stock-hint" className="text-xs text-muted-foreground">
                  Reorder alert threshold · zero or greater.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-product-description">Description (optional)</Label>
            <Textarea
              id="new-product-description"
              name="description"
              rows={2}
              placeholder="Pack size, variant, or storage notes"
              maxLength={500}
              defaultValue={state.values?.description ?? ""}
              aria-invalid={errors?.description ? true : undefined}
              aria-describedby={
                errors?.description ? "new-product-description-error" : undefined
              }
            />
            {errors?.description && (
              <p id="new-product-description-error" className="text-sm text-destructive">
                {errors.description}
              </p>
            )}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden="true" />
                Creating…
              </>
            ) : (
              <>
                <Plus aria-hidden="true" />
                Create product
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
