package com.imd.inventory.forecast;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.SortedMap;
import java.util.TreeMap;

/**
 * Parses and validates an uploaded demand history CSV before any database
 * changes are made. Daily rows are aggregated into calendar months; any
 * validation error fails the whole file and is reported with its line number.
 */
final class DemandCsvParser {

	static final int MAX_DATA_ROWS = 10_000;

	static final int MIN_MONTHS_PER_SKU = 12;

	static final String DEFAULT_CATEGORY = "Uncategorized";

	private static final BigDecimal MAX_UNIT_PRICE = new BigDecimal("9999999999.99");

	private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("uuuu-MM-dd")
			.withResolverStyle(ResolverStyle.STRICT);

	private static final Set<String> KNOWN_COLUMNS = Set.of("sku", "date", "demand_qty", "product_name", "category",
			"unit_price", "supplier", "minimum_stock_level", "stock_in_qty", "stock_out_qty");

	private static final List<String> REQUIRED_COLUMNS = List.of("sku", "date", "demand_qty");

	private DemandCsvParser() {
	}

	/** One month's demo inventory seed applied when a new product is created. */
	record StockSeed(int stockIn, int stockOut) {
	}

	/** One SKU's validated, month-aggregated history plus optional metadata. */
	record ParsedProductDemand(String sku, String productName, String categoryName, String supplierName,
			BigDecimal unitPrice, Integer minimumStockLevel, SortedMap<LocalDate, Integer> monthlyDemand,
			SortedMap<LocalDate, StockSeed> stockMovements) {
	}

	record ParsedImport(List<ParsedProductDemand> products) {
	}

	static ParsedImport parse(String csvText) {
		List<CsvReader.CsvRow> rows;
		try {
			rows = CsvReader.parse(csvText);
		} catch (CsvReader.CsvFormatException ex) {
			throw new CsvImportException("The CSV file could not be read",
					Map.of("line " + ex.getLineNumber(), ex.getMessage()));
		}
		if (rows.isEmpty()) {
			throw new CsvImportException("The CSV file is empty", Map.of("header",
					"Add a header row with at least sku, date, and demand_qty"));
		}

		Map<String, String> errors = new LinkedHashMap<>();
		CsvReader.CsvRow headerRow = rows.get(0);
		Map<String, Integer> columns = parseHeader(headerRow.cells(), errors);
		if (!errors.isEmpty()) {
			throw new CsvImportException("The CSV header is invalid", errors);
		}

		int dataRowCount = rows.size() - 1;
		if (dataRowCount == 0) {
			errors.put("file", "The CSV file contains no data rows");
			throw new CsvImportException("The CSV file contains no data rows", errors);
		}
		if (dataRowCount > MAX_DATA_ROWS) {
			errors.put("file", "The CSV file must contain at most " + MAX_DATA_ROWS + " data rows");
			throw new CsvImportException("The CSV file has too many rows", errors);
		}

		Map<String, SkuState> skuStates = new LinkedHashMap<>();
		for (int index = 1; index < rows.size(); index++) {
			CsvReader.CsvRow row = rows.get(index);
			if (row.cells().size() != headerRow.cells().size()) {
				addError(errors, "line " + row.lineNumber(),
						"Expected " + headerRow.cells().size() + " columns but found " + row.cells().size());
				continue;
			}
			parseDataRow(row, columns, skuStates, errors);
		}

		for (SkuState state : skuStates.values()) {
			validateSeries(state, errors);
		}
		if (!errors.isEmpty()) {
			throw new CsvImportException("The CSV file has validation errors", errors);
		}

		List<ParsedProductDemand> products = new ArrayList<>();
		for (SkuState state : skuStates.values()) {
			TreeMap<LocalDate, Integer> monthly = new TreeMap<>();
			for (Map.Entry<LocalDate, Long> entry : state.monthly.entrySet()) {
				monthly.put(entry.getKey(), entry.getValue().intValue());
			}
			TreeMap<LocalDate, StockSeed> stockMovements = new TreeMap<>();
			for (Map.Entry<LocalDate, StockTotals> entry : state.stockMovements.entrySet()) {
				StockTotals totals = entry.getValue();
				if (totals.stockIn > 0 || totals.stockOut > 0) {
					stockMovements.put(entry.getKey(), new StockSeed((int) totals.stockIn, (int) totals.stockOut));
				}
			}
			products.add(new ParsedProductDemand(state.sku, state.productName, state.categoryName, state.supplierName,
					state.unitPrice, state.minimumStockLevel, monthly, stockMovements));
		}
		return new ParsedImport(List.copyOf(products));
	}

