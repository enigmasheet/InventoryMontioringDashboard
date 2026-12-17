package com.imd.inventory.forecast;

import java.time.LocalDate;
import java.util.List;

public record ImportSummaryResponse(int productsImported, int productsCreated, int categoriesCreated,
		int suppliersCreated, int monthlyObservations, LocalDate periodStart, LocalDate periodEnd,
		List<ImportedProductSummary> products, int stockSkusSeeded, int stockMovementsCreated,
		int lowStockProducts, int outOfStockProducts) {
}
