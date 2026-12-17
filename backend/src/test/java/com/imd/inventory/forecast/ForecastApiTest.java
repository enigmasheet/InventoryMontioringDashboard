package com.imd.inventory.forecast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.IntFunction;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.supplier.Supplier;
import com.imd.inventory.supplier.SupplierRepository;
import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ForecastApiTest {

	private static final String LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ProductRepository productRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private SupplierRepository supplierRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	private String token;

	@BeforeEach
	void signIn() throws Exception {
		MvcResult result = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(LOGIN_BODY))
				.andExpect(status().isOk())
				.andReturn();
		token = JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8),
				"$.accessToken");
	}

	@Test
	void requiresAuthenticationForImportAndForecast() throws Exception {
		mockMvc.perform(get("/api/forecast"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(multipart("/api/forecast/import")
						.file(csvFile("sku,date,demand_qty\n")))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void importCreatesCatalogRecordsAndForecastReturnsTwelveMonths() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		String alphaSku = "ALPHA-" + suffix;
		String betaSku = "BETA-" + suffix;
		String alphaName = "Alpha Cola " + suffix;
		String betaName = "Beta Water " + suffix;
		String alphaCategory = "Beverages " + suffix;
		String betaCategory = "Snacks " + suffix;
		String alphaSupplier = "Acme " + suffix;
		String csv = new CsvBuilder()
				.addMonthly(alphaSku, LocalDate.of(2023, 1, 1), 24, i -> 10 * (i % 12 + 1), alphaName,
						alphaCategory, "12.50", alphaSupplier, "10")
				.addMonthly(betaSku, LocalDate.of(2023, 1, 1), 24, i -> 50, betaName, betaCategory, "", "", "")
				.build();

		mockMvc.perform(authorizedImport(csv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productsImported").value(2))
				.andExpect(jsonPath("$.productsCreated").value(2))
				.andExpect(jsonPath("$.categoriesCreated").value(2))
				.andExpect(jsonPath("$.suppliersCreated").value(1))
				.andExpect(jsonPath("$.monthlyObservations").value(48))
				.andExpect(jsonPath("$.periodStart").value("2023-01-01"))
				.andExpect(jsonPath("$.periodEnd").value("2024-12-01"))
				.andExpect(jsonPath("$.products[0].sku").value(alphaSku))
				.andExpect(jsonPath("$.products[0].name").value(alphaName))
				.andExpect(jsonPath("$.products[0].category").value(alphaCategory))
				.andExpect(jsonPath("$.products[0].supplier").value(alphaSupplier))
				.andExpect(jsonPath("$.products[0].created").value(true))
				.andExpect(jsonPath("$.products[0].historyMonths").value(24))
				.andExpect(jsonPath("$.products[0].totalDemand").value(1560))
				.andExpect(jsonPath("$.products[0].periodStart").value("2023-01-01"))
				.andExpect(jsonPath("$.products[0].periodEnd").value("2024-12-01"))
				.andExpect(jsonPath("$.products[1].sku").value(betaSku))
				.andExpect(jsonPath("$.products[1].category").value(betaCategory))
				.andExpect(jsonPath("$.products[1].supplier").doesNotExist())
				.andExpect(jsonPath("$.products[1].historyMonths").value(24))
				.andExpect(jsonPath("$.products[1].totalDemand").value(1200));

		Product alpha = productRepository.findBySkuIgnoreCase(alphaSku).orElseThrow();
		assertThat(alpha.getName()).isEqualTo(alphaName);
		assertThat(alpha.getCategory().getName()).isEqualTo(alphaCategory);
		assertThat(alpha.getSupplier().getName()).isEqualTo(alphaSupplier);
		assertThat(alpha.getUnitPrice()).isEqualByComparingTo("12.50");
		assertThat(alpha.getMinimumStockLevel()).isEqualTo(10);
		assertThat(alpha.getQuantityOnHand()).isZero();
		Product beta = productRepository.findBySkuIgnoreCase(betaSku).orElseThrow();
		assertThat(beta.getSupplier()).isNull();
		assertThat(beta.getUnitPrice()).isEqualByComparingTo(BigDecimal.ZERO);
		assertThat(beta.getMinimumStockLevel()).isZero();
		assertThat(countHistory(alphaSku)).isEqualTo(24);

		MvcResult forecastResult = mockMvc.perform(authorized(get("/api/forecast")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.forecastMonths").value(12))
				.andReturn();
		String forecastBody = forecastResult.getResponse().getContentAsString(StandardCharsets.UTF_8);
		Map<String, Object> alphaForecast = findProduct(forecastBody, alphaSku);
		assertThat(alphaForecast.get("name")).isEqualTo(alphaName);
		assertThat(alphaForecast.get("category")).isEqualTo(alphaCategory);
		assertThat(alphaForecast.get("supplier")).isEqualTo(alphaSupplier);
		assertThat(alphaForecast.get("model")).isEqualTo("SEASONAL_TREND");
		assertThat(alphaForecast.get("historyMonths")).isEqualTo(24);
		assertThat(alphaForecast.get("historyStart")).isEqualTo("2023-01-01");
		assertThat(alphaForecast.get("historyEnd")).isEqualTo("2024-12-01");
		assertThat(alphaForecast.get("averageMonthlyDemand")).isEqualTo(65);
		assertThat(alphaForecast.get("forecastTotal")).isEqualTo(780);
		List<Map<String, Object>> history = listOf(alphaForecast.get("history"));
		assertThat(history).hasSize(24);
		assertThat(history.get(0)).containsEntry("period", "2023-01-01").containsEntry("demandQuantity", 10);
		assertThat(history.get(23)).containsEntry("period", "2024-12-01").containsEntry("demandQuantity", 120);
		List<Map<String, Object>> forecast = listOf(alphaForecast.get("forecast"));
		assertThat(forecast).hasSize(12);
		assertThat(forecast.get(0)).containsEntry("period", "2025-01-01").containsEntry("forecastQuantity", 10);
		assertThat(forecast.get(11)).containsEntry("period", "2025-12-01").containsEntry("forecastQuantity", 120);

		Map<String, Object> betaForecast = findProduct(forecastBody, betaSku);
		assertThat(betaForecast.get("model")).isEqualTo("SEASONAL_TREND");
		assertThat(betaForecast.get("averageMonthlyDemand")).isEqualTo(50);
		assertThat(betaForecast.get("forecastTotal")).isEqualTo(600);
		assertThat(listOf(betaForecast.get("forecast"))).allSatisfy(
				point -> assertThat(point.get("forecastQuantity")).isEqualTo(50));

		MvcResult sixMonths = mockMvc.perform(authorized(get("/api/forecast").param("months", "6")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.forecastMonths").value(6))
				.andReturn();
		Map<String, Object> alphaSix = findProduct(
				sixMonths.getResponse().getContentAsString(StandardCharsets.UTF_8), alphaSku);
		List<Map<String, Object>> sixForecast = listOf(alphaSix.get("forecast"));
		assertThat(sixForecast).hasSize(6);
		assertThat(sixForecast.get(5)).containsEntry("period", "2025-06-01").containsEntry("forecastQuantity", 60);
		assertThat(alphaSix.get("forecastTotal")).isEqualTo(210);
	}

	@Test
	void importAppliesDefaultsForMissingOptionalProductMetadata() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		String sku = "DEFAULTS-" + suffix;
		String csv = new CsvBuilder()
				.addMonthly(sku, LocalDate.of(2023, 1, 1), 12, i -> 10, "", "", "", "", "")
				.build();

		mockMvc.perform(authorizedImport(csv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.products[0].name").value(sku))
				.andExpect(jsonPath("$.products[0].category").value("Uncategorized"))
				.andExpect(jsonPath("$.products[0].supplier").doesNotExist());

		Product product = productRepository.findBySkuIgnoreCase(sku).orElseThrow();
		assertThat(product.getName()).isEqualTo(sku);
		assertThat(product.getCategory().getName()).isEqualTo("Uncategorized");
		assertThat(product.getSupplier()).isNull();
		assertThat(product.getUnitPrice()).isEqualByComparingTo(BigDecimal.ZERO);
		assertThat(product.getMinimumStockLevel()).isZero();
	}

	@Test
	void reimportReplacesHistoryAndLinksExistingProductCaseInsensitively() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		String storedSku = "LEGACY-" + suffix;
		String categoryName = "Legacy Cat " + suffix;
		String supplierName = "Legacy Sup " + suffix;
		Category category = categoryRepository.saveAndFlush(new Category(categoryName, null));
		Supplier supplier = supplierRepository.saveAndFlush(new Supplier(supplierName, null, null, null, null));
		Product existing = new Product(storedSku, "Keep Me " + suffix, null, category, supplier,
				new BigDecimal("9.99"), 7, 3);
		existing = productRepository.saveAndFlush(existing);

		String firstCsv = new CsvBuilder()
				.addMonthly(storedSku.toLowerCase(), LocalDate.of(2022, 1, 1), 12, i -> 10, "Different Name",
						"New Cat " + suffix, "99.99", "New Sup " + suffix, "99")
				.build();

		mockMvc.perform(authorizedImport(firstCsv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productsImported").value(1))
				.andExpect(jsonPath("$.productsCreated").value(0))
				.andExpect(jsonPath("$.categoriesCreated").value(0))
				.andExpect(jsonPath("$.suppliersCreated").value(0))
				.andExpect(jsonPath("$.monthlyObservations").value(12))
				.andExpect(jsonPath("$.products[0].sku").value(storedSku))
				.andExpect(jsonPath("$.products[0].name").value("Keep Me " + suffix))
				.andExpect(jsonPath("$.products[0].category").value(categoryName))
				.andExpect(jsonPath("$.products[0].supplier").value(supplierName))
				.andExpect(jsonPath("$.products[0].created").value(false));

		Product reloaded = productRepository.findBySkuIgnoreCase(storedSku).orElseThrow();
		assertThat(reloaded.getId()).isEqualTo(existing.getId());
		assertThat(reloaded.getName()).isEqualTo("Keep Me " + suffix);
		assertThat(reloaded.getCategory().getId()).isEqualTo(category.getId());
		assertThat(reloaded.getSupplier().getId()).isEqualTo(supplier.getId());
		assertThat(reloaded.getUnitPrice()).isEqualByComparingTo("9.99");
		assertThat(reloaded.getMinimumStockLevel()).isEqualTo(3);
		assertThat(reloaded.getQuantityOnHand()).isEqualTo(7);
		assertThat(categoryRepository.existsByNameIgnoreCase("New Cat " + suffix)).isFalse();
		assertThat(supplierRepository.existsByNameIgnoreCase("New Sup " + suffix)).isFalse();
		assertThat(countHistory(storedSku)).isEqualTo(12);
		assertThat(countProducts(storedSku)).isEqualTo(1);

		String secondCsv = new CsvBuilder()
				.addMonthly(storedSku.toLowerCase(), LocalDate.of(2023, 1, 1), 14, i -> 20, "", "", "", "", "")
				.build();
		mockMvc.perform(authorizedImport(secondCsv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productsCreated").value(0))
				.andExpect(jsonPath("$.monthlyObservations").value(14))
				.andExpect(jsonPath("$.periodStart").value("2023-01-01"))
				.andExpect(jsonPath("$.periodEnd").value("2024-02-01"));

		assertThat(countHistory(storedSku)).isEqualTo(14);
		Integer oldPeriodRows = jdbcTemplate.queryForObject("""
				select count(*) from demand_history h
				join products p on p.id = h.product_id
				where lower(p.sku) = ? and h.period_start = ?
				""", Integer.class, storedSku.toLowerCase(), LocalDate.of(2022, 1, 1));
		assertThat(oldPeriodRows).isZero();

		MvcResult forecastResult = mockMvc.perform(authorized(get("/api/forecast")))
				.andExpect(status().isOk())
				.andReturn();
		Map<String, Object> forecast = findProduct(
				forecastResult.getResponse().getContentAsString(StandardCharsets.UTF_8), storedSku);
		assertThat(forecast.get("model")).isEqualTo("MOVING_AVERAGE");
		assertThat(forecast.get("historyMonths")).isEqualTo(14);
		assertThat(forecast.get("historyStart")).isEqualTo("2023-01-01");
		assertThat(forecast.get("historyEnd")).isEqualTo("2024-02-01");
		assertThat(forecast.get("averageMonthlyDemand")).isEqualTo(20);
		assertThat(forecast.get("forecastTotal")).isEqualTo(240);
		assertThat(listOf(forecast.get("forecast"))).allSatisfy(
				point -> assertThat(point.get("forecastQuantity")).isEqualTo(20));
	}

	@Test
	void invalidRowsReturnLineErrorsAndWriteNothing() throws Exception {
		String sku = "INVALID-" + UUID.randomUUID().toString().substring(0, 8);
		String csv = "sku,date,demand_qty\n"
				+ sku + ",2023-01-01,10\n"
				+ sku + ",2023-02-01,-5\n"
				+ sku + ",not-a-date,5\n";

		MvcResult result = mockMvc.perform(authorizedImport(csv))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Validation failed"))
				.andReturn();
		Map<String, Object> errors = errorsOf(result);
		assertThat(errors.keySet()).contains("line 3", "line 4");
		assertThat(String.valueOf(errors.get("line 3"))).contains("demand_qty must be a whole number");
		assertThat(String.valueOf(errors.get("line 4")))
				.contains("date must be a valid date in YYYY-MM-DD format");
		assertThat(countProducts(sku)).isZero();
		assertThat(countHistory(sku)).isZero();

		String missingHeader = "sku,date\n" + sku + ",2023-01-01\n";
		MvcResult headerResult = mockMvc.perform(authorizedImport(missingHeader))
				.andExpect(status().isBadRequest())
				.andReturn();
		assertThat(String.valueOf(errorsOf(headerResult).get("header"))).contains("demand_qty");
	}

	@Test
	void rejectsShortAndNonConsecutiveSeries() throws Exception {
		String shortSku = "SHORT-" + UUID.randomUUID().toString().substring(0, 8);
		String shortCsv = new CsvBuilder()
				.addMonthly(shortSku, LocalDate.of(2023, 1, 1), 5, i -> 10, "", "", "", "", "")
				.build();
		MvcResult shortResult = mockMvc.perform(authorizedImport(shortCsv))
				.andExpect(status().isBadRequest())
				.andReturn();
		assertThat(String.valueOf(errorsOf(shortResult).get("SKU " + shortSku)))
				.contains("at least 12 consecutive months (found 5)");
		assertThat(countProducts(shortSku)).isZero();

		String gapSku = "GAP-" + UUID.randomUUID().toString().substring(0, 8);
		CsvBuilder gapCsv = new CsvBuilder();
		LocalDate start = LocalDate.of(2023, 1, 1);
		for (int i = 0; i < 13; i++) {
			if (i == 5) {
				continue;
			}
			gapCsv.addMonthly(gapSku, start.plusMonths(i), 1, ignored -> 10, "", "", "", "", "");
		}
		MvcResult gapResult = mockMvc.perform(authorizedImport(gapCsv.build()))
				.andExpect(status().isBadRequest())
				.andReturn();
		assertThat(String.valueOf(errorsOf(gapResult).get("SKU " + gapSku))).contains("gap after 2023-05-01");
		assertThat(countProducts(gapSku)).isZero();
	}

	@Test
	void rejectsMissingPartAndNonUtf8File() throws Exception {
		mockMvc.perform(multipart("/api/forecast/import")
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"))
				.andExpect(jsonPath("$.detail").value(
						"The request must be multipart/form-data with a 'file' part"));

		MvcResult invalidUtf8 = mockMvc.perform(multipart("/api/forecast/import")
						.file(new MockMultipartFile("file", "demand.csv", "text/csv",
								new byte[] { (byte) 0xFF, (byte) 0xFE, 0x00 }))
						.header("Authorization", "Bearer " + token))
				.andExpect(status().isBadRequest())
				.andReturn();
		assertThat(String.valueOf(errorsOf(invalidUtf8).get("file"))).contains("UTF-8");
	}

	@Test
	void rejectsOutOfRangeForecastMonthsAndNonNumericParam() throws Exception {
		MvcResult outOfRange = mockMvc.perform(authorized(get("/api/forecast").param("months", "0")))
				.andExpect(status().isBadRequest())
				.andReturn();
		assertThat(String.valueOf(errorsOf(outOfRange).get("months"))).contains("between 1 and 24");

		mockMvc.perform(authorized(get("/api/forecast").param("months", "abc")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"))
				.andExpect(jsonPath("$.detail").value("Parameter 'months' has an invalid value"));
	}

	@Test
	void forecastWithoutAnyHistoryReturnsEmptyArray() throws Exception {
		mockMvc.perform(authorized(get("/api/forecast")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.forecastMonths").value(12))
				.andExpect(jsonPath("$.granularity").value("MONTHLY"))
				.andExpect(jsonPath("$.products").isArray());
	}

	@Test
	void aggregatesForecastByGranularityAndExposesHoldoutBacktest() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		String alphaSku = "GRAN-" + suffix;
		String betaSku = "FLAT-" + suffix;
		String csv = new CsvBuilder()
				.addMonthly(alphaSku, LocalDate.of(2023, 1, 1), 24, i -> 10 * (i % 12 + 1), "Alpha " + suffix,
						"Beverages", "12.50", "Acme", "10")
				.addMonthly(betaSku, LocalDate.of(2023, 1, 1), 24, i -> 50, "Beta " + suffix, "Snacks", "",
						"", "")
				.build();
		mockMvc.perform(authorizedImport(csv)).andExpect(status().isOk());

		MvcResult quarterlyResult = mockMvc.perform(authorized(get("/api/forecast")
						.param("months", "6")
						.param("granularity", "QUARTERLY")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.forecastMonths").value(6))
				.andExpect(jsonPath("$.granularity").value("QUARTERLY"))
				.andReturn();
		String quarterlyBody = quarterlyResult.getResponse().getContentAsString(StandardCharsets.UTF_8);
		Map<String, Object> alphaQuarterly = findProduct(quarterlyBody, alphaSku);
		List<Map<String, Object>> quarterlyHistory = listOf(alphaQuarterly.get("history"));
		assertThat(quarterlyHistory).hasSize(8);
		assertThat(quarterlyHistory.get(0)).containsEntry("period", "2023-01-01")
				.containsEntry("demandQuantity", 60);
		assertThat(quarterlyHistory.get(7)).containsEntry("period", "2024-10-01")
				.containsEntry("demandQuantity", 330);
		assertThat(listOf(alphaQuarterly.get("forecast"))).containsExactly(
				Map.of("period", "2025-01-01", "forecastQuantity", 60),
				Map.of("period", "2025-04-01", "forecastQuantity", 150));
		assertThat(alphaQuarterly.get("forecastTotal")).isEqualTo(210);
		assertThat(((Number) alphaQuarterly.get("backtestMae")).doubleValue()).isEqualTo(45.0);
		assertThat(((Number) alphaQuarterly.get("backtestMape")).doubleValue()).isEqualTo(40.58);
		assertThat(alphaQuarterly.get("backtestHoldoutMonths")).isEqualTo(3);

		Map<String, Object> betaQuarterly = findProduct(quarterlyBody, betaSku);
		assertThat(((Number) betaQuarterly.get("backtestMae")).doubleValue()).isEqualTo(0.0);
		assertThat(((Number) betaQuarterly.get("backtestMape")).doubleValue()).isEqualTo(0.0);
		assertThat(listOf(betaQuarterly.get("forecast"))).containsExactly(
				Map.of("period", "2025-01-01", "forecastQuantity", 150),
				Map.of("period", "2025-04-01", "forecastQuantity", 150));

		MvcResult yearlyResult = mockMvc.perform(authorized(get("/api/forecast")
						.param("months", "12")
						.param("granularity", "yearly")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.granularity").value("YEARLY"))
				.andReturn();
		Map<String, Object> alphaYearly = findProduct(
				yearlyResult.getResponse().getContentAsString(StandardCharsets.UTF_8), alphaSku);
		assertThat(listOf(alphaYearly.get("history"))).containsExactly(
				Map.of("period", "2023-01-01", "demandQuantity", 780),
				Map.of("period", "2024-01-01", "demandQuantity", 780));
		assertThat(listOf(alphaYearly.get("forecast")))
				.containsExactly(Map.of("period", "2025-01-01", "forecastQuantity", 780));
		assertThat(alphaYearly.get("forecastTotal")).isEqualTo(780);

		MvcResult weeklyResult = mockMvc.perform(authorized(get("/api/forecast")
						.param("months", "6")
						.param("granularity", "WEEKLY")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.granularity").value("WEEKLY"))
				.andReturn();
		Map<String, Object> alphaWeekly = findProduct(
				weeklyResult.getResponse().getContentAsString(StandardCharsets.UTF_8), alphaSku);
		List<Map<String, Object>> weeklyHistory = listOf(alphaWeekly.get("history"));
		List<Map<String, Object>> weeklyForecast = listOf(alphaWeekly.get("forecast"));
		assertThat(weeklyHistory).isNotEmpty().allSatisfy(point -> {
			assertThat(LocalDate.parse(String.valueOf(point.get("period"))).getDayOfWeek())
					.isEqualTo(java.time.DayOfWeek.MONDAY);
			assertThat(point.get("demandQuantity")).isInstanceOf(Number.class);
		});
		assertThat(weeklyForecast).isNotEmpty().allSatisfy(point -> {
			assertThat(LocalDate.parse(String.valueOf(point.get("period"))).getDayOfWeek())
					.isEqualTo(java.time.DayOfWeek.MONDAY);
			assertThat(point.get("forecastQuantity")).isInstanceOf(Number.class);
		});
		long historyTotal = weeklyHistory.stream()
				.mapToLong(point -> ((Number) point.get("demandQuantity")).longValue())
				.sum();
		long forecastTotal = weeklyForecast.stream()
				.mapToLong(point -> ((Number) point.get("forecastQuantity")).longValue())
				.sum();
		assertThat(historyTotal).isEqualTo(1560);
		assertThat(forecastTotal).isEqualTo(210);
		assertThat(alphaWeekly.get("forecastTotal")).isEqualTo(210);
		assertThat(weeklyHistory.get(0).get("period")).isEqualTo("2022-12-26");

		MvcResult monthlyResult = mockMvc.perform(authorized(get("/api/forecast")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.granularity").value("MONTHLY"))
				.andReturn();
		Map<String, Object> alphaMonthly = findProduct(
				monthlyResult.getResponse().getContentAsString(StandardCharsets.UTF_8), alphaSku);
		assertThat(listOf(alphaMonthly.get("history"))).hasSize(24);
		assertThat(listOf(alphaMonthly.get("forecast"))).hasSize(12);
		assertThat(alphaMonthly.get("backtestHoldoutMonths")).isEqualTo(3);
	}

	@Test
	void rejectsInvalidForecastGranularity() throws Exception {
		MvcResult result = mockMvc.perform(authorized(get("/api/forecast")
						.param("granularity", "DAILY")))
				.andExpect(status().isBadRequest())
				.andReturn();

		assertThat(String.valueOf(errorsOf(result).get("granularity")))
				.contains("WEEKLY, MONTHLY, QUARTERLY, or YEARLY");
	}

	@Test
	void importSeedsStockLedgerAndPopulatesAnalyticsForNewProducts() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		String healthySku = "SEED-A-" + suffix;
		String dormantSku = "SEED-B-" + suffix;
		String outSku = "SEED-C-" + suffix;
		String category = "Seed Cat " + suffix;
		LocalDate start = LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1).minusMonths(11);
		String csv = STOCK_CSV_HEADER
				+ stockCsvBody(healthySku, "Healthy Seed", category, "2.00", "10", start,
						i -> i == 0 ? 60 : 10, i -> 10)
				+ stockCsvBody(dormantSku, "Dormant Seed", category, "5.00", "10", start,
						i -> i == 0 ? 30 : 0, i -> 0)
				+ stockCsvBody(outSku, "Out Seed", category, "1.00", "5", start, i -> 10, i -> 10);

		mockMvc.perform(authorizedImport(csv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productsCreated").value(3))
				.andExpect(jsonPath("$.stockSkusSeeded").value(3))
				.andExpect(jsonPath("$.stockMovementsCreated").value(49))
				.andExpect(jsonPath("$.lowStockProducts").value(1))
				.andExpect(jsonPath("$.outOfStockProducts").value(1));

		assertThat(productRepository.findBySkuIgnoreCase(healthySku).orElseThrow().getQuantityOnHand()).isEqualTo(50);
		assertThat(productRepository.findBySkuIgnoreCase(dormantSku).orElseThrow().getQuantityOnHand()).isEqualTo(30);
		assertThat(productRepository.findBySkuIgnoreCase(outSku).orElseThrow().getQuantityOnHand()).isZero();

		assertThat(countStockTransactions(healthySku, "STOCK_IN")).isEqualTo(12);
		assertThat(countStockTransactions(healthySku, "STOCK_OUT")).isEqualTo(12);
		assertThat(countStockTransactions(dormantSku, "STOCK_IN")).isEqualTo(1);
		assertThat(countStockTransactions(dormantSku, "STOCK_OUT")).isZero();
		assertThat(countStockTransactions(outSku, "STOCK_OUT")).isEqualTo(12);

		Instant expectedIn = start.atStartOfDay(ZoneOffset.UTC).plus(Duration.ofHours(8)).toInstant();
		Instant expectedOut = start.plusDays(14).atStartOfDay(ZoneOffset.UTC)
				.plus(Duration.ofHours(9)).toInstant();
		assertThat(countStockTransactionsAt(healthySku, Timestamp.from(expectedIn))).isEqualTo(1);
		assertThat(countStockTransactionsAt(healthySku, Timestamp.from(expectedOut))).isEqualTo(1);

		mockMvc.perform(authorized(get("/api/analytics/inventory").param("window", "30")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.inventory.skuCount").value(3))
				.andExpect(jsonPath("$.inventory.unitsOnHand").value(80))
				.andExpect(jsonPath("$.inventory.stockValue").value(250.0))
				.andExpect(jsonPath("$.inventory.lowStockCount").value(1))
				.andExpect(jsonPath("$.inventory.outOfStockCount").value(1))
				.andExpect(jsonPath("$.movement.unitsOut").value(org.hamcrest.Matchers.greaterThanOrEqualTo(20)))
				.andExpect(jsonPath("$.movement.daysOfCover").isNumber())
				.andExpect(jsonPath("$.abc[0].skuCount").value(2))
				.andExpect(jsonPath("$.abc[2].skuCount").value(1))
				.andExpect(jsonPath("$.dormantStock.skuCount").value(1))
				.andExpect(jsonPath("$.dormantStock.topProducts[0].sku").value(dormantSku))
				.andExpect(jsonPath("$.topValueProducts[0].sku").value(dormantSku))
				.andExpect(jsonPath("$.topOutboundProducts[0].sku").value(healthySku))
				.andExpect(jsonPath("$.categoryConcentration[0].categoryName").value(category));
	}

	@Test
	void reimportDoesNotDuplicateStockMovementsAndKeepsExistingStock() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		String legacySku = "SEED-LEGACY-" + suffix;
		String stockedSku = "SEED-STOCKED-" + suffix;
		LocalDate start = LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1).minusMonths(11);

		Product legacy = productRepository.saveAndFlush(new Product(legacySku, "Legacy Empty", null,
				categoryRepository.saveAndFlush(new Category("Seed Legacy " + suffix, null)), null,
				new BigDecimal("4.00"), 0, 5));
		Product stocked = productRepository.saveAndFlush(new Product(stockedSku, "Already Stocked", null,
				categoryRepository.saveAndFlush(new Category("Seed Stocked " + suffix, null)), null,
				new BigDecimal("4.00"), 7, 5));

		String legacyCsv = stockCsv(legacySku, "Legacy Empty", "Ignored Cat", "99.00", "5", start,
				i -> i == 0 ? 40 : 10, i -> 10);
		mockMvc.perform(authorizedImport(legacyCsv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productsCreated").value(0))
				.andExpect(jsonPath("$.stockSkusSeeded").value(1))
				.andExpect(jsonPath("$.stockMovementsCreated").value(24));

		Product seededLegacy = productRepository.findBySkuIgnoreCase(legacySku).orElseThrow();
		assertThat(seededLegacy.getId()).isEqualTo(legacy.getId());
		assertThat(seededLegacy.getName()).isEqualTo("Legacy Empty");
		assertThat(seededLegacy.getQuantityOnHand()).isEqualTo(30);
		assertThat(countStockTransactions(legacySku, "STOCK_OUT")).isEqualTo(12);

		mockMvc.perform(authorizedImport(legacyCsv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stockSkusSeeded").value(0))
				.andExpect(jsonPath("$.stockMovementsCreated").value(0))
				.andExpect(jsonPath("$.monthlyObservations").value(12));
		assertThat(productRepository.findBySkuIgnoreCase(legacySku).orElseThrow().getQuantityOnHand()).isEqualTo(30);
		assertThat(countStockTransactions(legacySku, "STOCK_IN")).isEqualTo(12);
		assertThat(countStockTransactions(legacySku, "STOCK_OUT")).isEqualTo(12);

		String stockedCsv = stockCsv(stockedSku, "Already Stocked", "Ignored Cat", "99.00", "5", start,
				i -> 50, i -> 10);
		mockMvc.perform(authorizedImport(stockedCsv))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stockSkusSeeded").value(0))
				.andExpect(jsonPath("$.stockMovementsCreated").value(0));
		Product unchanged = productRepository.findBySkuIgnoreCase(stockedSku).orElseThrow();
		assertThat(unchanged.getId()).isEqualTo(stocked.getId());
		assertThat(unchanged.getQuantityOnHand()).isEqualTo(7);
		assertThat(countStockTransactions(stockedSku, "STOCK_IN")).isZero();
		assertThat(countStockTransactions(stockedSku, "STOCK_OUT")).isZero();
	}

	private static final String STOCK_CSV_HEADER = "sku,date,demand_qty,product_name,category,unit_price,supplier,"
			+ "minimum_stock_level,stock_in_qty,stock_out_qty\n";

	private static String stockCsv(String sku, String name, String category, String unitPrice, String minimumStock,
			LocalDate start, IntFunction<Integer> stockIn, IntFunction<Integer> stockOut) {
		return STOCK_CSV_HEADER + stockCsvBody(sku, name, category, unitPrice, minimumStock, start, stockIn,
				stockOut);
	}

	private static String stockCsvBody(String sku, String name, String category, String unitPrice,
			String minimumStock, LocalDate start, IntFunction<Integer> stockIn, IntFunction<Integer> stockOut) {
		StringBuilder csv = new StringBuilder();
		for (int i = 0; i < 12; i++) {
			csv.append(sku).append(',').append(start.plusMonths(i)).append(',').append(10 + i).append(',')
					.append(csvCell(name)).append(',').append(csvCell(category)).append(',').append(unitPrice)
					.append(",Seed Supplier,").append(minimumStock).append(',').append(stockIn.apply(i)).append(',')
					.append(stockOut.apply(i)).append('\n');
		}
		return csv.toString();
	}

	private long countStockTransactions(String sku, String type) {
		Long count = jdbcTemplate.queryForObject("""
				select count(*) from stock_transactions t
				join products p on p.id = t.product_id
				where lower(p.sku) = ? and t.type = ?
				""", Long.class, sku.toLowerCase(), type);
		return count == null ? 0 : count;
	}

	private long countStockTransactionsAt(String sku, Timestamp createdAt) {
		Long count = jdbcTemplate.queryForObject("""
				select count(*) from stock_transactions t
				join products p on p.id = t.product_id
				where lower(p.sku) = ? and t.created_at = ?
				""", Long.class, sku.toLowerCase(), createdAt);
		return count == null ? 0 : count;
	}

	private MockMultipartHttpServletRequestBuilder authorizedImport(String csv) {
		return multipart("/api/forecast/import")
				.file(csvFile(csv))
				.header("Authorization", "Bearer " + token);
	}

	private static MockMultipartFile csvFile(String csv) {
		return new MockMultipartFile("file", "demand-history.csv", "text/csv",
				csv.getBytes(StandardCharsets.UTF_8));
	}

	private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder request) {
		return request.header("Authorization", "Bearer " + token);
	}

	private long countProducts(String sku) {
		Long count = jdbcTemplate.queryForObject("select count(*) from products where lower(sku) = ?", Long.class,
				sku.toLowerCase());
		return count == null ? 0 : count;
	}

	private long countHistory(String sku) {
		Long count = jdbcTemplate.queryForObject("""
				select count(*) from demand_history h
				join products p on p.id = h.product_id
				where lower(p.sku) = ?
				""", Long.class, sku.toLowerCase());
		return count == null ? 0 : count;
	}

	private static Map<String, Object> errorsOf(MvcResult result) throws Exception {
		return JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.errors");
	}

	private static Map<String, Object> findProduct(String body, String sku) {
		List<Map<String, Object>> matches = JsonPath.read(body,
				"$.products[?(@.sku == '" + sku + "')]");
		assertThat(matches).as("forecast for SKU %s", sku).hasSize(1);
		return matches.get(0);
	}

	@SuppressWarnings("unchecked")
	private static List<Map<String, Object>> listOf(Object value) {
		return (List<Map<String, Object>>) value;
	}

	private static String csvCell(String value) {
		if (value == null || value.isEmpty()) {
			return "";
		}
		return "\"" + value.replace("\"", "\"\"") + "\"";
	}

	private final class CsvBuilder {

		private final StringBuilder csv = new StringBuilder(
				"sku,date,demand_qty,product_name,category,unit_price,supplier,minimum_stock_level\n");

		CsvBuilder addMonthly(String sku, LocalDate start, int months, IntFunction<Integer> demand,
				String productName, String category, String unitPrice, String supplier, String minimumStock) {
			for (int i = 0; i < months; i++) {
				csv.append(csvCell(sku)).append(',').append(start.plusMonths(i)).append(',')
						.append(demand.apply(i)).append(',').append(csvCell(productName)).append(',')
						.append(csvCell(category)).append(',').append(unitPrice).append(',')
						.append(csvCell(supplier)).append(',').append(minimumStock).append('\n');
			}
			return this;
		}

		String build() {
			return csv.toString();
		}
	}
}
