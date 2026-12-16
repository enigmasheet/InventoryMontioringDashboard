package com.imd.inventory.forecast;

import java.time.LocalDate;

public record DemandForecastPointResponse(LocalDate period, long forecastQuantity) {
}
