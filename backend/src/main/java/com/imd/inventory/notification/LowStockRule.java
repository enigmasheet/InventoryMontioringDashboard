package com.imd.inventory.notification;

import java.util.Optional;

import com.imd.inventory.product.Product;

import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Applies while units remain but the quantity is at or below the configured
 * minimum level. Zero stock is handled by {@link OutOfStockRule}.
 */
@Component
@Order(2)
public class LowStockRule implements AlertRule {

	@Override
	public Optional<AlertCandidate> evaluate(Product product) {
		int quantity = product.getQuantityOnHand();
		int threshold = product.getMinimumStockLevel();
		if (quantity <= 0 || quantity > threshold) {
			return Optional.empty();
		}
		String message = "%s is low on stock: %d on hand, minimum %d.".formatted(product.getName(), quantity,
				threshold);
		return Optional.of(new AlertCandidate(NotificationType.LOW_STOCK, AlertSeverity.LOW_STOCK, message, quantity,
				threshold));
	}
}
