package com.imd.inventory.notification;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Schedules the stock monitor on a fixed delay so a slow run never overlaps the
 * next one. Disabled in the test profile via {@code app.monitor.enabled=false}.
 */
@Component
@ConditionalOnProperty(prefix = "app.monitor", name = "enabled", havingValue = "true", matchIfMissing = true)
public class ScheduledStockMonitor {

	private final StockMonitorService stockMonitorService;

	public ScheduledStockMonitor(StockMonitorService stockMonitorService) {
		this.stockMonitorService = stockMonitorService;
	}

	@Scheduled(fixedDelayString = "${app.monitor.interval-ms:60000}",
			initialDelayString = "${app.monitor.initial-delay-ms:15000}")
	public void run() {
		stockMonitorService.run();
	}
}
