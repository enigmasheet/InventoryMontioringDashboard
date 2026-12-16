"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { CategoryInput } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { createCategory, deleteCategory, updateCategory } from "@/lib/categories";
import { destroySession } from "@/lib/session";

const NAME_MAX_LENGTH = 80;
const DESCRIPTION_MAX_LENGTH = 255;

type CategoryField = "name" | "description";

export type CategoryFieldErrors = Partial<Record<CategoryField, string>>;

interface CategoryValues {
  name: string;
  description: string;
}

export type CategoryFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: CategoryFieldErrors;
  values?: CategoryValues;
  completedAt?: number;
};

export type DeleteCategoryState = {
  status: "idle" | "error" | "success";
  message?: string;
};

function readValues(formData: FormData): CategoryValues {
  return {
    name: String(formData.get("name") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
  };
}

function validate(values: CategoryValues): CategoryFieldErrors {
  const fieldErrors: CategoryFieldErrors = {};
  if (!values.name) {
    fieldErrors.name = "Name is required.";
  } else if (values.name.length > NAME_MAX_LENGTH) {
    fieldErrors.name = `Name must be at most ${NAME_MAX_LENGTH} characters.`;
  }
  if (values.description.length > DESCRIPTION_MAX_LENGTH) {
    fieldErrors.description = `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters.`;
  }
  return fieldErrors;
}

function toInput(values: CategoryValues): CategoryInput {
  return {
    name: values.name,
    description: values.description || null,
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

function backendFieldErrors(errors: Record<string, string> | undefined): CategoryFieldErrors | undefined {
  if (!errors) {
    return undefined;
  }
  const fieldErrors: CategoryFieldErrors = {};
  if (errors.name) {
    fieldErrors.name = errors.name;
  }
  if (errors.description) {
    fieldErrors.description = errors.description;
  }
  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

function toFormError(error: unknown, values: CategoryValues): CategoryFormState {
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
    console.error("Category request failed: the inventory API is unavailable");
    return {
      status: "error",
      message: "Unable to reach the inventory API. Check that the backend is running and try again.",
      values,
    };
  }
  console.error("Category request failed", error instanceof Error ? error.message : error);
  return {
    status: "error",
    message: "Something went wrong while saving the category. Try again.",
    values,
  };
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}

export async function createCategoryAction(
  _previousState: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const token = await requireSessionToken();
  const values = readValues(formData);
  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }

  try {
    const category = await createCategory(toInput(values), token);
    revalidatePath("/categories");
    return {
      status: "success",
      message: `Category “${category.name}” was created.`,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    return toFormError(error, values);
  }
}

export async function updateCategoryAction(
  _previousState: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const token = await requireSessionToken();
  const values = readValues(formData);
  const id = readId(formData);
  if (id === null) {
    return {
      status: "error",
      message: "Invalid category reference. Refresh the page and try again.",
      values,
    };
  }

  const fieldErrors = validate(values);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, values };
  }

  try {
    const category = await updateCategory(id, toInput(values), token);
    revalidatePath("/categories");
    return {
      status: "success",
      message: `Category “${category.name}” was updated.`,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    return toFormError(error, values);
  }
}

export async function deleteCategoryAction(
  _previousState: DeleteCategoryState,
  formData: FormData,
): Promise<DeleteCategoryState> {
  const token = await requireSessionToken();
  const id = readId(formData);
  if (id === null) {
    return { status: "error", message: "Invalid category reference. Refresh the page and try again." };
  }

  try {
    await deleteCategory(id, token);
    revalidatePath("/categories");
    return { status: "success" };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) {
        await expireSession();
      }
      if (error.status === 404) {
        revalidatePath("/categories");
        return {
          status: "error",
          message: "This category no longer exists. The list has been refreshed.",
        };
      }
      if (error.status === 409) {
        return {
          status: "error",
          message:
            "This category is still referenced by other records, such as products, and cannot be deleted.",
        };
      }
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Category request failed: the inventory API is unavailable");
      return {
        status: "error",
        message: "Unable to reach the inventory API. Check that the backend is running and try again.",
      };
    }
    console.error("Category request failed", error instanceof Error ? error.message : error);
    return { status: "error", message: "Something went wrong while deleting the category. Try again." };
  }
}
