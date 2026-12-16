"use client";

import { Fragment, useActionState, useCallback, useState } from "react";
import { CircleExclamationPoint, LoaderCircle, Pencil, Trash2 } from "lucide-react";

import { deleteProductAction, type DeleteProductState } from "@/app/actions/products";
import { EditProductRow } from "@/components/products/edit-product-row";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { NamedOption, Product } from "@/lib/api-types";
import { formatPrice } from "@/lib/format";

const initialDeleteState: DeleteProductState = { status: "idle" };

export function ProductRow({
  product,
  categories,
  suppliers,
}: {
  product: Product;
  categories: NamedOption[];
  suppliers: NamedOption[];
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const closeEdit = useCallback(() => setEditing(false), []);
  const cancelDelete = useCallback(() => setConfirming(false), []);

  const submitDelete = useCallback(
    async (previousState: DeleteProductState, formData: FormData) => {
      const result = await deleteProductAction(previousState, formData);
      if (result.status === "error") {
        setConfirming(false);
      }
      return result;
    },
    [],
  );

  const [deleteState, deleteAction, deleting] = useActionState(
    submitDelete,
    initialDeleteState,
  );

  if (editing) {
    return (
      <EditProductRow
        product={product}
        categories={categories}
        suppliers={suppliers}
        onClose={closeEdit}
      />
    );
  }

  return (
    <Fragment>
      <tr className="border-b align-top last:border-b-0">
        <td className="px-4 py-3">
          <span className="block font-medium">{product.name}</span>
          <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
            {product.sku}
          </span>
          {product.description && (
            <span className="mt-0.5 block max-w-xs text-xs text-muted-foreground">
              {product.description}
            </span>
          )}
        </td>
        <td className="px-4 py-3">
          <Badge variant="secondary" className="font-normal">
            {product.categoryName}
          </Badge>
        </td>
        <td className="px-4 py-3">
          {product.supplierName ? (
            <span className="block">{product.supplierName}</span>
          ) : (
            <span className="block text-muted-foreground">—</span>
          )}
        </td>
        <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
          {formatPrice(product.unitPrice)}
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <div className="flex items-center gap-2">
            <span className="font-medium tabular-nums">{product.quantityOnHand}</span>
            {product.lowStock && <Badge variant="destructive">Low stock</Badge>}
          </div>
          <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
            Min {product.minimumStockLevel}
          </span>
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditing(true)}
              disabled={deleting}
            >
              <Pencil aria-hidden="true" />
              Edit
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirming(true)}
              disabled={deleting}
            >
              <Trash2 aria-hidden="true" />
              Delete
            </Button>
          </div>
        </td>
      </tr>

      {confirming && (
        <tr className="border-b bg-destructive/5 last:border-b-0">
          <td colSpan={6} className="px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">
                Delete <span className="font-medium">“{product.name}”</span> ({product.sku})?
                This cannot be undone.
              </p>
              <div className="flex flex-wrap gap-2">
                <form action={deleteAction}>
                  <input type="hidden" name="id" value={product.id} />
                  <Button type="submit" variant="destructive" size="sm" disabled={deleting}>
                    {deleting ? (
                      <>
                        <LoaderCircle className="animate-spin" aria-hidden="true" />
                        Deleting…
                      </>
                    ) : (
                      <>
                        <Trash2 aria-hidden="true" />
                        Confirm delete
                      </>
                    )}
                  </Button>
                </form>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={cancelDelete}
                  disabled={deleting}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </td>
        </tr>
      )}

      {!confirming && deleteState.status === "error" && deleteState.message && (
        <tr className="border-b last:border-b-0">
          <td colSpan={6} className="px-4 py-3">
            <Alert variant="destructive">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertDescription>{deleteState.message}</AlertDescription>
            </Alert>
          </td>
        </tr>
      )}
    </Fragment>
  );
}
