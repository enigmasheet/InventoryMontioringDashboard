package com.imd.inventory.notification;

/** Admin-only view of stock monitor configuration and its latest run. */
public record MonitorStatusResponse(
		boolean enabled,
		long intervalMs,
		long initialDelayMs,
		long totalRuns,
		MonitorRunStatus lastRun) {
}
