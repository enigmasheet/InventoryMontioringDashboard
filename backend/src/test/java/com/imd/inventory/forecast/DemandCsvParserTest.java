package com.imd.inventory.forecast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.function.IntFunction;

import org.junit.jupiter.api.Test;

class DemandCsvParserTest {

	private static final LocalDate START = LocalDate.of(2023, 1, 1);

	@Test
	void parsesMonthlyRowsAndIgnoresExtraColumns() {
		StringBuilder csv = new StringBuilder("""
				SKU, Date, Demand_Qty, Product_Name, Category, Unit_Price, Supplier, Minimum_Stock_Level, Notes
				 BEV-1 ,2023-01-01,10,Cola 330 ml,Beverages,12.50,Acme,5,ignored
				BEV-1,2023-02-01,20,,,,,,
				""");
		LocalDate start = LocalDate.of(2023, 1, 1);
		for (int i = 2; i < 12; i++) {
			csv.append("BEV-1,").append(start.plusMonths(i)).append(",30,,,,,,\n");
		}

		DemandCsvParser.ParsedImport parsed = DemandCsvParser.parse(csv.toString());

		assertThat(parsed.products()).hasSize(1);
		DemandCsvParser.ParsedProductDemand product = parsed.products().get(0);
		assertThat(product.sku()).isEqualTo("BEV-1");
		assertThat(product.productName()).isEqualTo("Cola 330 ml");
		assertThat(product.categoryName()).isEqualTo("Beverages");
		assertThat(product.unitPrice()).isEqualByComparingTo("12.50");
		assertThat(product.supplierName()).isEqualTo("Acme");
		assertThat(product.minimumStockLevel()).isEqualTo(5);
		assertThat(product.monthlyDemand()).hasSize(12);
		assertThat(product.monthlyDemand()).containsEntry(LocalDate.of(2023, 1, 1), 10)
				.containsEntry(LocalDate.of(2023, 2, 1), 20)
				.containsEntry(LocalDate.of(2023, 12, 1), 30);
	}

	@Test
	void aggregatesDailyRowsIntoCalendarMonthsAndSumsDuplicates() {
		StringBuilder csv = new StringBuilder("""
				sku,date,demand_qty
				DAILY-1,2023-01-01,3
				DAILY-1,2023-01-31,4
				DAILY-1,2023-02-01,5
				DAILY-1,2023-02-01,2
				DAILY-1,2023-03-15,1
				""");
		LocalDate start = LocalDate.of(2023, 1, 1);
		for (int i = 3; i < 12; i++) {
			csv.append("DAILY-1,").append(start.plusMonths(i)).append(",0\n");
		}

		DemandCsvParser.ParsedImport parsed = DemandCsvParser.parse(csv.toString());

		assertThat(parsed.products().get(0).monthlyDemand()).hasSize(12)
				.containsEntry(LocalDate.of(2023, 1, 1), 7)
				.containsEntry(LocalDate.of(2023, 2, 1), 7)
				.containsEntry(LocalDate.of(2023, 3, 1), 1)
				.containsEntry(LocalDate.of(2023, 4, 1), 0);
	}

	@Test
	void groupsSkusCaseInsensitivelyAndKeepsFirstMetadataValue() {
		StringBuilder csv = new StringBuilder(
				"sku,date,demand_qty,product_name,category,supplier,unit_price,minimum_stock_level\n");
		LocalDate start = LocalDate.of(2023, 1, 1);
		for (int i = 0; i < 12; i++) {
			String sku = i % 2 == 0 ? "abc-1" : "ABC-1";
			String productName = i % 2 == 0 ? "Alpha" : "alpha";
			String category = i % 2 == 0 ? "Beverages" : "beverages";
			String supplier = i % 2 == 0 ? "Acme" : "ACME";
			String price = i % 2 == 0 ? "10.00" : "10";
			csv.append(sku).append(',').append(start.plusMonths(i)).append(',').append(i + 1).append(',')
					.append(productName).append(',').append(category).append(',').append(supplier).append(',')
					.append(price).append(",2\n");
		}

		DemandCsvParser.ParsedImport parsed = DemandCsvParser.parse(csv.toString());

		assertThat(parsed.products()).hasSize(1);
		assertThat(parsed.products().get(0).sku()).isEqualTo("abc-1");
		assertThat(parsed.products().get(0).monthlyDemand()).hasSize(12);
	}

