"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { StockMovementInput, StockTransactionType } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { recordStockMovement } from "@/lib/stock";
import { destroySession } from "@/lib/session";

const NOTE_MAX_LENGTH = 255;
const MAX_INT = 2_147_483_647;

const MOVEMENT_TYPES: readonly StockTransactionType[] = ["STOCK_IN", "STOCK_OUT", "ADJUSTMENT"];

const STOCK_FIELDS = ["productId", "type", "quantity", "note"] as const;

type StockField = (typeof STOCK_FIELDS)[number];

export type StockMovementFieldErrors = Partial<Record<StockField, string>>;

export interface StockMovementValues {
  productId: string;
  type: string;
  quantity: string;
  note: string;
}

export type StockMovementFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: StockMovementFieldErrors;
  values?: StockMovementValues;
  completedAt?: number;
};

function readValues(formData: FormData): StockMovementValues {
  return {
    productId: String(formData.get("productId") ?? "").trim(),
    type: String(formData.get("type") ?? "").trim(),
    quantity: String(formData.get("quantity") ?? "").trim(),
    note: String(formData.get("note") ?? "").trim(),
  };
}

function parsePositiveId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

function isMovementType(value: string): value is StockTransactionType {
  return (MOVEMENT_TYPES as readonly string[]).includes(value);
}

function validate(values: StockMovementValues): StockMovementFieldErrors {
  const fieldErrors: StockMovementFieldErrors = {};

  if (!values.productId) {
    fieldErrors.productId = "Product is required.";
  } else if (parsePositiveId(values.productId) === null) {
    fieldErrors.productId = "Select a valid product.";
  }

  if (!values.type) {
    fieldErrors.type = "Movement type is required.";
  } else if (!isMovementType(values.type)) {
    fieldErrors.type = "Select a valid movement type.";
  }

  if (!values.quantity) {
    fieldErrors.quantity = "Quantity is required.";
  } else if (!/^-?\d+$/.test(values.quantity)) {
    fieldErrors.quantity = "Quantity must be a whole number.";
  } else {
    const quantity = Number(values.quantity);
    if (!Number.isSafeInteger(quantity) || Math.abs(quantity) > MAX_INT) {
      fieldErrors.quantity = "Quantity is too large.";
    } else if (values.type === "ADJUSTMENT") {
      if (quantity === 0) {
        fieldErrors.quantity = "Adjustment quantity must not be zero.";
      }
    } else if (values.type === "STOCK_IN" || values.type === "STOCK_OUT") {
      if (quantity <= 0) {
        fieldErrors.quantity = "Quantity must be greater than zero.";
      }
    }
  }

  if (values.note.length > NOTE_MAX_LENGTH) {
    fieldErrors.note = `Note must be at most ${NOTE_MAX_LENGTH} characters.`;
  }

  return fieldErrors;
}

function backendFieldErrors(
  errors: Record<string, string> | undefined,
): StockMovementFieldErrors | undefined {
  if (!errors) {
    return undefined;
  }
  const fieldErrors: StockMovementFieldErrors = {};
  for (const field of STOCK_FIELDS) {
    if (errors[field]) {
      fieldErrors[field] = errors[field];
    }
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

function toFormError(error: unknown, values: StockMovementValues): StockMovementFormState {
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
    console.error("Stock movement request failed: the inventory API is unavailable");
    return {
      status: "error",
      message: "Unable to reach the inventory API. Check that the backend is running and try again.",
      values,
    };
  }
  console.error("Stock movement request failed", error instanceof Error ? error.message : error);
  return {
    status: "error",
    message: "Something went wrong while recording the stock movement. Try again.",
    values,
  };
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}

function successMessage(input: StockMovementInput, result: Awaited<ReturnType<typeof recordStockMovement>>): string {
  const closing = `Stock on hand is now ${result.newQuantity}.`;
  switch (input.type) {
    case "STOCK_IN":
      return `Stock in recorded: ${result.quantity} units added to “${result.productName}”. ${closing}`;
    case "STOCK_OUT":
      return `Stock out recorded: ${result.quantity} units removed from “${result.productName}”. ${closing}`;
    case "ADJUSTMENT": {
      const delta = result.quantity > 0 ? `+${result.quantity}` : String(result.quantity);
      return `Adjustment of ${delta} units recorded for “${result.productName}”. ${closing}`;
    }
  }
}

export async function recordStockMovementAction(
  _previousState: StockMovementFormState,
  formData: FormData,
): Promise<StockMovementFormState> {
  const token = await requireSessionToken();
  const values = readValues(formData);
  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }

  const productId = parsePositiveId(values.productId);
  if (productId === null || !isMovementType(values.type)) {
    // Defensive: validate() already rejects these, so this only fires if validation drifts.
    return { status: "error", message: "Check the highlighted fields.", values };
  }
  const input: StockMovementInput = {
    productId,
    type: values.type,
    quantity: Number(values.quantity),
    note: values.note || null,
  };

  try {
    const movement = await recordStockMovement(input, token);
    revalidatePath("/stock");
    revalidatePath("/products");
    return {
      status: "success",
      message: successMessage(input, movement),
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    return toFormError(error, values);
  }
}
