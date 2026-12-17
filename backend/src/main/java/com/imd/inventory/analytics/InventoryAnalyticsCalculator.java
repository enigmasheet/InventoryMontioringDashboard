package com.imd.inventory.analytics;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.imd.inventory.analytics.InventoryAnalyticsResponse.AbcBucket;
import com.imd.inventory.analytics.InventoryAnalyticsResponse.AbcClass;
import com.imd.inventory.product.Product;
import com.imd.inventory.stock.StockTransactionType;
import com.imd.inventory.supplier.Supplier;

import org.springframework.stereotype.Component;

/**
 * Pure calculation layer for the analytics read model. Keeping every rule here
 * makes the classification and rounding behavior directly unit-testable
 * without a Spring context or database.
 */
@Component
public class InventoryAnalyticsCalculator {

	static final int TOP_LIMIT = 5;

	private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

	private static final BigDecimal EIGHTY = BigDecimal.valueOf(80);

	private static final BigDecimal NINETY_FIVE = BigDecimal.valueOf(95);

	private static final BigDecimal ZERO_MONEY = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

	private static final BigDecimal ZERO_PERCENT = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

	/** One product/type aggregate supplied by the repository. */
	public record MovementAggregate(
			Long productId,
			StockTransactionType type,
			long signedQuantity,
			long absoluteQuantity) {
	}

	public InventoryAnalyticsResponse calculate(int windowDays, LocalDate asOfDate, List<Product> products,
			List<MovementAggregate> movements) {
		List<ProductSnapshot> snapshots = products.stream().map(ProductSnapshot::new).toList();
		Map<Long, ProductSnapshot> byId = new HashMap<>();
		for (ProductSnapshot snapshot : snapshots) {
			if (snapshot.productId != null) {
				byId.put(snapshot.productId, snapshot);
			}
		}
		long unitsIn = 0;
		long unitsOut = 0;
		long adjustmentUnits = 0;
		long netChange = 0;
		for (MovementAggregate movement : movements) {
			ProductSnapshot snapshot = byId.get(movement.productId());
			if (snapshot == null || movement.type() == null) {
				continue;
			}
			switch (movement.type()) {
				case STOCK_IN -> {
					snapshot.unitsIn += movement.signedQuantity();
					snapshot.netChange += movement.signedQuantity();
					unitsIn += movement.signedQuantity();
					netChange += movement.signedQuantity();
				}
				case STOCK_OUT -> {
					snapshot.unitsOut += movement.signedQuantity();
					snapshot.netChange -= movement.signedQuantity();
					unitsOut += movement.signedQuantity();
					netChange -= movement.signedQuantity();
				}
				case ADJUSTMENT -> {
					long absolute = movement.absoluteQuantity();
					snapshot.netChange += movement.signedQuantity();
					adjustmentUnits += absolute;
					netChange += movement.signedQuantity();
				}
			}
		}

		long skuCount = snapshots.size();
		long totalUnits = 0;
		BigDecimal totalValue = BigDecimal.ZERO;
		long lowStockCount = 0;
		long outOfStockCount = 0;
		for (ProductSnapshot snapshot : snapshots) {
			totalUnits += snapshot.quantityOnHand;
			totalValue = totalValue.add(snapshot.stockValue);
			if (snapshot.lowStock) {
				lowStockCount++;
			}
			if (snapshot.outOfStock) {
				outOfStockCount++;
			}
		}

		InventoryAnalyticsResponse.InventoryHealth inventory = new InventoryAnalyticsResponse.InventoryHealth(
				skuCount, totalUnits, money(totalValue), lowStockCount, outOfStockCount);
		InventoryAnalyticsResponse.MovementSummary movementSummary = new InventoryAnalyticsResponse.MovementSummary(
				unitsIn, unitsOut, adjustmentUnits, netChange, averageDaily(unitsOut, windowDays),
				daysOfCover(totalUnits, unitsOut, windowDays));

		List<ProductSnapshot> byValue = snapshots.stream()
				.sorted(Comparator.comparing((ProductSnapshot snapshot) -> snapshot.stockValue).reversed()
						.thenComparing(snapshot -> snapshot.sku, Comparator.nullsLast(String::compareTo)))
				.toList();

		BigDecimal totalStockValue = totalValue;
		List<AbcBucket> abc = buildAbc(byValue, totalStockValue);
		List<InventoryAnalyticsResponse.ProductValueRow> topValue = byValue.stream()
				.limit(TOP_LIMIT)
				.map(snapshot -> toValueRow(snapshot, totalStockValue))
				.toList();

		List<ProductSnapshot> dormant = byValue.stream()
				.filter(snapshot -> snapshot.quantityOnHand > 0 && snapshot.unitsOut == 0)
				.toList();
		long dormantUnits = dormant.stream().mapToLong(snapshot -> snapshot.quantityOnHand).sum();
		BigDecimal dormantValue = dormant.stream().map(snapshot -> snapshot.stockValue)
				.reduce(BigDecimal.ZERO, BigDecimal::add);
		InventoryAnalyticsResponse.DormantStockSummary dormantStock = new InventoryAnalyticsResponse.DormantStockSummary(
				dormant.size(), dormantUnits, money(dormantValue),
				dormant.stream().limit(TOP_LIMIT).map(snapshot -> toValueRow(snapshot, totalStockValue)).toList());

		List<InventoryAnalyticsResponse.ProductMovementRow> topOutbound = snapshots.stream()
				.filter(snapshot -> snapshot.unitsOut > 0)
				.sorted(Comparator.comparingLong((ProductSnapshot snapshot) -> snapshot.unitsOut).reversed()
						.thenComparing(snapshot -> snapshot.sku, Comparator.nullsLast(String::compareTo)))
				.limit(TOP_LIMIT)
				.map(snapshot -> new InventoryAnalyticsResponse.ProductMovementRow(snapshot.productId, snapshot.sku,
						snapshot.name, snapshot.categoryName, snapshot.quantityOnHand, snapshot.unitsIn,
						snapshot.unitsOut, snapshot.netChange,
						daysOfCover(snapshot.quantityOnHand, snapshot.unitsOut, windowDays)))
				.toList();

		List<InventoryAnalyticsResponse.CategoryConcentration> categories = buildCategoryConcentration(snapshots,
				totalValue);
		List<InventoryAnalyticsResponse.SupplierConcentration> suppliers = buildSupplierConcentration(snapshots,
				totalValue);

		return new InventoryAnalyticsResponse(windowDays, asOfDate, inventory, movementSummary, abc, dormantStock,
				topValue, topOutbound, categories, suppliers);
	}

