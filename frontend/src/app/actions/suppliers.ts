"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { SupplierInput } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { destroySession } from "@/lib/session";
import { createSupplier, deleteSupplier, updateSupplier } from "@/lib/suppliers";

type SupplierField = "name" | "contactName" | "email" | "phone" | "address";

export type SupplierFieldErrors = Partial<Record<SupplierField, string>>;

interface SupplierValues {
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
}

export type SupplierFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: SupplierFieldErrors;
  values?: SupplierValues;
  completedAt?: number;
};

export type DeleteSupplierState = {
  status: "idle" | "error" | "success";
  message?: string;
};

function readValues(formData: FormData): SupplierValues {
  return {
    name: String(formData.get("name") ?? "").trim(),
    contactName: String(formData.get("contactName") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    address: String(formData.get("address") ?? "").trim(),
  };
}

function validate(values: SupplierValues): SupplierFieldErrors {
  const fieldErrors: SupplierFieldErrors = {};
  if (!values.name) {
    fieldErrors.name = "Name is required.";
  } else if (values.name.length > 120) {
    fieldErrors.name = "Name must be at most 120 characters.";
  }
  if (values.contactName.length > 100) {
    fieldErrors.contactName = "Contact name must be at most 100 characters.";
  }
  if (values.email.length > 120) {
    fieldErrors.email = "Email must be at most 120 characters.";
  }
  if (values.phone.length > 30) {
    fieldErrors.phone = "Phone must be at most 30 characters.";
  }
  if (values.address.length > 255) {
    fieldErrors.address = "Address must be at most 255 characters.";
  }
  return fieldErrors;
}

function toInput(values: SupplierValues): SupplierInput {
  return {
    name: values.name,
    contactName: values.contactName || null,
    email: values.email || null,
    phone: values.phone || null,
    address: values.address || null,
  };
}

function readId(formData: FormData): number | null {
  const raw = formData.get("id");
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

function backendFieldErrors(
  errors: Record<string, string> | undefined,
): SupplierFieldErrors | undefined {
  if (!errors) {
    return undefined;
  }
  const fieldErrors: SupplierFieldErrors = {};
  for (const field of ["name", "contactName", "email", "phone", "address"] as const) {
    if (errors[field]) {
      fieldErrors[field] = errors[field];
    }
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

function toFormError(error: unknown, values: SupplierValues): SupplierFormState {
  if (error instanceof ApiError) {
    const fieldErrors = backendFieldErrors(error.problem?.errors);
    if (fieldErrors) {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors,
        values,
      };
    }
    if (error.status === 400 || error.status === 404 || error.status === 409) {
      return { status: "error", message: error.message, values };
    }
  }
  if (error instanceof ApiUnavailableError) {
    console.error("Supplier request failed: the inventory API is unavailable");
    return {
      status: "error",
      message: "Unable to reach the inventory API. Check that the backend is running and try again.",
      values,
    };
  }
  console.error("Supplier request failed", error instanceof Error ? error.message : error);
  return {
    status: "error",
    message: "Something went wrong while saving the supplier. Try again.",
    values,
  };
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}

export async function createSupplierAction(
  _previousState: SupplierFormState,
  formData: FormData,
): Promise<SupplierFormState> {
  const token = await requireSessionToken();
  const values = readValues(formData);
  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }

  try {
    const supplier = await createSupplier(toInput(values), token);
    revalidatePath("/suppliers");
    return {
      status: "success",
      message: `Supplier “${supplier.name}” was created.`,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    return toFormError(error, values);
  }
}

export async function updateSupplierAction(
  _previousState: SupplierFormState,
  formData: FormData,
): Promise<SupplierFormState> {
  const token = await requireSessionToken();
  const values = readValues(formData);
  const id = readId(formData);
  if (id === null) {
    return {
      status: "error",
      message: "Invalid supplier reference. Refresh the page and try again.",
      values,
    };
  }

  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }

  try {
    const supplier = await updateSupplier(id, toInput(values), token);
    revalidatePath("/suppliers");
    return {
      status: "success",
      message: `Supplier “${supplier.name}” was updated.`,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    return toFormError(error, values);
  }
}

export async function deleteSupplierAction(
  _previousState: DeleteSupplierState,
  formData: FormData,
): Promise<DeleteSupplierState> {
  const token = await requireSessionToken();
  const id = readId(formData);
  if (id === null) {
    return { status: "error", message: "Invalid supplier reference. Refresh the page and try again." };
  }

  try {
    await deleteSupplier(id, token);
    revalidatePath("/suppliers");
    return { status: "success" };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        await expireSession();
      }
      if (error.status === 404) {
        revalidatePath("/suppliers");
        return {
          status: "error",
          message: "This supplier no longer exists. The list has been refreshed.",
        };
      }
      if (error.status === 409) {
        return {
          status: "error",
          message:
            "This supplier is still referenced by other records, such as products, and cannot be deleted.",
        };
      }
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Supplier request failed: the inventory API is unavailable");
      return {
        status: "error",
        message: "Unable to reach the inventory API. Check that the backend is running and try again.",
      };
    }
    console.error("Supplier request failed", error instanceof Error ? error.message : error);
    return { status: "error", message: "Something went wrong while deleting the supplier. Try again." };
  }
}