	@Test
	void reportsMissingRequiredHeaderColumns() {
		String csv = "sku,date,product_name\nA,2023-01-01,Alpha\n";

		assertThatThrownBy(() -> DemandCsvParser.parse(csv))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors()).containsKey("header");
					assertThat(ex.getErrors().get("header")).contains("demand_qty");
				});
	}

	@Test
	void reportsDuplicateKnownHeaderColumns() {
		String csv = "sku,date,demand_qty,SKU\nA,2023-01-01,1,B\n";

		assertThatThrownBy(() -> DemandCsvParser.parse(csv))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors()).containsKey("header");
					assertThat(ex.getErrors().get("header")).contains("Duplicate \"sku\"");
				});
	}

	@Test
	void reportsEmptyFileAndHeaderOnlyFile() {
		assertThatThrownBy(() -> DemandCsvParser.parse(""))
				.isInstanceOfSatisfying(CsvImportException.class,
						ex -> assertThat(ex.getErrors()).containsKey("header"));

		assertThatThrownBy(() -> DemandCsvParser.parse("sku,date,demand_qty\n"))
				.isInstanceOfSatisfying(CsvImportException.class,
						ex -> assertThat(ex.getErrors()).containsKey("file"));
	}

	@Test
	void reportsColumnCountMismatchAndAllRowIssuesWithPhysicalLineNumbers() {
		String csv = """
				sku,date,demand_qty,unit_price,minimum_stock_level
				A,2023-01-01,1,10.00,1
				A,2023-01-02,1,10.00
				,2023-13-01,-5,-1,1.5
				B,2023-02-30,1.234,abc,2
				""";

		assertThatThrownBy(() -> DemandCsvParser.parse(csv))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					Map<String, String> errors = ex.getErrors();
					assertThat(errors.get("line 3")).contains("Expected 5 columns but found 4");
					assertThat(errors.get("line 4")).contains("sku is required")
							.contains("date must be a valid date in YYYY-MM-DD format")
							.contains("demand_qty must be a whole number")
							.contains("unit_price must be a non-negative number")
							.contains("minimum_stock_level must be a whole number");
					assertThat(errors.get("line 5")).contains("date must be a valid date")
							.contains("unit_price must be a non-negative number");
				});
	}

	@Test
	void reportsMetadataConflictsWithinSameSku() {
		StringBuilder csv = new StringBuilder(
				"sku,date,demand_qty,product_name,category,supplier,unit_price,minimum_stock_level\n");
		LocalDate start = LocalDate.of(2023, 1, 1);
		for (int i = 0; i < 12; i++) {
			csv.append("A,").append(start.plusMonths(i)).append(",1,Alpha,Beverages,Acme,10.00,2\n");
		}
		csv.append("A,").append(start.plusMonths(12)).append(",1,Beta,Beverages,Acme,10.00,2\n");

		assertThatThrownBy(() -> DemandCsvParser.parse(csv.toString()))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors().get("line 14")).contains("product_name does not match");
					assertThat(ex.getErrors()).doesNotContainKey("SKU A");
				});
	}

	@Test
	void rejectsSeriesShorterThanTwelveMonths() {
		String csv = monthlyCsv(5, i -> 10);

		assertThatThrownBy(() -> DemandCsvParser.parse(csv))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors()).containsKey("SKU SKU-1");
					assertThat(ex.getErrors().get("SKU SKU-1")).contains("at least 12 consecutive months (found 5)");
				});
	}

	@Test
	void rejectsNonConsecutiveMonths() {
		StringBuilder csv = new StringBuilder("sku,date,demand_qty\n");
		LocalDate start = LocalDate.of(2023, 1, 1);
		for (int i = 0; i < 13; i++) {
			if (i == 5) {
				continue;
			}
			csv.append("SKU-1,").append(start.plusMonths(i)).append(",10\n");
		}

		assertThatThrownBy(() -> DemandCsvParser.parse(csv.toString()))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors().get("SKU SKU-1")).contains("gap after 2023-05-01");
				});
	}

	@Test
	void rejectsMonthlyTotalThatOverflowsIntegerRange() {
		String csv = """
				sku,date,demand_qty
				SKU-1,2023-01-01,2000000000
				SKU-1,2023-01-15,200000000
				""";

		assertThatThrownBy(() -> DemandCsvParser.parse(csv))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors().get("SKU SKU-1"))
							.contains("Total demand_qty for 2023-01-01 exceeds 2147483647");
				});
	}

	@Test
	void rejectsOverlongMetadataAndUnitPriceAboveColumnPrecision() {
		String csv = monthlyCsv(12, i -> 10, "X".repeat(121), "C".repeat(81), "S".repeat(121),
				"10000000000.00", "0");

		assertThatThrownBy(() -> DemandCsvParser.parse(csv))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors().get("line 2")).contains("product_name must be at most 120")
							.contains("category must be at most 80")
							.contains("supplier must be at most 120")
							.contains("unit_price must be a non-negative number");
				});
	}

	@Test
	void acceptsUtf8TextWithQuotedProductNameAndDecimalPrice() {
		String csv = monthlyCsv(12, i -> 10, "Cola, \"Zero\" 330 ml", "Beverages", "Acme", "0.99", "4");

		DemandCsvParser.ParsedImport parsed = DemandCsvParser.parse(csv);

		assertThat(parsed.products().get(0).productName()).isEqualTo("Cola, \"Zero\" 330 ml");
		assertThat(parsed.products().get(0).unitPrice()).isEqualByComparingTo(new BigDecimal("0.99"));
		assertThat(parsed.products().get(0).monthlyDemand()).hasSize(12);
	}

	@Test
	void parsesOptionalStockSeedColumnsAndAggregatesDailyRows() {
		StringBuilder csv = new StringBuilder("sku,date,demand_qty,stock_in_qty,stock_out_qty\n");
		csv.append("SKU-1,2023-01-01,10,15,5\n");
		csv.append("SKU-1,2023-01-15,10,25,5\n");
		for (int i = 1; i < 12; i++) {
			csv.append("SKU-1,").append(START.plusMonths(i)).append(",10,30,20\n");
		}

		DemandCsvParser.ParsedImport parsed = DemandCsvParser.parse(csv.toString());

		Map<LocalDate, DemandCsvParser.StockSeed> movements = parsed.products().get(0).stockMovements();
		assertThat(movements).hasSize(12);
		assertThat(movements.get(LocalDate.of(2023, 1, 1))).isEqualTo(new DemandCsvParser.StockSeed(40, 10));
		assertThat(movements.get(LocalDate.of(2023, 2, 1))).isEqualTo(new DemandCsvParser.StockSeed(30, 20));
	}

	@Test
	void keepsStockMovementsEmptyWhenStockColumnsAreOmittedOrZero() {
		DemandCsvParser.ParsedImport omitted = DemandCsvParser.parse(monthlyCsv(12, i -> 10));
		assertThat(omitted.products().get(0).stockMovements()).isEmpty();

		StringBuilder zeroCsv = new StringBuilder("sku,date,demand_qty,stock_in_qty,stock_out_qty\n");
		for (int i = 0; i < 12; i++) {
			zeroCsv.append("SKU-1,").append(START.plusMonths(i)).append(",10,0,0\n");
		}
		DemandCsvParser.ParsedImport zero = DemandCsvParser.parse(zeroCsv.toString());
		assertThat(zero.products().get(0).stockMovements()).isEmpty();
	}

	@Test
	void rejectsInvalidStockColumnValues() {
		String csv = """
				sku,date,demand_qty,stock_in_qty,stock_out_qty
				SKU-1,2023-01-01,10,-5,1.5
				""";

		assertThatThrownBy(() -> DemandCsvParser.parse(csv))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors().get("line 2"))
							.contains("stock_in_qty must be a whole number greater than or equal to 0")
							.contains("stock_out_qty must be a whole number greater than or equal to 0");
				});
	}

	@Test
	void rejectsStockOutThatExceedsAvailableStock() {
		StringBuilder csv = new StringBuilder("sku,date,demand_qty,stock_in_qty,stock_out_qty\n");
		csv.append("SKU-1,2023-01-01,10,10,5\n");
		csv.append("SKU-1,2023-02-01,10,0,10\n");
		for (int i = 2; i < 12; i++) {
			csv.append("SKU-1,").append(START.plusMonths(i)).append(",10,5,5\n");
		}

		assertThatThrownBy(() -> DemandCsvParser.parse(csv.toString()))
				.isInstanceOfSatisfying(CsvImportException.class, ex -> {
					assertThat(ex.getErrors().get("SKU SKU-1"))
							.contains("stock_out_qty exceeds available stock for 2023-02-01");
				});
	}

	private static String monthlyCsv(int months, IntFunction<Integer> demand) {
		return monthlyCsv(months, demand, "Product", "Beverages", "Acme", "10.00", "2");
	}

	private static String monthlyCsv(int months, IntFunction<Integer> demand, String productName, String category,
			String supplier, String unitPrice, String minimumStock) {
		StringBuilder csv = new StringBuilder(
				"sku,date,demand_qty,product_name,category,unit_price,supplier,minimum_stock_level\n");
		for (int i = 0; i < months; i++) {
			csv.append("SKU-1,").append(START.plusMonths(i)).append(',').append(demand.apply(i)).append(',')
					.append(quote(productName)).append(',').append(quote(category)).append(',')
					.append(unitPrice).append(',').append(quote(supplier)).append(',').append(minimumStock)
					.append('\n');
		}
		return csv.toString();
	}

	private static String quote(String value) {
		return "\"" + value.replace("\"", "\"\"") + "\"";
	}
}
