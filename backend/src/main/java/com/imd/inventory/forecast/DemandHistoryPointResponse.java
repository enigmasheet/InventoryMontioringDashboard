package com.imd.inventory.forecast;

import java.time.LocalDate;

public record DemandHistoryPointResponse(LocalDate period, long demandQuantity) {
}
