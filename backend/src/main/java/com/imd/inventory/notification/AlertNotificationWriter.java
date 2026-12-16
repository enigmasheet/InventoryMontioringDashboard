package com.imd.inventory.notification;

import java.util.Optional;

import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Persists stock alerts one product at a time in a dedicated transaction.
 * Re-evaluating the fresh product inside this transaction avoids alerting on a
 * stale snapshot while the monitor runs concurrently with stock movements.
 */
@Service
public class AlertNotificationWriter {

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
	 * Creates an unread alert when a rule matches, none is already unread, and the
	 * product's stock has changed since the most recent alert. A read alert is not
	 * recreated until the product is updated, so acknowledging an alert sticks
	 * while the stock level stays unchanged.
	 * @return true when a new notification was inserted
	 */
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public boolean evaluateAndCreate(Long productId) {
		Product product = productRepository.findById(productId).orElse(null);
		if (product == null) {
			return false;
		}
		Optional<AlertCandidate> evaluated = alertEvaluator.evaluate(product);
		if (evaluated.isEmpty()) {
			return false;
		}
		AlertCandidate candidate = evaluated.get();
		Optional<Notification> latest = notificationRepository
				.findFirstByProductIdAndTypeOrderByCreatedAtDescIdDesc(productId, candidate.type());
		if (latest.isPresent()) {
			Notification last = latest.get();
			if (last.getStatus() == NotificationStatus.UNREAD) {
				return false;
			}
			if (product.getUpdatedAt() != null && !last.getCreatedAt().isBefore(product.getUpdatedAt())) {
				return false;
			}
		}
		Notification notification = new Notification(product, candidate.type(), candidate.message(),
				candidate.quantity(), candidate.threshold());
		notificationRepository.saveAndFlush(notification);
		return true;
	}
}
