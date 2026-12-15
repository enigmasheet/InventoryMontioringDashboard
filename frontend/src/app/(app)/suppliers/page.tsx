import type { Metadata } from "next";
import { Truck } from "lucide-react";

import { PhasePlaceholder } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = {
  title: "Suppliers",
};

export default function SuppliersPage() {
  return (
    <PhasePlaceholder
      title="Suppliers"
      description="Keep the vendors behind your products and their contact details in one place."
      phase={6}
      icon={Truck}
      planned={[
        "Maintain supplier name, contact person, email, phone, and address.",
        "Activate or deactivate suppliers without deleting their history.",
        "Search and paginate the supplier directory.",
        "Validation for unique names and well-formed contact details.",
      ]}
    />
  );
}
