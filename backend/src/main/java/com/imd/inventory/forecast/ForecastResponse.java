package com.imd.inventory.forecast;

import java.util.List;

public record ForecastResponse(int forecastMonths, ForecastGranularity granularity,
		List<ProductForecastResponse> products) {
}
