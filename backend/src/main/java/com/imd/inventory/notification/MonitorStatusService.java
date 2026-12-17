package com.imd.inventory.notification;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/** Combines static monitor configuration with the in-memory latest run snapshot. */
@Service
public class MonitorStatusService {

	private final MonitorRunTracker tracker;

	private final boolean enabled;

	private final long intervalMs;

	private final long initialDelayMs;

	public MonitorStatusService(MonitorRunTracker tracker,
			@Value("${app.monitor.enabled:true}") boolean enabled,
			@Value("${app.monitor.interval-ms:60000}") long intervalMs,
			@Value("${app.monitor.initial-delay-ms:15000}") long initialDelayMs) {
		this.tracker = tracker;
		this.enabled = enabled;
		this.intervalMs = intervalMs;
		this.initialDelayMs = initialDelayMs;
	}

	public MonitorStatusResponse status() {
		return new MonitorStatusResponse(enabled, intervalMs, initialDelayMs, tracker.totalRuns(),
				tracker.lastRun());
	}
}
