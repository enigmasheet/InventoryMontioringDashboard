"use client";

import { Fragment, useActionState, useCallback, useState } from "react";
import { CircleExclamationPoint, LoaderCircle, Pencil, Trash2 } from "lucide-react";

import {
  deleteCategoryAction,
  type DeleteCategoryState,
} from "@/app/actions/categories";
import { EditCategoryRow } from "@/components/categories/edit-category-row";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Category } from "@/lib/api-types";
import { formatTimestamp } from "@/lib/format";

const initialDeleteState: DeleteCategoryState = { status: "idle" };

export function CategoryRow({ category }: { category: Category }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const closeEdit = useCallback(() => setEditing(false), []);
  const cancelDelete = useCallback(() => setConfirming(false), []);

  const submitDelete = useCallback(async (previousState: DeleteCategoryState, formData: FormData) => {
    const result = await deleteCategoryAction(previousState, formData);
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
    return <EditCategoryRow category={category} onClose={closeEdit} />;
  }

  return (
    <Fragment>
      <tr className="border-b align-top last:border-b-0">
        <td className="px-4 py-3">
          <span className="font-medium">{category.name}</span>
        </td>
        <td className="max-w-md px-4 py-3 text-muted-foreground">
          {category.description ?? (
            <span className="italic text-muted-foreground/70">No description</span>
          )}
        </td>
        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
          <time dateTime={category.updatedAt}>{formatTimestamp(category.updatedAt)}</time>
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
                Delete <span className="font-medium">“{category.name}”</span>? This cannot be
                undone.
              </p>
              <div className="flex flex-wrap gap-2">
                <form action={deleteAction}>
                  <input type="hidden" name="id" value={category.id} />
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
