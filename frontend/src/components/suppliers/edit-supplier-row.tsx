"use client";

import { useActionState, useCallback } from "react";
import { CircleExclamationPoint, LoaderCircle, Save } from "lucide-react";

import { updateSupplierAction, type SupplierFormState } from "@/app/actions/suppliers";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Supplier } from "@/lib/api-types";

const initialState: SupplierFormState = { status: "idle" };

export function EditSupplierRow({
  supplier,
  onClose,
}: {
  supplier: Supplier;
  onClose: () => void;
}) {
  const submitUpdate = useCallback(
    async (previousState: SupplierFormState, formData: FormData) => {
      const result = await updateSupplierAction(previousState, formData);
      if (result.status === "success") {
        onClose();
      }
      return result;
    },
    [onClose],
  );

  const [state, formAction, pending] = useActionState(submitUpdate, initialState);
  const errors = state.fieldErrors;
  const prefix = `supplier-${supplier.id}`;

  return (
    <tr className="border-b bg-muted/30 align-top last:border-b-0">
      <td colSpan={4} className="px-4 py-4">
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="id" value={supplier.id} />

          <p className="text-sm font-medium">Editing “{supplier.name}”</p>

          {state.status === "error" && state.message && (
            <Alert variant="destructive">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-name`}>Name</Label>
              <Input
                id={`${prefix}-name`}
                name="name"
                type="text"
                maxLength={120}
                required
                defaultValue={state.values?.name ?? supplier.name}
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
              <Label htmlFor={`${prefix}-contact`}>Contact name</Label>
              <Input
                id={`${prefix}-contact`}
                name="contactName"
                type="text"
                maxLength={100}
                defaultValue={state.values?.contactName ?? supplier.contactName ?? ""}
                aria-invalid={errors?.contactName ? true : undefined}
                aria-describedby={errors?.contactName ? `${prefix}-contact-error` : undefined}
              />
              {errors?.contactName && (
                <p id={`${prefix}-contact-error`} className="text-sm text-destructive">
                  {errors.contactName}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${prefix}-email`}>Email</Label>
              <Input
                id={`${prefix}-email`}
                name="email"
                type="email"
                maxLength={120}
                defaultValue={state.values?.email ?? supplier.email ?? ""}
                aria-invalid={errors?.email ? true : undefined}
                aria-describedby={errors?.email ? `${prefix}-email-error` : undefined}
              />
              {errors?.email && (
                <p id={`${prefix}-email-error`} className="text-sm text-destructive">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`${prefix}-phone`}>Phone</Label>
              <Input
                id={`${prefix}-phone`}
                name="phone"
                type="tel"
                maxLength={30}
                defaultValue={state.values?.phone ?? supplier.phone ?? ""}
                aria-invalid={errors?.phone ? true : undefined}
                aria-describedby={errors?.phone ? `${prefix}-phone-error` : undefined}
              />
              {errors?.phone && (
                <p id={`${prefix}-phone-error`} className="text-sm text-destructive">
                  {errors.phone}
                </p>
              )}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor={`${prefix}-address`}>Address</Label>
              <Textarea
                id={`${prefix}-address`}
                name="address"
                rows={2}
                maxLength={255}
                defaultValue={state.values?.address ?? supplier.address ?? ""}
                aria-invalid={errors?.address ? true : undefined}
                aria-describedby={errors?.address ? `${prefix}-address-error` : undefined}
              />
              {errors?.address && (
                <p id={`${prefix}-address-error`} className="text-sm text-destructive">
                  {errors.address}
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
