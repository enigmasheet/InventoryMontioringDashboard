package com.imd.inventory.forecast;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ProductForecastResponse(Long productId, String sku, String name, String category, String supplier,
		BigDecimal unitPrice, long averageMonthlyDemand, String model, int historyMonths, LocalDate historyStart,
		LocalDate historyEnd, long forecastTotal, List<DemandHistoryPointResponse> history,
		List<DemandForecastPointResponse> forecast) {
}
