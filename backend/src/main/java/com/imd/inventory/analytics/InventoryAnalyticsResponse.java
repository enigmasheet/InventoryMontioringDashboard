package com.imd.inventory.analytics;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Read model for inventory analytics over a UTC calendar window. Monetary
 * values and derived ratios are rounded to two decimal places. Nullable
 * fields are omitted from JSON by the API's non-null serialization setting.
 */
public record InventoryAnalyticsResponse(
		int windowDays,
		LocalDate asOfDate,
		InventoryHealth inventory,
		MovementSummary movement,
		List<AbcBucket> abc,
		DormantStockSummary dormantStock,
		List<ProductValueRow> topValueProducts,
		List<ProductMovementRow> topOutboundProducts,
		List<CategoryConcentration> categoryConcentration,
		List<SupplierConcentration> supplierConcentration) {

	/** Current stock snapshot across every product. */
	public record InventoryHealth(
			long skuCount,
			long unitsOnHand,
			BigDecimal stockValue,
			long lowStockCount,
			long outOfStockCount) {
	}

	/**
	 * Movement totals inside the window. {@code adjustmentUnits} is the total
	 * absolute adjustment quantity while {@code netChange} includes adjustments
	 * with their sign. {@code daysOfCover} is null when no units went out.
	 */
	public record MovementSummary(
			long unitsIn,
			long unitsOut,
			long adjustmentUnits,
			long netChange,
			BigDecimal averageDailyOutbound,
			BigDecimal daysOfCover) {
	}

	/** ABC classification of SKUs by stock value using cumulative value share. */
	public record AbcBucket(
			AbcClass classification,
			long skuCount,
			long unitsOnHand,
			BigDecimal stockValue,
			BigDecimal valueSharePercent) {
	}

	public enum AbcClass {
		A,
		B,
		C
	}

	/** On-hand stock with no stock-out units in the window. */
	public record DormantStockSummary(
			long skuCount,
			long unitsOnHand,
			BigDecimal stockValue,
			List<ProductValueRow> topProducts) {
	}

	/** Highest-value SKUs, ordered by stock value descending. */
	public record ProductValueRow(
			Long productId,
			String sku,
			String name,
			String categoryName,
			String supplierName,
			int quantityOnHand,
			BigDecimal unitPrice,
			BigDecimal stockValue,
			BigDecimal valueSharePercent) {
	}

	/** Fastest outbound movers in the window. */
	public record ProductMovementRow(
			Long productId,
			String sku,
			String name,
			String categoryName,
			int quantityOnHand,
			long unitsIn,
			long unitsOut,
			long netChange,
			BigDecimal daysOfCover) {
	}

	/** Stock value and units grouped by category. */
	public record CategoryConcentration(
			Long categoryId,
			String categoryName,
			long skuCount,
			long unitsOnHand,
			BigDecimal stockValue,
			BigDecimal valueSharePercent) {
	}

	/** Stock value grouped by supplier; products without one use "Unassigned". */
	public record SupplierConcentration(
			Long supplierId,
			String supplierName,
			long skuCount,
			long unitsOnHand,
			BigDecimal stockValue,
			BigDecimal valueSharePercent) {
	}
}
