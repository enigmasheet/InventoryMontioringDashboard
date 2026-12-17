package com.imd.inventory.notification;

import java.util.List;
import java.util.Optional;

import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reconciles one product's low-stock alerts in a dedicated transaction. When a
 * rule matches it creates an unread alert unless the current stock level is
 * already represented; when no rule matches it resolves any active alert for a
 * product that has recovered above its minimum level.
 */
@Service
public class AlertNotificationWriter {

	private static final List<NotificationStatus> ACTIVE_STATUSES = List.of(NotificationStatus.UNREAD,
			NotificationStatus.READ);

	private final NotificationRepository notificationRepository;

	private final ProductRepository productRepository;

	private final AlertEvaluator alertEvaluator;

	public AlertNotificationWriter(NotificationRepository notificationRepository,
			ProductRepository productRepository, AlertEvaluator alertEvaluator) {
		this.notificationRepository = notificationRepository;
		this.productRepository = productRepository;
		this.alertEvaluator = alertEvaluator;
	}

	/**
	 * Creates an unread alert when a rule matches and resolves active alerts when
	 * the product has recovered. Re-evaluating the fresh product inside this
	 * transaction avoids acting on a stale snapshot while the monitor runs
	 * concurrently with stock movements.
	 * <p>
	 * An unread alert is never duplicated. A read or resolved alert is not
	 * recreated until the product is updated, so acknowledging an alert sticks
	 * while the stock level stays unchanged. After recovery the alert becomes
	 * {@code RESOLVED}, which frees the partial unique index for a future drop.
	 * @return what reconciliation did for this product
	 */
	@Transactional
	public AlertSyncOutcome sync(Long productId) {
		// Locking the product serializes reconciliation with concurrent stock
		// movements and monitor runs for the same product.
		Product product = productRepository.findByIdForUpdate(productId).orElse(null);
		if (product == null) {
			return AlertSyncOutcome.SKIPPED;
		}
		Optional<AlertCandidate> evaluated = alertEvaluator.evaluate(product);
		if (evaluated.isEmpty()) {
			int resolved = notificationRepository.resolveActiveForProduct(productId, NotificationType.LOW_STOCK,
					ACTIVE_STATUSES, NotificationStatus.RESOLVED, Notification.nowMicros());
			return resolved > 0 ? AlertSyncOutcome.RESOLVED : AlertSyncOutcome.SKIPPED;
		}
		AlertCandidate candidate = evaluated.get();
		Optional<Notification> latest = notificationRepository
				.findFirstByProductIdAndTypeOrderByCreatedAtDescIdDesc(productId, candidate.type());
		if (latest.isPresent()) {
			Notification last = latest.get();
			if (last.getStatus() == NotificationStatus.UNREAD) {
				return AlertSyncOutcome.SKIPPED;
			}
			if (product.getUpdatedAt() != null && !last.getCreatedAt().isBefore(product.getUpdatedAt())) {
				return AlertSyncOutcome.SKIPPED;
			}
		}
		Notification notification = new Notification(product, candidate.type(), candidate.message(),
				candidate.quantity(), candidate.threshold());
		notificationRepository.saveAndFlush(notification);
		return AlertSyncOutcome.CREATED;
	}
}
