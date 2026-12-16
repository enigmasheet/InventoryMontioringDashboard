package com.imd.inventory.report;

import java.time.Instant;

/**
 * Metadata for a persisted report job. CSV content is never inlined here; it is
 * streamed by {@code GET /api/reports/{id}/download} once the job completes.
 */
public record ReportJobResponse(
		Long id,
		ReportType type,
		ReportStatus status,
		String fileName,
		Integer rowCount,
		String errorMessage,
		String requestedBy,
		Instant createdAt,
		Instant startedAt,
		Instant completedAt) {
}
