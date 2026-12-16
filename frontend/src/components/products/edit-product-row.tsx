"use client";

import { useActionState, useCallback } from "react";
import { CircleExclamationPoint, LoaderCircle, Save } from "lucide-react";

import { updateProductAction, type ProductFormState } from "@/app/actions/products";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { NamedOption, Product } from "@/lib/api-types";

const initialState: ProductFormState = { status: "idle" };

export function EditProductRow({
  product,
  categories,
  suppliers,
  onClose,
}: {
  product: Product;
  categories: NamedOption[];
  suppliers: NamedOption[];
  onClose: () => void;
}) {
  const submitUpdate = useCallback(
    async (previousState: ProductFormState, formData: FormData) => {
      const result = await updateProductAction(previousState, formData);
      if (result.status === "success") {
        onClose();
      }
      return result;
    },
    [onClose],
  );

  const [state, formAction, pending] = useActionState(submitUpdate, initialState);
  const errors = state.fieldErrors;
  const prefix = `product-${product.id}`;

  return (
    <tr className="border-b bg-muted/30 align-top last:border-b-0">
      <td colSpan={6} className="px-4 py-4">
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={product.id} />
          <input type="hidden" name="version" value={product.version} />

          <div className="space-y-1">
            <p className="text-sm font-medium">Editing “{product.name}”</p>
            <p className="text-xs text-muted-foreground">
              Stock on hand ({product.quantityOnHand}) is changed only through stock movements.
            </p>
          </div>

          {state.status === "error" && state.message && (
            <Alert variant="destructive">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-sku`}>SKU</Label>
              <Input
                id={`${prefix}-sku`}
                name="sku"
                type="text"
                maxLength={40}
                required
                defaultValue={state.values?.sku ?? product.sku}
                aria-invalid={errors?.sku ? true : undefined}
                aria-describedby={errors?.sku ? `${prefix}-sku-error` : undefined}
              />
              {errors?.sku && (
                <p id={`${prefix}-sku-error`} className="text-sm text-destructive">
                  {errors.sku}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${prefix}-name`}>Name</Label>
              <Input
                id={`${prefix}-name`}
                name="name"
                type="text"
                maxLength={120}
                required
                defaultValue={state.values?.name ?? product.name}
                aria-invalid={errors?.name ? true : undefined}
                aria-describedby={errors?.name ? `${prefix}-name-error` : undefined}
              />
              {errors?.name && (
                <p id={`${prefix}-name-error`} className="text-sm text-destructive">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${prefix}-category`}>Category</Label>
              <Select
                id={`${prefix}-category`}
                name="categoryId"
                required
                defaultValue={state.values?.categoryId ?? String(product.categoryId)}
                aria-invalid={errors?.categoryId ? true : undefined}
                aria-describedby={errors?.categoryId ? `${prefix}-category-error` : undefined}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
              {errors?.categoryId && (
                <p id={`${prefix}-category-error`} className="text-sm text-destructive">
                  {errors.categoryId}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${prefix}-supplier`}>Supplier (optional)</Label>
              <Select
                id={`${prefix}-supplier`}
                name="supplierId"
                defaultValue={state.values?.supplierId ?? (product.supplierId ? String(product.supplierId) : "")}
                aria-invalid={errors?.supplierId ? true : undefined}
                aria-describedby={errors?.supplierId ? `${prefix}-supplier-error` : undefined}
              >
                <option value="">No supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </Select>
              {errors?.supplierId && (
                <p id={`${prefix}-supplier-error`} className="text-sm text-destructive">
                  {errors.supplierId}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${prefix}-price`}>Unit price</Label>
              <Input
                id={`${prefix}-price`}
                name="unitPrice"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                className="tabular-nums"
                defaultValue={state.values?.unitPrice ?? product.unitPrice.toFixed(2)}
                aria-invalid={errors?.unitPrice ? true : undefined}
                aria-describedby={errors?.unitPrice ? `${prefix}-price-error` : undefined}
              />
              {errors?.unitPrice && (
                <p id={`${prefix}-price-error`} className="text-sm text-destructive">
                  {errors.unitPrice}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${prefix}-min-stock`}>Minimum stock level</Label>
              <Input
                id={`${prefix}-min-stock`}
                name="minimumStockLevel"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="tabular-nums"
                defaultValue={
                  state.values?.minimumStockLevel ?? String(product.minimumStockLevel)
                }
                aria-invalid={errors?.minimumStockLevel ? true : undefined}
                aria-describedby={
                  errors?.minimumStockLevel ? `${prefix}-min-stock-error` : undefined
                }
              />
              {errors?.minimumStockLevel && (
                <p id={`${prefix}-min-stock-error`} className="text-sm text-destructive">
                  {errors.minimumStockLevel}
                </p>
              )}
            </div>

            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label htmlFor={`${prefix}-description`}>Description (optional)</Label>
              <Textarea
                id={`${prefix}-description`}
                name="description"
                rows={2}
                maxLength={500}
                defaultValue={state.values?.description ?? product.description ?? ""}
                aria-invalid={errors?.description ? true : undefined}
                aria-describedby={
                  errors?.description ? `${prefix}-description-error` : undefined
                }
              />
              {errors?.description && (
                <p id={`${prefix}-description-error`} className="text-sm text-destructive">
                  {errors.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? (
                <>
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save aria-hidden="true" />
                  Save changes
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onClose}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </form>
      </td>
    </tr>
  );
}
