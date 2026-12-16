package com.imd.inventory.notification;

import java.util.List;
import java.util.Optional;

import com.imd.inventory.product.Product;

import org.springframework.stereotype.Component;

/**
 * Runs the configured alert strategies in precedence order and returns the
 * first matching candidate.
 */
@Component
public class AlertEvaluator {

	private final List<AlertRule> rules;

	public AlertEvaluator(List<AlertRule> rules) {
		this.rules = List.copyOf(rules);
	}

	public Optional<AlertCandidate> evaluate(Product product) {
		for (AlertRule rule : rules) {
			Optional<AlertCandidate> candidate = rule.evaluate(product);
			if (candidate.isPresent()) {
				return candidate;
			}
		}
		return Optional.empty();
	}
}
