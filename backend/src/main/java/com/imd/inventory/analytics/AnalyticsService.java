package com.imd.inventory.analytics;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;

import com.imd.inventory.analytics.InventoryAnalyticsCalculator.MovementAggregate;
import com.imd.inventory.common.web.BusinessValidationException;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.stock.StockTransactionRepository;
import com.imd.inventory.stock.StockTransactionRepository.ProductMovementTotal;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalyticsService {

	static final Set<Integer> ALLOWED_WINDOWS = Set.of(30, 90, 365);

	static final int DEFAULT_WINDOW = 90;

	private final ProductRepository productRepository;

	private final StockTransactionRepository stockTransactionRepository;

	private final InventoryAnalyticsCalculator calculator;

	public AnalyticsService(ProductRepository productRepository,
			StockTransactionRepository stockTransactionRepository, InventoryAnalyticsCalculator calculator) {
		this.productRepository = productRepository;
		this.stockTransactionRepository = stockTransactionRepository;
		this.calculator = calculator;
	}

	/**
	 * Builds the inventory analytics read model for the last {@code window} UTC
	 * calendar days, including today. The movement window is bounded by
	 * start-inclusive and tomorrow-start-exclusive instants.
	 */
	@Transactional(readOnly = true)
	public InventoryAnalyticsResponse inventory(int window) {
		if (!ALLOWED_WINDOWS.contains(window)) {
			throw new BusinessValidationException("window", "Window must be one of 30, 90, or 365 days.");
		}
		LocalDate asOfDate = LocalDate.now(ZoneOffset.UTC);
		LocalDate firstDay = asOfDate.minusDays(window - 1L);
		Instant start = firstDay.atStartOfDay(ZoneOffset.UTC).toInstant();
		Instant endExclusive = asOfDate.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
		List<ProductMovementTotal> movementTotals = stockTransactionRepository.summarizeProductMovements(start,
				endExclusive);
		List<MovementAggregate> movements = movementTotals.stream()
				.map(total -> new MovementAggregate(total.getProductId(), total.getType(),
						zeroIfNull(total.getSignedQuantity()), zeroIfNull(total.getAbsoluteQuantity())))
				.toList();
		return calculator.calculate(window, asOfDate, productRepository.findAllForAnalytics(), movements);
	}

	private static long zeroIfNull(Long value) {
		return value == null ? 0L : value;
	}
}