	private List<AbcBucket> buildAbc(List<ProductSnapshot> byValue, BigDecimal totalValue) {
		Map<AbcClass, Accumulator> buckets = new EnumMap<>(AbcClass.class);
		for (AbcClass classification : AbcClass.values()) {
			buckets.put(classification, new Accumulator());
		}
		BigDecimal cumulative = BigDecimal.ZERO;
		BigDecimal eighty = totalValue.multiply(EIGHTY);
		BigDecimal ninetyFive = totalValue.multiply(NINETY_FIVE);
		for (ProductSnapshot snapshot : byValue) {
			AbcClass classification;
			if (totalValue.signum() == 0) {
				classification = AbcClass.C;
			}
			else {
				BigDecimal cumulativeTimesHundred = cumulative.multiply(HUNDRED);
				if (cumulativeTimesHundred.compareTo(eighty) < 0) {
					classification = AbcClass.A;
				}
				else if (cumulativeTimesHundred.compareTo(ninetyFive) < 0) {
					classification = AbcClass.B;
				}
				else {
					classification = AbcClass.C;
				}
			}
			buckets.get(classification).add(snapshot);
			cumulative = cumulative.add(snapshot.stockValue);
		}
		List<AbcBucket> result = new ArrayList<>(AbcClass.values().length);
		for (AbcClass classification : AbcClass.values()) {
			Accumulator bucket = buckets.get(classification);
			result.add(new AbcBucket(classification, bucket.skuCount, bucket.unitsOnHand, money(bucket.stockValue),
					percent(bucket.stockValue, totalValue)));
		}
		return result;
	}

	private List<InventoryAnalyticsResponse.CategoryConcentration> buildCategoryConcentration(
			List<ProductSnapshot> snapshots, BigDecimal totalValue) {
		Map<String, GroupAccumulator> groups = new LinkedHashMap<>();
		for (ProductSnapshot snapshot : snapshots) {
			GroupAccumulator group = groups.computeIfAbsent(snapshot.categoryName,
					name -> new GroupAccumulator(snapshot.categoryId, name));
			group.add(snapshot);
		}
		List<InventoryAnalyticsResponse.CategoryConcentration> result = new ArrayList<>();
		for (GroupAccumulator group : groups.values()) {
			result.add(new InventoryAnalyticsResponse.CategoryConcentration(group.id, group.name, group.skuCount,
					group.unitsOnHand, money(group.stockValue), percent(group.stockValue, totalValue)));
		}
		result.sort(Comparator.comparing(InventoryAnalyticsResponse.CategoryConcentration::stockValue).reversed()
				.thenComparing(InventoryAnalyticsResponse.CategoryConcentration::categoryName));
		return result;
	}

