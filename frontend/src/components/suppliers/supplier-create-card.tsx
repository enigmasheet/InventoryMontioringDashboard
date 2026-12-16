"use client";

import { useActionState } from "react";
import { CircleCheck, CircleExclamationPoint, LoaderCircle, Plus } from "lucide-react";

import { createSupplierAction, type SupplierFormState } from "@/app/actions/suppliers";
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

const initialState: SupplierFormState = { status: "idle" };

export function SupplierCreateCard() {
  const [state, formAction, pending] = useActionState(createSupplierAction, initialState);
  const errors = state.fieldErrors;
  // Remount the uncontrolled form after a successful create so it starts empty.
  const formKey = state.status === "success" ? `created-${state.completedAt}` : "create";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
            <Plus className="size-4" aria-hidden="true" />
          </span>
          New supplier
        </CardTitle>
        <CardDescription>
          Add a supplier and optional contact details. Supplier names must be unique.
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
            <Label htmlFor="new-supplier-name">Name</Label>
            <Input
              id="new-supplier-name"
              name="name"
              type="text"
              placeholder="e.g. Everest Beverages Pvt. Ltd."
              autoComplete="organization"
              maxLength={120}
              required
              defaultValue={state.values?.name ?? ""}
              aria-invalid={errors?.name ? true : undefined}
              aria-describedby={errors?.name ? "new-supplier-name-error" : undefined}
            />
            {errors?.name ? (
              <p id="new-supplier-name-error" className="text-sm text-destructive">
                {errors.name}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Up to 120 characters.</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-supplier-contact">Contact name</Label>
            <Input
              id="new-supplier-contact"
              name="contactName"
              type="text"
              placeholder="Primary contact person"
              autoComplete="off"
              maxLength={100}
              defaultValue={state.values?.contactName ?? ""}
              aria-invalid={errors?.contactName ? true : undefined}
              aria-describedby={errors?.contactName ? "new-supplier-contact-error" : undefined}
            />
            {errors?.contactName && (
              <p id="new-supplier-contact-error" className="text-sm text-destructive">
                {errors.contactName}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="space-y-2">
              <Label htmlFor="new-supplier-email">Email</Label>
              <Input
                id="new-supplier-email"
                name="email"
                type="email"
                placeholder="orders@example.com"
                autoComplete="off"
                maxLength={120}
                defaultValue={state.values?.email ?? ""}
                aria-invalid={errors?.email ? true : undefined}
                aria-describedby={errors?.email ? "new-supplier-email-error" : undefined}
              />
              {errors?.email && (
                <p id="new-supplier-email-error" className="text-sm text-destructive">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-supplier-phone">Phone</Label>
              <Input
                id="new-supplier-phone"
                name="phone"
                type="tel"
                placeholder="+977-1-0000000"
                autoComplete="off"
                maxLength={30}
                defaultValue={state.values?.phone ?? ""}
                aria-invalid={errors?.phone ? true : undefined}
                aria-describedby={errors?.phone ? "new-supplier-phone-error" : undefined}
              />
              {errors?.phone && (
                <p id="new-supplier-phone-error" className="text-sm text-destructive">
                  {errors.phone}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-supplier-address">Address</Label>
            <Textarea
              id="new-supplier-address"
              name="address"
              rows={2}
              placeholder="Street, city"
              maxLength={255}
              defaultValue={state.values?.address ?? ""}
              aria-invalid={errors?.address ? true : undefined}
              aria-describedby={errors?.address ? "new-supplier-address-error" : undefined}
            />
            {errors?.address ? (
              <p id="new-supplier-address-error" className="text-sm text-destructive">
                {errors.address}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Optional fields · address up to 255 characters.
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
                Create supplier
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
