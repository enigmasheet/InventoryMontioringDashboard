package com.imd.inventory.forecast;

import java.time.LocalDate;

public record ImportedProductSummary(String sku, String name, String category, String supplier, boolean created,
		int historyMonths, long totalDemand, LocalDate periodStart, LocalDate periodEnd) {
}
