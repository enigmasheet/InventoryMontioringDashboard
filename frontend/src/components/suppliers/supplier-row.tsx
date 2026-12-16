"use client";

import { Fragment, useActionState, useCallback, useState } from "react";
import { CircleExclamationPoint, LoaderCircle, Pencil, Trash2 } from "lucide-react";

import {
  deleteSupplierAction,
  type DeleteSupplierState,
} from "@/app/actions/suppliers";
import { EditSupplierRow } from "@/components/suppliers/edit-supplier-row";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Supplier } from "@/lib/api-types";

const initialDeleteState: DeleteSupplierState = { status: "idle" };

export function SupplierRow({ supplier }: { supplier: Supplier }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const closeEdit = useCallback(() => setEditing(false), []);
  const cancelDelete = useCallback(() => setConfirming(false), []);

  const submitDelete = useCallback(async (previousState: DeleteSupplierState, formData: FormData) => {
    const result = await deleteSupplierAction(previousState, formData);
    if (result.status === "error") {
      setConfirming(false);
    }
    return result;
  }, []);

  const [deleteState, deleteAction, deleting] = useActionState(
    submitDelete,
    initialDeleteState,
  );

  if (editing) {
    return <EditSupplierRow supplier={supplier} onClose={closeEdit} />;
  }

  return (
    <Fragment>
      <tr className="border-b align-top last:border-b-0">
        <td className="px-4 py-3">
          <span className="block font-medium">{supplier.name}</span>
          {supplier.address && (
            <span className="mt-0.5 block max-w-xs text-xs text-muted-foreground">
              {supplier.address}
            </span>
          )}
        </td>
        <td className="px-4 py-3">
          {supplier.contactName ? (
            <span className="block">{supplier.contactName}</span>
          ) : (
            <span className="block text-muted-foreground">—</span>
          )}
          {supplier.phone && (
            <span className="mt-0.5 block text-xs whitespace-nowrap text-muted-foreground">
              {supplier.phone}
            </span>
          )}
        </td>
        <td className="px-4 py-3">
          {supplier.email ? (
            <a
              href={`mailto:${supplier.email}`}
              className="text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
            >
              {supplier.email}
            </a>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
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
          <td colSpan={4} className="px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">
                Delete <span className="font-medium">“{supplier.name}”</span>? This cannot be
                undone.
              </p>
              <div className="flex flex-wrap gap-2">
                <form action={deleteAction}>
                  <input type="hidden" name="id" value={supplier.id} />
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
          <td colSpan={4} className="px-4 py-3">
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