	private static Map<String, Integer> parseHeader(List<String> cells, Map<String, String> errors) {
		Map<String, Integer> columns = new LinkedHashMap<>();
		for (int i = 0; i < cells.size(); i++) {
			String name = cells.get(i).trim().toLowerCase(Locale.ROOT);
			if (!KNOWN_COLUMNS.contains(name)) {
				continue;
			}
			if (columns.putIfAbsent(name, i) != null) {
				addError(errors, "header", "Duplicate \"" + name + "\" column");
			}
		}
		List<String> missing = new ArrayList<>();
		for (String required : REQUIRED_COLUMNS) {
			if (!columns.containsKey(required)) {
				missing.add(required);
			}
		}
		if (!missing.isEmpty()) {
			addError(errors, "header", "Missing required column(s): " + String.join(", ", missing));
		}
		return columns;
	}

	private static void parseDataRow(CsvReader.CsvRow row, Map<String, Integer> columns, Map<String, SkuState> skuStates,
			Map<String, String> errors) {
		List<String> issues = new ArrayList<>();
		List<String> cells = row.cells();

		String sku = cell(cells, columns, "sku");
		if (sku.isEmpty()) {
			issues.add("sku is required");
		}
		else if (sku.length() > 40) {
			issues.add("sku must be at most 40 characters");
		}

		LocalDate month = null;
		String rawDate = cell(cells, columns, "date");
		if (rawDate.isEmpty()) {
			issues.add("date is required");
		}
		else {
			try {
				month = LocalDate.parse(rawDate, DATE_FORMAT).withDayOfMonth(1);
			}
			catch (DateTimeParseException ex) {
				issues.add("date must be a valid date in YYYY-MM-DD format");
			}
		}

		Integer demand = null;
		String rawDemand = cell(cells, columns, "demand_qty");
		if (rawDemand.isEmpty()) {
			issues.add("demand_qty is required");
		}
		else {
			demand = parseNonNegativeInt(rawDemand);
			if (demand == null) {
				issues.add("demand_qty must be a whole number greater than or equal to 0");
			}
		}

		String productName = optionalText(cell(cells, columns, "product_name"), "product_name", 120, issues);
		String categoryName = optionalText(cell(cells, columns, "category"), "category", 80, issues);
		String supplierName = optionalText(cell(cells, columns, "supplier"), "supplier", 120, issues);

		BigDecimal unitPrice = null;
		String rawPrice = cell(cells, columns, "unit_price");
		if (!rawPrice.isEmpty()) {
			unitPrice = parseUnitPrice(rawPrice);
			if (unitPrice == null) {
				issues.add("unit_price must be a non-negative number with at most 2 decimal places");
			}
		}

		Integer minimumStock = null;
		String rawMinimum = cell(cells, columns, "minimum_stock_level");
		if (!rawMinimum.isEmpty()) {
			minimumStock = parseNonNegativeInt(rawMinimum);
			if (minimumStock == null) {
				issues.add("minimum_stock_level must be a whole number greater than or equal to 0");
			}
		}

		Integer stockIn = null;
		String rawStockIn = cell(cells, columns, "stock_in_qty");
		if (!rawStockIn.isEmpty()) {
			stockIn = parseNonNegativeInt(rawStockIn);
			if (stockIn == null) {
				issues.add("stock_in_qty must be a whole number greater than or equal to 0");
			}
		}

		Integer stockOut = null;
		String rawStockOut = cell(cells, columns, "stock_out_qty");
		if (!rawStockOut.isEmpty()) {
			stockOut = parseNonNegativeInt(rawStockOut);
			if (stockOut == null) {
				issues.add("stock_out_qty must be a whole number greater than or equal to 0");
			}
		}

		if (!issues.isEmpty()) {
			addError(errors, "line " + row.lineNumber(), String.join("; ", issues));
			return;
		}

		String key = sku.toLowerCase(Locale.ROOT);
		SkuState state = skuStates.computeIfAbsent(key, ignored -> new SkuState(sku));

		if (productName != null) {
			if (state.productName == null) {
				state.productName = productName;
			}
			else if (!state.productName.equalsIgnoreCase(productName)) {
				issues.add("product_name does not match earlier rows for this SKU");
			}
		}
		if (categoryName != null) {
			if (state.categoryName == null) {
				state.categoryName = categoryName;
			}
			else if (!state.categoryName.equalsIgnoreCase(categoryName)) {
				issues.add("category does not match earlier rows for this SKU");
			}
		}
		if (supplierName != null) {
			if (state.supplierName == null) {
				state.supplierName = supplierName;
			}
			else if (!state.supplierName.equalsIgnoreCase(supplierName)) {
				issues.add("supplier does not match earlier rows for this SKU");
			}
		}
		if (unitPrice != null) {
			if (state.unitPrice == null) {
				state.unitPrice = unitPrice;
			}
			else if (state.unitPrice.compareTo(unitPrice) != 0) {
				issues.add("unit_price does not match earlier rows for this SKU");
			}
		}
		if (minimumStock != null) {
			if (state.minimumStockLevel == null) {
				state.minimumStockLevel = minimumStock;
			}
			else if (!state.minimumStockLevel.equals(minimumStock)) {
				issues.add("minimum_stock_level does not match earlier rows for this SKU");
			}
		}

		if (!issues.isEmpty()) {
			addError(errors, "line " + row.lineNumber(), String.join("; ", issues));
			return;
		}

		state.monthly.merge(month, demand.longValue(), Long::sum);
		if (stockIn != null || stockOut != null) {
			StockTotals totals = state.stockMovements.computeIfAbsent(month, ignored -> new StockTotals());
			if (stockIn != null) {
				totals.stockIn += stockIn.longValue();
			}
			if (stockOut != null) {
				totals.stockOut += stockOut.longValue();
			}
		}
	}

