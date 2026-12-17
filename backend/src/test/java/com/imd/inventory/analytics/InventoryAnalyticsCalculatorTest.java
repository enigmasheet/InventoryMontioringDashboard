package com.imd.inventory.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.imd.inventory.analytics.InventoryAnalyticsCalculator.MovementAggregate;
import com.imd.inventory.analytics.InventoryAnalyticsResponse.AbcBucket;
import com.imd.inventory.analytics.InventoryAnalyticsResponse.AbcClass;
import com.imd.inventory.category.Category;
import com.imd.inventory.product.Product;
import com.imd.inventory.stock.StockTransactionType;
import com.imd.inventory.supplier.Supplier;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class InventoryAnalyticsCalculatorTest {

	private final InventoryAnalyticsCalculator calculator = new InventoryAnalyticsCalculator();

	private final LocalDate asOfDate = LocalDate.of(2026, 12, 16);

	@Test
	void classifiesAbcBucketsByCumulativeValueAndRanksTopValue() {
		Product eighty = product(1L, "SKU-A", "Eighty", "Beverages", "Acme", "10.00", 8, 1);
		Product fifteen = product(2L, "SKU-B", "Fifteen", "Beverages", "Acme", "1.00", 15, 1);
		Product five = product(3L, "SKU-C", "Five", "Snacks", null, "1.00", 5, 1);
		Product zero = product(4L, "SKU-D", "Zero Value", "Snacks", null, "0.00", 5, 1);

		InventoryAnalyticsResponse result = calculator.calculate(30, asOfDate, List.of(zero, fifteen, five, eighty),
				List.of());

		assertThat(result.abc()).containsExactly(
				new AbcBucket(AbcClass.A, 1, 8, new BigDecimal("80.00"), new BigDecimal("80.00")),
				new AbcBucket(AbcClass.B, 1, 15, new BigDecimal("15.00"), new BigDecimal("15.00")),
				new AbcBucket(AbcClass.C, 2, 10, new BigDecimal("5.00"), new BigDecimal("5.00")));
		assertThat(result.topValueProducts()).extracting(row -> row.sku())
				.containsExactly("SKU-A", "SKU-B", "SKU-C", "SKU-D");
		assertThat(result.topValueProducts().get(0).stockValue()).isEqualByComparingTo("80.00");
		assertThat(result.topValueProducts().get(0).valueSharePercent()).isEqualByComparingTo("80.00");
		assertThat(result.dormantStock().skuCount()).isEqualTo(4);
		assertThat(result.dormantStock().stockValue()).isEqualByComparingTo("100.00");
		assertThat(result.dormantStock().topProducts()).hasSize(4);
	}

	@Test
	void zeroTotalValuePlacesEverySkuInClassCWithoutNaN() {
		Product free = product(1L, "FREE-1", "Free item", "Samples", null, "0.00", 10, 1);

		InventoryAnalyticsResponse result = calculator.calculate(30, asOfDate, List.of(free), List.of());

		assertThat(result.inventory().stockValue()).isEqualByComparingTo("0.00");
		assertThat(result.abc()).containsExactly(
				new AbcBucket(AbcClass.A, 0, 0, new BigDecimal("0.00"), new BigDecimal("0.00")),
				new AbcBucket(AbcClass.B, 0, 0, new BigDecimal("0.00"), new BigDecimal("0.00")),
				new AbcBucket(AbcClass.C, 1, 10, new BigDecimal("0.00"), new BigDecimal("0.00")));
		assertThat(result.topValueProducts()).singleElement()
				.satisfies(row -> assertThat(row.valueSharePercent()).isEqualByComparingTo("0.00"));
		assertThat(result.categoryConcentration()).singleElement()
				.satisfies(row -> assertThat(row.valueSharePercent()).isEqualByComparingTo("0.00"));
	}

	@Test
	void aggregatesMovementsVelocityCoverDormantStockAndConcentration() {
		Product cola = product(1L, "BEV-COLA", "Cola", "Beverages", "Acme", "2.00", 10, 2);
		Product water = product(2L, "BEV-WATER", "Water", "Beverages", null, "1.00", 5, 2);
		Product chips = product(3L, "SNK-CHIPS", "Chips", "Snacks", "Acme", "4.00", 0, 2);
		Product tea = product(4L, "BEV-TEA", "Tea", "Beverages", "Acme", "3.00", 30, 2);

		List<MovementAggregate> movements = List.of(
				new MovementAggregate(1L, StockTransactionType.STOCK_IN, 6, 6),
				new MovementAggregate(1L, StockTransactionType.STOCK_OUT, 4, 4),
				new MovementAggregate(1L, StockTransactionType.ADJUSTMENT, -1, 1),
				new MovementAggregate(1L, StockTransactionType.ADJUSTMENT, 2, 2),
				new MovementAggregate(4L, StockTransactionType.STOCK_OUT, 10, 10));

		InventoryAnalyticsResponse result = calculator.calculate(30, asOfDate, List.of(cola, water, chips, tea),
				movements);

		assertThat(result.windowDays()).isEqualTo(30);
		assertThat(result.asOfDate()).isEqualTo(asOfDate);
		// Inventory: 45 units total, value 20 + 5 + 0 + 90 = 115.00; only Chips is low/out of stock.
		assertThat(result.inventory().skuCount()).isEqualTo(4);
		assertThat(result.inventory().unitsOnHand()).isEqualTo(45);
		assertThat(result.inventory().stockValue()).isEqualByComparingTo("115.00");
		assertThat(result.inventory().lowStockCount()).isEqualTo(1);
		assertThat(result.inventory().outOfStockCount()).isEqualTo(1);

		// Units in 6; units out 14; absolute adjustments 3; signed net 6 - 14 - 1 + 2 = -7.
		assertThat(result.movement().unitsIn()).isEqualTo(6);
		assertThat(result.movement().unitsOut()).isEqualTo(14);
		assertThat(result.movement().adjustmentUnits()).isEqualTo(3);
		assertThat(result.movement().netChange()).isEqualTo(-7);
		// 14 / 30 = 0.4666 -> 0.47; cover = 45 * 30 / 14 = 96.428... -> 96.43.
		assertThat(result.movement().averageDailyOutbound()).isEqualByComparingTo("0.47");
		assertThat(result.movement().daysOfCover()).isEqualByComparingTo("96.43");

		// Outbound ranking: Tea 10 then Cola 4. Cola net change = 6 - 4 + 1 = +3.
		assertThat(result.topOutboundProducts()).hasSize(2);
		assertThat(result.topOutboundProducts().get(0).sku()).isEqualTo("BEV-TEA");
		assertThat(result.topOutboundProducts().get(0).daysOfCover()).isEqualByComparingTo("90.00");
		assertThat(result.topOutboundProducts().get(1).sku()).isEqualTo("BEV-COLA");
		assertThat(result.topOutboundProducts().get(1).unitsIn()).isEqualTo(6);
		assertThat(result.topOutboundProducts().get(1).unitsOut()).isEqualTo(4);
		assertThat(result.topOutboundProducts().get(1).netChange()).isEqualTo(3);
		assertThat(result.topOutboundProducts().get(1).daysOfCover()).isEqualByComparingTo("75.00");

		// Dormant: Water holds stock with no outbound; Chips has zero stock so is not dormant.
		assertThat(result.dormantStock().skuCount()).isEqualTo(1);
		assertThat(result.dormantStock().unitsOnHand()).isEqualTo(5);
		assertThat(result.dormantStock().stockValue()).isEqualByComparingTo("5.00");
		assertThat(result.dormantStock().topProducts()).extracting(row -> row.sku()).containsExactly("BEV-WATER");

		// Category concentration sorted by value: Beverages 115.00 across 3 SKUs, Snacks 0.00.
		assertThat(result.categoryConcentration()).hasSize(2);
		assertThat(result.categoryConcentration().get(0).categoryName()).isEqualTo("Beverages");
		assertThat(result.categoryConcentration().get(0).skuCount()).isEqualTo(3);
		assertThat(result.categoryConcentration().get(0).unitsOnHand()).isEqualTo(45);
		assertThat(result.categoryConcentration().get(0).stockValue()).isEqualByComparingTo("115.00");
		assertThat(result.categoryConcentration().get(0).valueSharePercent()).isEqualByComparingTo("100.00");
		assertThat(result.categoryConcentration().get(1).categoryName()).isEqualTo("Snacks");

		// Supplier concentration sorted by value: Acme 110.00, Unassigned 5.00.
		assertThat(result.supplierConcentration()).hasSize(2);
		assertThat(result.supplierConcentration().get(0).supplierName()).isEqualTo("Acme");
		assertThat(result.supplierConcentration().get(0).stockValue()).isEqualByComparingTo("110.00");
		assertThat(result.supplierConcentration().get(0).valueSharePercent()).isEqualByComparingTo("95.65");
		assertThat(result.supplierConcentration().get(1).supplierName()).isEqualTo("Unassigned");
		assertThat(result.supplierConcentration().get(1).supplierId()).isNull();
		assertThat(result.supplierConcentration().get(1).stockValue()).isEqualByComparingTo("5.00");
		assertThat(result.supplierConcentration().get(1).valueSharePercent()).isEqualByComparingTo("4.35");
	}

	@Test
	void noOutboundLeavesCoverNullAndTopOutboundEmpty() {
		Product item = product(1L, "ONLY-IN", "Only Inbound", "Beverages", "Acme", "2.00", 10, 2);

		InventoryAnalyticsResponse result = calculator.calculate(7, asOfDate, List.of(item),
				List.of(new MovementAggregate(1L, StockTransactionType.STOCK_IN, 5, 5)));

		assertThat(result.movement().unitsIn()).isEqualTo(5);
		assertThat(result.movement().unitsOut()).isZero();
		assertThat(result.movement().averageDailyOutbound()).isEqualByComparingTo("0.00");
		assertThat(result.movement().daysOfCover()).isNull();
		assertThat(result.topOutboundProducts()).isEmpty();
		assertThat(result.dormantStock().skuCount()).isEqualTo(1);
	}

	private static Product product(Long id, String sku, String name, String categoryName, String supplierName,
			String unitPrice, int quantityOnHand, int minimumStockLevel) {
		Category category = new Category(categoryName, null);
		ReflectionTestUtils.setField(category, "id", (long) Math.abs(categoryName.hashCode()));
		Supplier supplier = supplierName == null ? null : new Supplier(supplierName, null, null, null, null);
		if (supplier != null) {
			ReflectionTestUtils.setField(supplier, "id", (long) Math.abs(supplierName.hashCode()));
		}
		Product product = new Product(sku, name, null, category, supplier, new BigDecimal(unitPrice),
				quantityOnHand, minimumStockLevel);
		ReflectionTestUtils.setField(product, "id", id);
		return product;
	}
}
