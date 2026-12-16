"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { ProductInput, ProductUpdateInput } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { createProduct, deleteProduct, updateProduct } from "@/lib/products";
import { destroySession } from "@/lib/session";

const SKU_MAX_LENGTH = 40;
const NAME_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 500;
const MAX_INT = 2_147_483_647;

const PRODUCT_FIELDS = [
  "sku",
  "name",
  "description",
  "categoryId",
  "supplierId",
  "unitPrice",
  "minimumStockLevel",
] as const;

type ProductField = (typeof PRODUCT_FIELDS)[number];

export type ProductFieldErrors = Partial<Record<ProductField, string>>;

export interface ProductValues {
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  supplierId: string;
  unitPrice: string;
  minimumStockLevel: string;
}

export type ProductFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: ProductFieldErrors;
  values?: ProductValues;
  completedAt?: number;
};

export type DeleteProductState = {
  status: "idle" | "error" | "success";
  message?: string;
};

function readValues(formData: FormData): ProductValues {
  return {
    sku: String(formData.get("sku") ?? "").trim(),
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    categoryId: String(formData.get("categoryId") ?? "").trim(),
    supplierId: String(formData.get("supplierId") ?? "").trim(),
    unitPrice: String(formData.get("unitPrice") ?? "").trim(),
    minimumStockLevel: String(formData.get("minimumStockLevel") ?? "").trim(),
  };
}

function parsePositiveId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

function parseNonNegativeInteger(raw: string): number | null {
  if (!/^\d+$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) && value <= MAX_INT ? value : null;
}

function parseVersion(raw: string): number | null {
  return /^\d+$/.test(raw) ? parsePositiveIdOrZero(raw) : null;
}

function parsePositiveIdOrZero(raw: string): number | null {
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function validate(values: ProductValues): ProductFieldErrors {
  const fieldErrors: ProductFieldErrors = {};

  if (!values.sku) {
    fieldErrors.sku = "SKU is required.";
  } else if (values.sku.length > SKU_MAX_LENGTH) {
    fieldErrors.sku = `SKU must be at most ${SKU_MAX_LENGTH} characters.`;
  }

  if (!values.name) {
    fieldErrors.name = "Name is required.";
  } else if (values.name.length > NAME_MAX_LENGTH) {
    fieldErrors.name = `Name must be at most ${NAME_MAX_LENGTH} characters.`;
  }

  if (values.description.length > DESCRIPTION_MAX_LENGTH) {
    fieldErrors.description = `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters.`;
  }

  if (!values.categoryId) {
    fieldErrors.categoryId = "Category is required.";
  } else if (parsePositiveId(values.categoryId) === null) {
    fieldErrors.categoryId = "Select a valid category.";
  }

  if (values.supplierId && parsePositiveId(values.supplierId) === null) {
    fieldErrors.supplierId = "Select a valid supplier.";
  }

  if (!values.unitPrice) {
    fieldErrors.unitPrice = "Unit price is required.";
  } else if (values.unitPrice.startsWith("-")) {
    fieldErrors.unitPrice = "Unit price must be zero or greater.";
  } else if (!/^\d+(\.\d{1,2})?$/.test(values.unitPrice)) {
    fieldErrors.unitPrice = "Enter a price with at most 10 digits and 2 decimal places.";
  } else {
    const integerPart = values.unitPrice.split(".")[0].replace(/^0+(?=\d)/, "");
    const numeric = Number(values.unitPrice);
    if (integerPart.length > 10 || !Number.isFinite(numeric) || numeric > 9_999_999_999.99) {
      fieldErrors.unitPrice = "Unit price must be at most 9999999999.99.";
    }
  }

  if (!values.minimumStockLevel) {
    fieldErrors.minimumStockLevel = "Minimum stock level is required.";
  } else if (values.minimumStockLevel.startsWith("-")) {
    fieldErrors.minimumStockLevel = "Minimum stock level must be zero or greater.";
  } else if (parseNonNegativeInteger(values.minimumStockLevel) === null) {
    fieldErrors.minimumStockLevel = "Minimum stock level must be a whole number.";
  }

  return fieldErrors;
}

function toInput(values: ProductValues): ProductInput {
  return {
    sku: values.sku,
    name: values.name,
    description: values.description || null,
    categoryId: Number(values.categoryId),
    supplierId: values.supplierId ? Number(values.supplierId) : null,
    unitPrice: Number(values.unitPrice),
    minimumStockLevel: Number(values.minimumStockLevel),
  };
}

function readId(formData: FormData): number | null {
  return parsePositiveId(String(formData.get("id") ?? "").trim());
}

function readVersion(formData: FormData): number | null {
  return parseVersion(String(formData.get("version") ?? "").trim());
}

function backendFieldErrors(
  errors: Record<string, string> | undefined,
): ProductFieldErrors | undefined {
  if (!errors) {
    return undefined;
  }
  const fieldErrors: ProductFieldErrors = {};
  for (const field of PRODUCT_FIELDS) {
    if (errors[field]) {
      fieldErrors[field] = errors[field];
    }
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

function toFormError(error: unknown, values: ProductValues): ProductFormState {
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
    console.error("Product request failed: the inventory API is unavailable");
    return {
      status: "error",
      message: "Unable to reach the inventory API. Check that the backend is running and try again.",
      values,
    };
  }
  console.error("Product request failed", error instanceof Error ? error.message : error);
  return {
    status: "error",
    message: "Something went wrong while saving the product. Try again.",
    values,
  };
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}

export async function createProductAction(
  _previousState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const token = await requireSessionToken();
  const values = readValues(formData);
  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }

  try {
    const product = await createProduct(toInput(values), token);
    revalidatePath("/products");
    return {
      status: "success",
      message: `Product “${product.name}” was created.`,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    return toFormError(error, values);
  }
}

export async function updateProductAction(
  _previousState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const token = await requireSessionToken();
  const values = readValues(formData);
  const id = readId(formData);
  if (id === null) {
    return {
      status: "error",
      message: "Invalid product reference. Refresh the page and try again.",
      values,
    };
  }
  const version = readVersion(formData);
  if (version === null) {
    return {
      status: "error",
      message: "Invalid product version. Refresh the page and try again.",
      values,
    };
  }

  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }

  const input: ProductUpdateInput = { ...toInput(values), version };
  try {
    const product = await updateProduct(id, input, token);
    revalidatePath("/products");
    return {
      status: "success",
      message: `Product “${product.name}” was updated.`,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    return toFormError(error, values);
  }
}

export async function deleteProductAction(
  _previousState: DeleteProductState,
  formData: FormData,
): Promise<DeleteProductState> {
  const token = await requireSessionToken();
  const id = readId(formData);
  if (id === null) {
    return { status: "error", message: "Invalid product reference. Refresh the page and try again." };
  }

  try {
    await deleteProduct(id, token);
    revalidatePath("/products");
    return { status: "success" };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        await expireSession();
      }
      if (error.status === 404) {
        revalidatePath("/products");
        return {
          status: "error",
          message: "This product no longer exists. The list has been refreshed.",
        };
      }
      if (error.status === 409) {
        return {
          status: "error",
          message: "This product has stock movement history and cannot be deleted.",
        };
      }
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Product request failed: the inventory API is unavailable");
      return {
        status: "error",
        message: "Unable to reach the inventory API. Check that the backend is running and try again.",
      };
    }
    console.error("Product request failed", error instanceof Error ? error.message : error);
    return { status: "error", message: "Something went wrong while deleting the product. Try again." };
  }
}
