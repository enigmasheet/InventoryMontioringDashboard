package com.imd.inventory.report;

import jakarta.validation.constraints.NotNull;

/** Request body for {@code POST /api/reports}. */
public record ReportRequest(@NotNull(message = "Report type is required") ReportType type) {
}
