package com.imd.inventory.dashboard;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.imd.inventory.stock.StockMovementResponse;

/**
 * Single read model for the dashboard. All monetary values are rounded to two
 * decimal places and all trend dates are UTC calendar days, newest last.
 * {@code trendDays} is the number of days covered by {@code movementTrend}.
 */
public record DashboardSummaryResponse(
		long totalProducts,
		long totalCategories,
		long totalSuppliers,
		long totalUnitsOnHand,
		BigDecimal totalStockValue,
		long lowStockCount,
		long outOfStockCount,
		long totalMovements,
		int trendDays,
		List<CategoryStock> stockByCategory,
		List<MovementTrendPoint> movementTrend,
		List<LowStockProduct> lowStockProducts,
		List<StockMovementResponse> recentMovements) {

	/** Units and value currently on hand for one category that has products. */
	public record CategoryStock(
			Long categoryId,
			String categoryName,
			long productCount,
			long unitsOnHand,
			BigDecimal stockValue) {
	}

	/**
	 * One UTC day of movement activity. {@code adjustmentUnits} is the total
	 * absolute units adjusted, so shrinkage and surplus both count as activity.
	 */
	public record MovementTrendPoint(
			LocalDate date,
			long unitsIn,
			long unitsOut,
			long adjustmentUnits) {
	}

	/** A low-stock product with the context needed to act on it. */
	public record LowStockProduct(
			Long id,
			String sku,
			String name,
			String categoryName,
			int quantityOnHand,
			int minimumStockLevel,
			BigDecimal unitPrice) {
	}
}
