"use client";

import { useActionState, useCallback } from "react";
import { CircleExclamationPoint, LoaderCircle, Save } from "lucide-react";

import { updateCategoryAction, type CategoryFormState } from "@/app/actions/categories";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Category } from "@/lib/api-types";

const initialState: CategoryFormState = { status: "idle" };

export function EditCategoryRow({
  category,
  onClose,
}: {
  category: Category;
  onClose: () => void;
}) {
  const submitUpdate = useCallback(
    async (previousState: CategoryFormState, formData: FormData) => {
      const result = await updateCategoryAction(previousState, formData);
      if (result.status === "success") {
        onClose();
      }
      return result;
    },
    [onClose],
  );

  const [state, formAction, pending] = useActionState(submitUpdate, initialState);
  const nameError = state.fieldErrors?.name;
  const descriptionError = state.fieldErrors?.description;
  const nameId = `category-name-${category.id}`;
  const descriptionId = `category-description-${category.id}`;
  const nameErrorId = `${nameId}-error`;
  const descriptionErrorId = `${descriptionId}-error`;

  return (
    <tr className="border-b bg-muted/30 align-top last:border-b-0">
      <td colSpan={4} className="px-4 py-4">
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={category.id} />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">Editing “{category.name}”</p>
          </div>

          {state.status === "error" && state.message && (
            <Alert variant="destructive">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={nameId}>Name</Label>
              <Input
                id={nameId}
                name="name"
                type="text"
                autoComplete="off"
                maxLength={80}
                required
                defaultValue={state.values?.name ?? category.name}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? nameErrorId : undefined}
              />
              {nameError && (
                <p id={nameErrorId} className="text-sm text-destructive">
                  {nameError}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={descriptionId}>Description</Label>
              <Textarea
                id={descriptionId}
                name="description"
                rows={2}
                maxLength={255}
                defaultValue={state.values?.description ?? category.description ?? ""}
                aria-invalid={descriptionError ? true : undefined}
                aria-describedby={descriptionError ? descriptionErrorId : undefined}
              />
              {descriptionError && (
                <p id={descriptionErrorId} className="text-sm text-destructive">
                  {descriptionError}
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