	private List<InventoryAnalyticsResponse.SupplierConcentration> buildSupplierConcentration(
			List<ProductSnapshot> snapshots, BigDecimal totalValue) {
		Map<String, GroupAccumulator> groups = new LinkedHashMap<>();
		for (ProductSnapshot snapshot : snapshots) {
			String key = snapshot.supplierId != null ? "id:" + snapshot.supplierId
					: snapshot.supplierName != null ? "name:" + snapshot.supplierName : "unassigned";
			String displayName = snapshot.supplierName != null ? snapshot.supplierName : "Unassigned";
			GroupAccumulator group = groups.computeIfAbsent(key,
					ignored -> new GroupAccumulator(snapshot.supplierId, displayName));
			group.add(snapshot);
		}
		List<InventoryAnalyticsResponse.SupplierConcentration> result = new ArrayList<>();
		for (GroupAccumulator group : groups.values()) {
			result.add(new InventoryAnalyticsResponse.SupplierConcentration(group.id, group.name, group.skuCount,
					group.unitsOnHand, money(group.stockValue), percent(group.stockValue, totalValue)));
		}
		result.sort(Comparator.comparing(InventoryAnalyticsResponse.SupplierConcentration::stockValue).reversed()
				.thenComparing(InventoryAnalyticsResponse.SupplierConcentration::supplierName));
		return result;
	}

	private InventoryAnalyticsResponse.ProductValueRow toValueRow(ProductSnapshot snapshot, BigDecimal totalValue) {
		return new InventoryAnalyticsResponse.ProductValueRow(snapshot.productId, snapshot.sku, snapshot.name,
				snapshot.categoryName, snapshot.supplierName, snapshot.quantityOnHand, money(snapshot.unitPrice),
				money(snapshot.stockValue), percent(snapshot.stockValue, totalValue));
	}

	private static BigDecimal averageDaily(long unitsOut, int windowDays) {
		if (windowDays <= 0) {
			return ZERO_MONEY;
		}
		return BigDecimal.valueOf(unitsOut).divide(BigDecimal.valueOf(windowDays), 2, RoundingMode.HALF_UP);
	}

	private static BigDecimal daysOfCover(long unitsOnHand, long unitsOut, int windowDays) {
		if (unitsOut <= 0) {
			return null;
		}
		return BigDecimal.valueOf(unitsOnHand).multiply(BigDecimal.valueOf(windowDays))
				.divide(BigDecimal.valueOf(unitsOut), 2, RoundingMode.HALF_UP);
	}

	private static BigDecimal money(BigDecimal value) {
		return value == null ? ZERO_MONEY : value.setScale(2, RoundingMode.HALF_UP);
	}

	private static BigDecimal percent(BigDecimal part, BigDecimal total) {
		if (total == null || total.signum() == 0) {
			return ZERO_PERCENT;
		}
		return part.multiply(HUNDRED).divide(total, 2, RoundingMode.HALF_UP);
	}

	private static final class ProductSnapshot {

		private final Long productId;
		private final String sku;
		private final String name;
		private final String categoryName;
		private final Long categoryId;
		private final Long supplierId;
		private final String supplierName;
		private final BigDecimal unitPrice;
		private final int quantityOnHand;
		private final boolean lowStock;
		private final boolean outOfStock;
		private final BigDecimal stockValue;
		private long unitsIn;
		private long unitsOut;
		private long netChange;

		private ProductSnapshot(Product product) {
			this.productId = product.getId();
			this.sku = product.getSku();
			this.name = product.getName();
			this.categoryId = product.getCategory() != null ? product.getCategory().getId() : null;
			this.categoryName = product.getCategory() != null ? product.getCategory().getName() : "Uncategorized";
			Supplier supplier = product.getSupplier();
			this.supplierId = supplier != null ? supplier.getId() : null;
			this.supplierName = supplier != null ? supplier.getName() : null;
			this.unitPrice = product.getUnitPrice();
			this.quantityOnHand = product.getQuantityOnHand();
			this.lowStock = product.isLowStock();
			this.outOfStock = product.getQuantityOnHand() == 0;
			this.stockValue = product.getUnitPrice().multiply(BigDecimal.valueOf(product.getQuantityOnHand()));
		}
	}

	private static final class Accumulator {

		private long skuCount;
		private long unitsOnHand;
		private BigDecimal stockValue = BigDecimal.ZERO;

		private void add(ProductSnapshot snapshot) {
			skuCount++;
			unitsOnHand += snapshot.quantityOnHand;
			stockValue = stockValue.add(snapshot.stockValue);
		}
	}

	private static final class GroupAccumulator {

		private final Long id;
		private final String name;
		private long skuCount;
		private long unitsOnHand;
		private BigDecimal stockValue = BigDecimal.ZERO;

		private GroupAccumulator(Long id, String name) {
			this.id = id;
			this.name = name;
		}

		private void add(ProductSnapshot snapshot) {
			skuCount++;
			unitsOnHand += snapshot.quantityOnHand;
			stockValue = stockValue.add(snapshot.stockValue);
		}
	}
}
