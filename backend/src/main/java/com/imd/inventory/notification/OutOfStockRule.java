package com.imd.inventory.notification;

import java.util.Optional;

import com.imd.inventory.product.Product;

import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * Highest-precedence rule: any product with no units on hand is critical,
 * regardless of its configured minimum level.
 */
@Component
@Order(1)
public class OutOfStockRule implements AlertRule {

	@Override
	public Optional<AlertCandidate> evaluate(Product product) {
		if (product.getQuantityOnHand() > 0) {
			return Optional.empty();
		}
		String message = "%s is out of stock (0 on hand, minimum %d).".formatted(product.getName(),
				product.getMinimumStockLevel());
		return Optional.of(new AlertCandidate(NotificationType.LOW_STOCK, AlertSeverity.OUT_OF_STOCK, message, 0,
				product.getMinimumStockLevel()));
	}
}
