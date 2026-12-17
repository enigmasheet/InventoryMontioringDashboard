package com.imd.inventory.notification;

/**
 * Summary of one monitor pass. {@code evaluated} is the number of distinct
 * products checked (low-stock products plus products that still hold an active
 * alert). {@code resolved} counts products whose active alerts were resolved
 * after stock recovered.
 */
public record MonitorRunResult(
		int evaluated,
		int created,
		int resolved,
		int skipped) {
}
