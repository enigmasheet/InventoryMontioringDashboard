import type { Metadata } from "next";
import { Tags } from "lucide-react";

import { PhasePlaceholder } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = {
  title: "Categories",
};

export default function CategoriesPage() {
  return (
    <PhasePlaceholder
      title="Categories"
      description="Group products into a small, consistent taxonomy that stays easy to browse."
      phase={5}
      icon={Tags}
      planned={[
        "Create, rename, and delete categories with server-side validation.",
        "Reject duplicate names with a clear conflict response instead of a database error.",
        "Paginated and searchable category list for larger catalogues.",
        "Server Actions that revalidate affected routes after every change.",
      ]}
    />
  );
}
