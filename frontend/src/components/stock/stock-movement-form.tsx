"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  CircleCheck,
  CircleExclamationPoint,
  LoaderCircle,
  PackagePlus,
  Plus,
} from "lucide-react";

import {
  recordStockMovementAction,
  type StockMovementFormState,
} from "@/app/actions/stock";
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
import type { StockProductOption } from "@/lib/stock";

const initialState: StockMovementFormState = { status: "idle" };

export function StockMovementForm({ products }: { products: StockProductOption[] }) {
  const [state, formAction, pending] = useActionState(
    recordStockMovementAction,
    initialState,
  );
  const errors = state.fieldErrors;
  // Remount the uncontrolled form after a successful movement so it starts empty.
  const formKey = state.status === "success" ? `recorded-${state.completedAt}` : "record";

  if (products.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-muted text-muted-foreground">
              <ArrowLeftRight className="size-4" aria-hidden="true" />
            </span>
            Record a movement
          </CardTitle>
          <CardDescription>
            Stock movements are recorded against a product, so create a product before adding
            stock.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Products start at zero on hand. Stock in, stock out, and adjustments keep the quantity
            and ledger in step.
          </p>
          <Link
            href="/products"
            className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}
          >
            <PackagePlus aria-hidden="true" />
            Go to products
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
          Record a movement
        </CardTitle>
        <CardDescription>
          Each movement locks the product row and writes a ledger entry with the quantity before
          and after.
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
            <Label htmlFor="movement-product">Product</Label>
            <Select
              // Remount after an action result so the restored value wins over React's form reset.
              key={`product-${state.status}-${state.completedAt ?? ""}-${state.values?.productId ?? ""}`}
              id="movement-product"
              name="productId"
              required
              defaultValue={state.values?.productId ?? ""}
              aria-invalid={errors?.productId ? true : undefined}
              aria-describedby={errors?.productId ? "movement-product-error" : "movement-product-hint"}
            >
              <option value="" disabled>
                Select a product
              </option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku}) · {product.quantityOnHand} on hand
                </option>
              ))}
            </Select>
            {errors?.productId ? (
              <p id="movement-product-error" className="text-sm text-destructive">
                {errors.productId}
              </p>
            ) : (
              <p id="movement-product-hint" className="text-xs text-muted-foreground">
                On-hand quantities shown here reflect the latest server state.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="movement-type">Movement type</Label>
            <Select
              key={`type-${state.status}-${state.completedAt ?? ""}-${state.values?.type ?? ""}`}
              id="movement-type"
              name="type"
              required
              defaultValue={state.values?.type ?? ""}
              aria-invalid={errors?.type ? true : undefined}
              aria-describedby={errors?.type ? "movement-type-error" : undefined}
            >
              <option value="" disabled>
                Select a movement type
              </option>
              <option value="STOCK_IN">Stock in — add received units</option>
              <option value="STOCK_OUT">Stock out — remove units</option>
              <option value="ADJUSTMENT">Adjustment — signed correction (+ or −)</option>
            </Select>
            {errors?.type && (
              <p id="movement-type-error" className="text-sm text-destructive">
                {errors.type}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="movement-quantity">Quantity</Label>
            <Input
              id="movement-quantity"
              name="quantity"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 10, or -2 for an adjustment"
              autoComplete="off"
              className="tabular-nums"
              defaultValue={state.values?.quantity ?? ""}
              aria-invalid={errors?.quantity ? true : undefined}
              aria-describedby={
                errors?.quantity ? "movement-quantity-error" : "movement-quantity-hint"
              }
            />
            {errors?.quantity ? (
              <p id="movement-quantity-error" className="text-sm text-destructive">
                {errors.quantity}
              </p>
            ) : (
              <p id="movement-quantity-hint" className="text-xs text-muted-foreground">
                Positive whole number for stock in and stock out. For adjustments, use a signed
                delta such as -2 for damage or 4 for a recount surplus.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="movement-note">Note (optional)</Label>
            <Textarea
              id="movement-note"
              name="note"
              rows={2}
              placeholder="e.g. Delivery note, customer order, stock count"
              maxLength={255}
              defaultValue={state.values?.note ?? ""}
              aria-invalid={errors?.note ? true : undefined}
              aria-describedby={errors?.note ? "movement-note-error" : undefined}
            />
            {errors?.note && (
              <p id="movement-note-error" className="text-sm text-destructive">
                {errors.note}
              </p>
            )}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden="true" />
                Recording…
              </>
            ) : (
              <>
                <ArrowLeftRight aria-hidden="true" />
                Record movement
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
