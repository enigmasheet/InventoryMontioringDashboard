package com.imd.inventory.forecast;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.common.web.BusinessValidationException;
import com.imd.inventory.notification.AlertNotificationWriter;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.stock.StockTransaction;
import com.imd.inventory.stock.StockTransactionRepository;
import com.imd.inventory.stock.StockTransactionType;
import com.imd.inventory.supplier.Supplier;
import com.imd.inventory.supplier.SupplierRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ForecastService {

	static final int MAX_FORECAST_MONTHS = 24;

	static final int DEFAULT_FORECAST_MONTHS = 12;

	static final int BACKTEST_HOLDOUT_MONTHS = 3;

	private static final String STOCK_SEED_NOTE = "Seeded from demo demand CSV";

	private final DemandHistoryRepository demandHistoryRepository;

	private final ProductRepository productRepository;

	private final CategoryRepository categoryRepository;

	private final SupplierRepository supplierRepository;

	private final StockTransactionRepository stockTransactionRepository;

	private final AlertNotificationWriter alertNotificationWriter;

	public ForecastService(DemandHistoryRepository demandHistoryRepository, ProductRepository productRepository,
			CategoryRepository categoryRepository, SupplierRepository supplierRepository,
			StockTransactionRepository stockTransactionRepository, AlertNotificationWriter alertNotificationWriter) {
		this.demandHistoryRepository = demandHistoryRepository;
		this.productRepository = productRepository;
		this.categoryRepository = categoryRepository;
		this.supplierRepository = supplierRepository;
		this.stockTransactionRepository = stockTransactionRepository;
		this.alertNotificationWriter = alertNotificationWriter;
	}

	/**
	 * Validates the whole CSV before writing, then replaces the stored monthly
	 * history for every SKU in the file inside one transaction. Categories,
	 * suppliers, and products are matched by name/SKU case-insensitively and
	 * created when missing; existing product details are left unchanged. Optional
	 * {@code stock_in_qty}/{@code stock_out_qty} columns seed a backdated stock
	 * ledger for SKUs whose product is new, or exists with zero stock and no
	 * ledger rows, so re-importing never overwrites real stock or duplicates
	 * movements.
	 */
	@Transactional(noRollbackFor = CsvImportException.class)
	public ImportSummaryResponse importCsv(MultipartFile file) {
		if (file == null || file.isEmpty()) {
			throw new CsvImportException("The CSV file is empty",
					Map.of("file", "Choose a non-empty CSV file"));
		}
		DemandCsvParser.ParsedImport parsed = DemandCsvParser.parse(decodeUtf8(readBytes(file)));

		Set<String> lowerSkus = new LinkedHashSet<>();
		for (DemandCsvParser.ParsedProductDemand demand : parsed.products()) {
			lowerSkus.add(demand.sku().toLowerCase(Locale.ROOT));
		}
		Map<String, Product> productsBySku = new HashMap<>();
		for (Product product : productRepository.findAllByLowerSkuIn(lowerSkus)) {
			productsBySku.put(product.getSku().toLowerCase(Locale.ROOT), product);
		}

		Map<String, Category> categoriesByName = new HashMap<>();
		Map<String, Supplier> suppliersByName = new HashMap<>();
		int productsCreated = 0;
		int categoriesCreated = 0;
		int suppliersCreated = 0;
		int stockSkusSeeded = 0;
		int lowStockProducts = 0;
		int outOfStockProducts = 0;
		List<Long> importedProductIds = new ArrayList<>();
		List<DemandHistory> histories = new ArrayList<>();
		List<ImportedProductSummary> productSummaries = new ArrayList<>();
		List<StockTransaction> seededStockTransactions = new ArrayList<>();
		List<Long> seededStockProductIds = new ArrayList<>();
		LocalDate firstPeriod = null;
		LocalDate lastPeriod = null;

		for (DemandCsvParser.ParsedProductDemand demand : parsed.products()) {
			String skuKey = demand.sku().toLowerCase(Locale.ROOT);
			Product product = productsBySku.get(skuKey);
			boolean created = false;
			Category category;
			Supplier supplier;
			if (product == null) {
				String categoryName = demand.categoryName() == null
						? DemandCsvParser.DEFAULT_CATEGORY
						: demand.categoryName();
				String categoryKey = categoryName.toLowerCase(Locale.ROOT);
				category = categoriesByName.get(categoryKey);
				if (category == null) {
					category = categoryRepository.findByNameIgnoreCase(categoryName).orElse(null);
					if (category == null) {
						category = categoryRepository.save(new Category(categoryName, null));
						categoriesCreated++;
					}
					categoriesByName.put(categoryKey, category);
				}

				supplier = null;
				if (demand.supplierName() != null) {
					String supplierName = demand.supplierName();
					String supplierKey = supplierName.toLowerCase(Locale.ROOT);
					supplier = suppliersByName.get(supplierKey);
					if (supplier == null) {
						supplier = supplierRepository.findByNameIgnoreCase(supplierName).orElse(null);
						if (supplier == null) {
							supplier = supplierRepository.save(new Supplier(supplierName, null, null, null, null));
							suppliersCreated++;
						}
						suppliersByName.put(supplierKey, supplier);
					}
				}

				String productName = demand.productName() == null ? demand.sku() : demand.productName();
				BigDecimal unitPrice = demand.unitPrice() == null ? BigDecimal.ZERO : demand.unitPrice();
				int minimumStockLevel = demand.minimumStockLevel() == null ? 0 : demand.minimumStockLevel();
				product = productRepository.save(new Product(demand.sku(), productName, null, category, supplier,
						unitPrice, 0, minimumStockLevel));
				productsBySku.put(skuKey, product);
				productsCreated++;
				created = true;
			}
			else {
				category = product.getCategory();
				supplier = product.getSupplier();
			}

			boolean seedableStock = !demand.stockMovements().isEmpty()
					&& (created || (product.getQuantityOnHand() == 0
							&& !stockTransactionRepository.existsByProductId(product.getId())));
			if (seedableStock) {
				int closingStock = seedStock(product, demand.stockMovements(), seededStockTransactions);
				stockSkusSeeded++;
				seededStockProductIds.add(product.getId());
				if (closingStock <= product.getMinimumStockLevel()) {
					lowStockProducts++;
				}
				if (closingStock == 0) {
					outOfStockProducts++;
				}
			}

			LocalDate productStart = null;
			LocalDate productEnd = null;
			long totalDemand = 0;
			for (Map.Entry<LocalDate, Integer> entry : demand.monthlyDemand().entrySet()) {
				LocalDate period = entry.getKey();
				int quantity = entry.getValue();
				histories.add(new DemandHistory(product, period, quantity));
				totalDemand += quantity;
				if (productStart == null) {
					productStart = period;
				}
				productEnd = period;
				if (firstPeriod == null || period.isBefore(firstPeriod)) {
					firstPeriod = period;
				}
				if (lastPeriod == null || period.isAfter(lastPeriod)) {
					lastPeriod = period;
				}
			}
			importedProductIds.add(product.getId());
			productSummaries.add(new ImportedProductSummary(product.getSku(), product.getName(), category.getName(),
					supplier == null ? null : supplier.getName(), created, demand.monthlyDemand().size(), totalDemand,
					productStart, productEnd));
		}

		demandHistoryRepository.deleteByProductIdIn(importedProductIds);
		demandHistoryRepository.flush();
		demandHistoryRepository.saveAll(histories);
		demandHistoryRepository.flush();
		if (!seededStockTransactions.isEmpty()) {
			stockTransactionRepository.saveAllAndFlush(seededStockTransactions);
			for (Long productId : seededStockProductIds) {
				alertNotificationWriter.sync(productId);
			}
		}

		return new ImportSummaryResponse(parsed.products().size(), productsCreated, categoriesCreated,
				suppliersCreated, histories.size(), firstPeriod, lastPeriod, List.copyOf(productSummaries),
				stockSkusSeeded, seededStockTransactions.size(), lowStockProducts, outOfStockProducts);
	}

	private static int seedStock(Product product, Map<LocalDate, DemandCsvParser.StockSeed> stockMovements,
			List<StockTransaction> transactions) {
		int current = 0;
		for (Map.Entry<LocalDate, DemandCsvParser.StockSeed> entry : stockMovements.entrySet()) {
			Instant periodStart = entry.getKey().atStartOfDay(ZoneOffset.UTC).toInstant();
			DemandCsvParser.StockSeed seed = entry.getValue();
			if (seed.stockIn() > 0) {
				int next = current + seed.stockIn();
				transactions.add(new StockTransaction(product, StockTransactionType.STOCK_IN, seed.stockIn(), current,
						next, STOCK_SEED_NOTE, null, periodStart.plus(Duration.ofHours(8))));
				current = next;
			}
			if (seed.stockOut() > 0) {
				int next = current - seed.stockOut();
				if (next < 0) {
					throw new IllegalStateException("Validated stock seed would make stock negative for "
							+ product.getSku());
				}
				// Mid-month outbound keeps every 30-day analytics window populated
				// regardless of which day of the month the demo is generated.
				transactions.add(new StockTransaction(product, StockTransactionType.STOCK_OUT, seed.stockOut(), current,
						next, STOCK_SEED_NOTE, null, periodStart.plus(Duration.ofDays(14)).plus(Duration.ofHours(9))));
				current = next;
			}
		}
		product.setQuantityOnHand(current);
		return current;
	}

	@Transactional(readOnly = true)
	public ForecastResponse forecast(int months) {
		return forecast(months, ForecastGranularity.MONTHLY.name());
	}

	/**
	 * Forecasts the next {@code months} months with the monthly model, then
	 * aggregates history and forecast into the requested reporting granularity.
	 * Weekly points are day-weighted allocations of monthly totals; all
	 * granularities preserve the total forecast demand.
	 */
	@Transactional(readOnly = true)
	public ForecastResponse forecast(int months, String granularityValue) {
		if (months < 1 || months > MAX_FORECAST_MONTHS) {
			throw new BusinessValidationException("months",
					"months must be between 1 and " + MAX_FORECAST_MONTHS);
		}
		ForecastGranularity granularity;
		try {
			granularity = ForecastGranularity.parse(granularityValue);
		}
		catch (IllegalArgumentException ex) {
			throw new BusinessValidationException("granularity",
					"granularity must be one of WEEKLY, MONTHLY, QUARTERLY, or YEARLY");
		}
		List<DemandHistory> rows = demandHistoryRepository.findAllForForecast();
		Map<Long, ProductSeries> seriesByProduct = new LinkedHashMap<>();
		for (DemandHistory row : rows) {
			Product product = row.getProduct();
			ProductSeries series = seriesByProduct.computeIfAbsent(product.getId(), ignored -> new ProductSeries(product));
			series.periods.add(row.getPeriodStart());
			series.quantities.add(row.getDemandQuantity());
		}

		List<ProductForecastResponse> productForecasts = new ArrayList<>();
		for (ProductSeries series : seriesByProduct.values()) {
			Product product = series.product;
			DemandForecaster.Outcome outcome = DemandForecaster.forecast(series.periods, series.quantities, months);
			int historyMonths = series.periods.size();
			long historyTotal = 0;
			List<Long> monthlyHistoryQuantities = new ArrayList<>(historyMonths);
			for (int i = 0; i < historyMonths; i++) {
				int quantity = series.quantities.get(i);
				historyTotal += quantity;
				monthlyHistoryQuantities.add((long) quantity);
			}
			List<ForecastAggregator.PeriodQuantity> historyBuckets = ForecastAggregator.aggregate(
					series.periods, monthlyHistoryQuantities, granularity);
			List<ForecastAggregator.PeriodQuantity> forecastBuckets = ForecastAggregator.aggregate(
					outcome.periods(), outcome.quantities(), granularity);
			long forecastTotal = forecastBuckets.stream()
					.mapToLong(ForecastAggregator.PeriodQuantity::quantity)
					.sum();
			List<DemandHistoryPointResponse> history = new ArrayList<>(historyBuckets.size());
			for (ForecastAggregator.PeriodQuantity point : historyBuckets) {
				history.add(new DemandHistoryPointResponse(point.period(), point.quantity()));
			}
			List<DemandForecastPointResponse> forecast = new ArrayList<>(forecastBuckets.size());
			for (ForecastAggregator.PeriodQuantity point : forecastBuckets) {
				forecast.add(new DemandForecastPointResponse(point.period(), point.quantity()));
			}
			int holdoutMonths = Math.min(BACKTEST_HOLDOUT_MONTHS, historyMonths - 1);
			DemandForecaster.BacktestOutcome backtest = DemandForecaster.backtest(series.periods,
					series.quantities, holdoutMonths);
			Supplier supplier = product.getSupplier();
			productForecasts.add(new ProductForecastResponse(product.getId(), product.getSku(), product.getName(),
					product.getCategory().getName(), supplier == null ? null : supplier.getName(),
					product.getUnitPrice(), Math.round((double) historyTotal / historyMonths),
					outcome.model().name(), historyMonths, series.periods.get(0),
					series.periods.get(historyMonths - 1), forecastTotal, backtest.mae(), backtest.mape(),
					backtest.holdoutMonths(), List.copyOf(history), List.copyOf(forecast)));
		}
		return new ForecastResponse(months, granularity, List.copyOf(productForecasts));
	}

	private static byte[] readBytes(MultipartFile file) {
		try {
			return file.getBytes();
		}
		catch (IOException ex) {
			throw new CsvImportException("The uploaded file could not be read",
					Map.of("file", "The uploaded CSV file could not be read; try uploading it again"));
		}
	}

	private static String decodeUtf8(byte[] content) {
		try {
			return StandardCharsets.UTF_8.newDecoder()
					.onMalformedInput(CodingErrorAction.REPORT)
					.onUnmappableCharacter(CodingErrorAction.REPORT)
					.decode(ByteBuffer.wrap(content))
					.toString();
		}
		catch (CharacterCodingException ex) {
			throw new CsvImportException("The CSV file is not valid UTF-8",
					Map.of("file", "The CSV file must be UTF-8 encoded"));
		}
	}

	private static final class ProductSeries {

		private final Product product;

		private final List<LocalDate> periods = new ArrayList<>();

		private final List<Integer> quantities = new ArrayList<>();

		private ProductSeries(Product product) {
			this.product = product;
		}
	}
}
