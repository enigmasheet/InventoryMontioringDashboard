package com.imd.inventory.notification;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import com.imd.inventory.product.ProductRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

/**
 * Reconciles alerts for every product that is at or below its minimum stock
 * level and for every product that still carries an active alert. Products
 * are handled one at a time in their own transaction; the partial unique index
 * on unread low-stock notifications is the final guard against duplicates.
 */
@Service
public class StockMonitorService {

	private static final Logger log = LoggerFactory.getLogger(StockMonitorService.class);

	private static final List<NotificationStatus> ACTIVE_STATUSES = List.of(NotificationStatus.UNREAD,
			NotificationStatus.READ);

	private final ProductRepository productRepository;

	private final NotificationRepository notificationRepository;

	private final AlertNotificationWriter notificationWriter;

	private final MonitorRunTracker runTracker;

	public StockMonitorService(ProductRepository productRepository, NotificationRepository notificationRepository,
			AlertNotificationWriter notificationWriter, MonitorRunTracker runTracker) {
		this.productRepository = productRepository;
		this.notificationRepository = notificationRepository;
		this.notificationWriter = notificationWriter;
		this.runTracker = runTracker;
	}

	public MonitorRunResult run() {
		Instant startedAt = Instant.now();
		try {
			Set<Long> productIds = new LinkedHashSet<>(productRepository.findLowStockProductIds());
			productIds.addAll(notificationRepository.findProductIdsByTypeAndStatusIn(NotificationType.LOW_STOCK,
					ACTIVE_STATUSES));
			int created = 0;
			int resolved = 0;
			int skipped = 0;
			for (Long productId : productIds) {
				try {
					switch (notificationWriter.sync(productId)) {
						case CREATED -> created++;
						case RESOLVED -> resolved++;
						case SKIPPED -> skipped++;
					}
				}
				catch (DataIntegrityViolationException duplicate) {
					// Another instance inserted the same unread alert concurrently.
					skipped++;
					log.debug("Skipped duplicate stock alert for product {}", productId);
				}
			}
			MonitorRunResult result = new MonitorRunResult(productIds.size(), created, resolved, skipped);
			runTracker.recordSuccess(startedAt, Instant.now(), result);
			return result;
		}
		catch (RuntimeException ex) {
			runTracker.recordFailure(startedAt, Instant.now(), ex);
			throw ex;
		}
	}
}
