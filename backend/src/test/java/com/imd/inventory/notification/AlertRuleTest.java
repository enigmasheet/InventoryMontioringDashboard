package com.imd.inventory.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;

import com.imd.inventory.category.Category;
import com.imd.inventory.product.Product;

import org.junit.jupiter.api.Test;

/**
 * Pure unit tests for the Strategy-based alert rules and their precedence.
 * No Spring context or database is required.
 */
class AlertRuleTest {

	private final AlertEvaluator evaluator = new AlertEvaluator(
			List.of(new OutOfStockRule(), new LowStockRule()));

	@Test
	void outOfStockRuleWinsAndProducesCriticalCandidate() {
		AlertCandidate candidate = evaluator.evaluate(product(0, 5)).orElseThrow();

		assertThat(candidate.type()).isEqualTo(NotificationType.LOW_STOCK);
		assertThat(candidate.severity()).isEqualTo(AlertSeverity.OUT_OF_STOCK);
		assertThat(candidate.quantity()).isZero();
		assertThat(candidate.threshold()).isEqualTo(5);
		assertThat(candidate.message()).isEqualTo("Biscuits 200 g is out of stock (0 on hand, minimum 5).");
	}

	@Test
	void outOfStockRuleAppliesEvenWhenMinimumLevelIsZero() {
		AlertCandidate candidate = evaluator.evaluate(product(0, 0)).orElseThrow();

		assertThat(candidate.severity()).isEqualTo(AlertSeverity.OUT_OF_STOCK);
		assertThat(candidate.message()).isEqualTo("Biscuits 200 g is out of stock (0 on hand, minimum 0).");
	}

	@Test
	void lowStockRuleAppliesWhileUnitsRemainAtOrBelowMinimum() {
		AlertCandidate below = evaluator.evaluate(product(2, 5)).orElseThrow();
		AlertCandidate atThreshold = evaluator.evaluate(product(5, 5)).orElseThrow();

		assertThat(below.severity()).isEqualTo(AlertSeverity.LOW_STOCK);
		assertThat(below.quantity()).isEqualTo(2);
		assertThat(below.threshold()).isEqualTo(5);
		assertThat(below.message()).isEqualTo("Biscuits 200 g is low on stock: 2 on hand, minimum 5.");
		assertThat(atThreshold.severity()).isEqualTo(AlertSeverity.LOW_STOCK);
		assertThat(atThreshold.quantity()).isEqualTo(5);
		assertThat(atThreshold.message()).isEqualTo("Biscuits 200 g is low on stock: 5 on hand, minimum 5.");
	}

	@Test
	void healthyStockMatchesNoRule() {
		assertThat(evaluator.evaluate(product(6, 5))).isEmpty();
		assertThat(evaluator.evaluate(product(1, 0))).isEmpty();
	}

	@Test
	void evaluatorUsesTheFirstMatchingRuleInConfiguredOrder() {
		AlertRule alwaysLow = product -> java.util.Optional.of(new AlertCandidate(
				NotificationType.LOW_STOCK, AlertSeverity.LOW_STOCK, "first", 1, 1));
		AlertRule alwaysCritical = product -> java.util.Optional.of(new AlertCandidate(
				NotificationType.LOW_STOCK, AlertSeverity.OUT_OF_STOCK, "second", 0, 1));

		AlertEvaluator ordered = new AlertEvaluator(List.of(alwaysLow, alwaysCritical));

		assertThat(ordered.evaluate(product(5, 5)).orElseThrow().message()).isEqualTo("first");
	}

	private static Product product(int quantityOnHand, int minimumStockLevel) {
		return new Product("TST-001", "Biscuits 200 g", null, new Category("Snacks", null), null,
				new BigDecimal("4.00"), quantityOnHand, minimumStockLevel);
	}
}
