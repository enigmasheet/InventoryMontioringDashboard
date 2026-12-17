package com.imd.inventory.notification;

import java.time.Instant;

/** Most recent monitor pass; {@code errorMessage} is only set for failures. */
public record MonitorRunStatus(
		long runNumber,
		Instant startedAt,
		Instant finishedAt,
		long durationMs,
		int evaluated,
		int created,
		int resolved,
		int skipped,
		MonitorRunOutcome outcome,
		String errorMessage) {
}