	private static void validateSeries(SkuState state, Map<String, String> errors) {
		String key = "SKU " + state.sku;
		int months = state.monthly.size();
		if (months < MIN_MONTHS_PER_SKU) {
			addError(errors, key, "Demand history must cover at least " + MIN_MONTHS_PER_SKU
					+ " consecutive months (found " + months + ")");
		}
		LocalDate previous = null;
		boolean gapReported = false;
		for (LocalDate period : state.monthly.keySet()) {
			if (previous != null && !period.equals(previous.plusMonths(1)) && !gapReported) {
				addError(errors, key, "Demand history has a gap after " + previous + "; months must be consecutive");
				gapReported = true;
			}
			previous = period;
		}
		for (Map.Entry<LocalDate, Long> entry : state.monthly.entrySet()) {
			if (entry.getValue() > Integer.MAX_VALUE) {
				addError(errors, key,
						"Total demand_qty for " + entry.getKey() + " exceeds " + Integer.MAX_VALUE);
			}
		}
		validateStockSeed(state, key, errors);
	}

	private static void validateStockSeed(SkuState state, String key, Map<String, String> errors) {
		if (state.stockMovements.isEmpty()) {
			return;
		}
		long balance = 0;
		for (Map.Entry<LocalDate, StockTotals> entry : state.stockMovements.entrySet()) {
			StockTotals totals = entry.getValue();
			if (totals.stockIn > Integer.MAX_VALUE || totals.stockOut > Integer.MAX_VALUE) {
				addError(errors, key, "Monthly stock movement for " + entry.getKey() + " exceeds "
						+ Integer.MAX_VALUE);
				return;
			}
			balance += totals.stockIn;
			if (balance > Integer.MAX_VALUE) {
				addError(errors, key, "Stock balance for " + entry.getKey() + " exceeds " + Integer.MAX_VALUE);
				return;
			}
			balance -= totals.stockOut;
			if (balance < 0) {
				addError(errors, key, "stock_out_qty exceeds available stock for " + entry.getKey());
				return;
			}
		}
	}

	private static String cell(List<String> cells, Map<String, Integer> columns, String name) {
		Integer index = columns.get(name);
		return index == null ? "" : cells.get(index).trim();
	}

	private static String optionalText(String value, String field, int maxLength, List<String> issues) {
		if (value.isEmpty()) {
			return null;
		}
		if (value.length() > maxLength) {
			issues.add(field + " must be at most " + maxLength + " characters");
			return null;
		}
		return value;
	}

	private static Integer parseNonNegativeInt(String raw) {
		if (!raw.matches("[0-9]+")) {
			return null;
		}
		try {
			int value = Integer.parseInt(raw);
			return value >= 0 ? value : null;
		}
		catch (NumberFormatException ex) {
			return null;
		}
	}

	private static BigDecimal parseUnitPrice(String raw) {
		if (!raw.matches("[0-9]+(\\.[0-9]{1,2})?")) {
			return null;
		}
		BigDecimal value = new BigDecimal(raw);
		return value.compareTo(MAX_UNIT_PRICE) <= 0 ? value : null;
	}

	private static void addError(Map<String, String> errors, String key, String message) {
		errors.merge(key, message, (existing, added) -> existing + "; " + added);
	}

	private static final class SkuState {

		private final String sku;

		private String productName;

		private String categoryName;

		private String supplierName;

		private BigDecimal unitPrice;

		private Integer minimumStockLevel;

		private final TreeMap<LocalDate, Long> monthly = new TreeMap<>();

		private final TreeMap<LocalDate, StockTotals> stockMovements = new TreeMap<>();

		private SkuState(String sku) {
			this.sku = sku;
		}
	}

	private static final class StockTotals {

		private long stockIn;

		private long stockOut;
	}
}
