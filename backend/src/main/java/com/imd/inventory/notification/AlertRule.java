package com.imd.inventory.notification;

import java.util.Optional;

import com.imd.inventory.product.Product;

/**
 * Strategy interface for one inventory alert rule. Implementations are Spring
 * components; their bean order defines precedence when more than one matches.
 */
public interface AlertRule {

	Optional<AlertCandidate> evaluate(Product product);
}
