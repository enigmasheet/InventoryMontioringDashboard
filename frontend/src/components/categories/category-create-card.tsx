"use client";

import { useActionState } from "react";
import { CircleCheck, CircleExclamationPoint, LoaderCircle, Plus } from "lucide-react";

import { createCategoryAction, type CategoryFormState } from "@/app/actions/categories";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initialState: CategoryFormState = { status: "idle" };

export function CategoryCreateCard() {
  const [state, formAction, pending] = useActionState(createCategoryAction, initialState);
  const nameError = state.fieldErrors?.name;
  const descriptionError = state.fieldErrors?.description;
  // Remount the uncontrolled form after a successful create so it starts empty.
  const formKey = state.status === "success" ? `created-${state.completedAt}` : "create";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
            <Plus className="size-4" aria-hidden="true" />
          </span>
          New category
        </CardTitle>
        <CardDescription>
          Add a short, descriptive name. Names must be unique regardless of letter case.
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
            <Label htmlFor="new-category-name">Name</Label>
            <Input
              id="new-category-name"
              name="name"
              type="text"
              placeholder="e.g. Beverages"
              autoComplete="off"
              maxLength={80}
              required
              defaultValue={state.values?.name ?? ""}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "new-category-name-error" : undefined}
            />
            {nameError ? (
              <p id="new-category-name-error" className="text-sm text-destructive">
                {nameError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Up to 80 characters.</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-category-description">Description</Label>
            <Textarea
              id="new-category-description"
              name="description"
              rows={3}
              placeholder="What belongs in this category?"
              maxLength={255}
              defaultValue={state.values?.description ?? ""}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={
                descriptionError ? "new-category-description-error" : undefined
              }
            />
            {descriptionError ? (
              <p id="new-category-description-error" className="text-sm text-destructive">
                {descriptionError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Optional · up to 255 characters.</p>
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
                Create category
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
