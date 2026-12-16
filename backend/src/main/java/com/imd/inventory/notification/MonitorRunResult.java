package com.imd.inventory.notification;

/** Runs one strategy-based pass over products that are at or below their minimum level. */
public record MonitorRunResult(
		int evaluated,
		int created,
		int skipped) {
}
