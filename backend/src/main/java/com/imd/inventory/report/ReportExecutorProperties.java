package com.imd.inventory.report;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Bounds for the dedicated report executor. The worker count caps concurrent
 * generations and the queue capacity caps pending requests so a burst of report
 * requests cannot exhaust memory or threads.
 */
@ConfigurationProperties(prefix = "app.reports")
public record ReportExecutorProperties(int workers, int queueCapacity) {

	public ReportExecutorProperties {
		if (workers < 1) {
			throw new IllegalStateException("app.reports.workers must be at least 1");
		}
		if (queueCapacity < 1) {
			throw new IllegalStateException("app.reports.queue-capacity must be at least 1");
		}
	}
}
