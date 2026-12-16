package com.imd.inventory.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.fail;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.stock.StockMovementService;
import com.imd.inventory.stock.StockMovementRequest;
import com.imd.inventory.stock.StockTransactionRepository;
import com.imd.inventory.stock.StockTransactionType;
import com.imd.inventory.supplier.Supplier;
import com.imd.inventory.supplier.SupplierRepository;
import com.imd.inventory.user.User;
import com.imd.inventory.user.UserRepository;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;

/**
 * Exercises the asynchronous report API end to end. The test is NOT
 * {@code @Transactional}: the job must be committed before the report worker
 * thread can pick it up, so every row is removed explicitly in {@link #cleanUp()}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReportApiTest {

	private static final String LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	private static final Pattern SUMMARY_FILE = Pattern.compile("inventory-summary-\\d{8}-\\d{6}Z\\.csv");

	private static final Pattern MOVEMENTS_FILE = Pattern.compile("stock-movements-\\d{8}-\\d{6}Z\\.csv");

	private static final Pattern LOW_STOCK_FILE = Pattern.compile("low-stock-\\d{8}-\\d{6}Z\\.csv");

	private static final String SUMMARY_HEADER = "SKU,Name,Category,Supplier,Unit Price,Quantity On Hand,"
			+ "Minimum Stock Level,Units Value,Stock Status,Updated At (UTC)";

	private static final String MOVEMENTS_HEADER = "Transaction ID,Created At (UTC),Type,SKU,Product Name,"
			+ "Quantity,Previous On Hand,New On Hand,Note,Performed By";

	private static final String LOW_STOCK_HEADER = "SKU,Name,Category,Supplier,Quantity On Hand,"
			+ "Minimum Stock Level,Shortfall,Stock Status,Unit Price,Restock Value";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ReportJobRepository reportJobRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private SupplierRepository supplierRepository;

	@Autowired
	private ProductRepository productRepository;

	@Autowired
	private StockTransactionRepository stockTransactionRepository;

	@Autowired
	private StockMovementService stockMovementService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	@Qualifier("reportExecutor")
	private ExecutorService reportExecutor;

	private final List<Long> productIds = new ArrayList<>();

	private final List<Long> categoryIds = new ArrayList<>();

	private final List<Long> supplierIds = new ArrayList<>();

	private String token;

	@BeforeEach
	void signIn() throws Exception {
		cleanUp();
		MvcResult result = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(LOGIN_BODY))
				.andExpect(status().isOk())
				.andReturn();
		token = JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.accessToken");
	}

	@AfterEach
	void cleanUp() {
		reportJobRepository.deleteAll();
		for (Long productId : productIds) {
			stockTransactionRepository.deleteAll(stockTransactionRepository
					.findByProductIdOrderByCreatedAtDescIdDesc(productId, Pageable.unpaged()).getContent());
			productRepository.deleteById(productId);
		}
		categoryRepository.deleteAllById(categoryIds);
		supplierRepository.deleteAllById(supplierIds);
		productIds.clear();
		categoryIds.clear();
		supplierIds.clear();
	}

	@Test
	void reportEndpointsRequireAuthentication() throws Exception {
		mockMvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON).content("{\"type\":\"LOW_STOCK\"}"))
				.andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/reports")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/reports/1")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/reports/1/download")).andExpect(status().isUnauthorized());
	}

	@Test
	void requestRejectsMissingOrUnknownReportType() throws Exception {
		mockMvc.perform(authorized(post("/api/reports")).contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Validation failed"))
				.andExpect(jsonPath("$.errors.type").value("Report type is required"));

		mockMvc.perform(authorized(post("/api/reports")).contentType(MediaType.APPLICATION_JSON)
						.content("{\"type\":\"MONTHLY_PROFIT\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"))
				.andExpect(jsonPath("$.detail").value("The request body could not be parsed"));
	}

	@Test
	void reportExecutorIsBounded() {
		assertThat(reportExecutor).isInstanceOf(ThreadPoolExecutor.class);
		ThreadPoolExecutor pool = (ThreadPoolExecutor) reportExecutor;
		assertThat(pool.getCorePoolSize()).isEqualTo(2);
		assertThat(pool.getMaximumPoolSize()).isEqualTo(2);
		assertThat(pool.getQueue().remainingCapacity()).isEqualTo(25);
		assertThat(pool.getRejectedExecutionHandler()).isInstanceOf(ThreadPoolExecutor.AbortPolicy.class);
		assertThat(pool.getThreadFactory().newThread(() -> { }).getName()).startsWith("report-worker-");
	}

	@Test
	void asyncReportsCompleteWithCsvDownloadsAndHistory() throws Exception {
		seedInventory();

		// --- Inventory summary ---
		ReportJobResponse summaryJob = requestReport(ReportType.INVENTORY_SUMMARY);
		assertThat(summaryJob.status()).isEqualTo(ReportStatus.PENDING);
		assertThat(summaryJob.requestedBy()).isEqualTo("test-admin");
		assertThat(summaryJob.createdAt()).isNotNull();
		assertThat(summaryJob.createdAt().getNano() % 1000).isZero();
		awaitCompletion(summaryJob.id());
		ReportJobResponse summary = getJob(summaryJob.id());
		assertThat(summary.status()).isEqualTo(ReportStatus.COMPLETED);
		assertThat(summary.fileName()).matches(SUMMARY_FILE);
		assertThat(summary.rowCount()).isEqualTo(4);
		assertThat(summary.requestedBy()).isEqualTo("test-admin");
		assertThat(summary.errorMessage()).isNull();
		assertThat(summary.startedAt()).isNotNull();
		assertThat(summary.completedAt()).isNotNull();
		assertThat(summary.completedAt()).isAfterOrEqualTo(summary.startedAt());
		assertThat(summary.startedAt()).isAfterOrEqualTo(summary.createdAt());

		MvcResult summaryDownload = download(summaryJob.id(), summary.fileName());
		assertThat(summaryDownload.getResponse().getHeader(HttpHeaders.CACHE_CONTROL)).isEqualTo("no-store");
		assertThat(summaryDownload.getResponse().getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
		String[] summaryLines = csvLines(summaryDownload);
		assertThat(summaryLines).hasSize(6);
		assertThat(summaryLines[0]).isEqualTo(SUMMARY_HEADER);
		assertThat(summaryLines[1])
				.startsWith("BEV-COLA,Cola 500 ml,Beverages,Acme Supplies,3.50,10,4,35.00,IN_STOCK,20");
		assertThat(summaryLines[2])
				.startsWith("BEV-JUICE,\"Juice, \"\"Fresh\"\" 1 L\",Beverages,Acme Supplies,1.50,7,2,10.50,IN_STOCK,20");
		assertThat(summaryLines[3]).startsWith("BEV-WATER,Water 1 L,Beverages,,2.00,2,5,4.00,LOW_STOCK,20");
		assertThat(summaryLines[4])
				.startsWith("SNK-BISCUITS,Biscuits 200 g,Snacks,Acme Supplies,4.00,0,5,0.00,OUT_OF_STOCK,20");
		assertThat(summaryLines[5]).isEmpty();

		// --- Stock movements ---
		ReportJobResponse movementsJob = requestReport(ReportType.STOCK_MOVEMENTS);
		awaitCompletion(movementsJob.id());
		ReportJobResponse movements = getJob(movementsJob.id());
		assertThat(movements.status()).isEqualTo(ReportStatus.COMPLETED);
		assertThat(movements.fileName()).matches(MOVEMENTS_FILE);
		assertThat(movements.rowCount()).isEqualTo(2);

		String[] movementLines = csvLines(download(movementsJob.id(), movements.fileName()));
		assertThat(movementLines).hasSize(4);
		assertThat(movementLines[0]).isEqualTo(MOVEMENTS_HEADER);
		assertThat(movementLines[1]).endsWith(
				",STOCK_IN,BEV-COLA,Cola 500 ml,10,0,10,'=SUM(A1:A2),test-admin");
		assertThat(movementLines[1].split(",", 2)[0]).matches("\\d+");
		assertThat(movementLines[2]).endsWith(
				",STOCK_IN,BEV-WATER,Water 1 L,2,0,2,\"Opening \"\"count\"\", day 1\",test-admin");
		assertThat(movementLines[3]).isEmpty();

		// --- Low stock ---
		ReportJobResponse lowStockJob = requestReport(ReportType.LOW_STOCK);
		awaitCompletion(lowStockJob.id());
		ReportJobResponse lowStock = getJob(lowStockJob.id());
		assertThat(lowStock.status()).isEqualTo(ReportStatus.COMPLETED);
		assertThat(lowStock.fileName()).matches(LOW_STOCK_FILE);
		assertThat(lowStock.rowCount()).isEqualTo(2);

		String[] lowStockLines = csvLines(download(lowStockJob.id(), lowStock.fileName()));
		assertThat(lowStockLines).hasSize(4);
		assertThat(lowStockLines[0]).isEqualTo(LOW_STOCK_HEADER);
		assertThat(lowStockLines[1]).isEqualTo(
				"SNK-BISCUITS,Biscuits 200 g,Snacks,Acme Supplies,0,5,5,OUT_OF_STOCK,4.00,20.00");
		assertThat(lowStockLines[2])
				.isEqualTo("BEV-WATER,Water 1 L,Beverages,,2,5,3,LOW_STOCK,2.00,6.00");
		assertThat(lowStockLines[3]).isEmpty();

		// --- History, newest first with pagination ---
		mockMvc.perform(authorized(get("/api/reports").param("size", "2")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.page").value(0))
				.andExpect(jsonPath("$.size").value(2))
				.andExpect(jsonPath("$.totalElements").value(3))
				.andExpect(jsonPath("$.totalPages").value(2))
				.andExpect(jsonPath("$.first").value(true))
				.andExpect(jsonPath("$.last").value(false))
				.andExpect(jsonPath("$.content.length()").value(2))
				.andExpect(jsonPath("$.content[0].id").value(lowStockJob.id()))
				.andExpect(jsonPath("$.content[0].type").value("LOW_STOCK"))
				.andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
				.andExpect(jsonPath("$.content[0].fileName").value(lowStock.fileName()))
				.andExpect(jsonPath("$.content[0].rowCount").value(2))
				.andExpect(jsonPath("$.content[0].requestedBy").value("test-admin"))
				.andExpect(jsonPath("$.content[0].createdAt").isNotEmpty())
				.andExpect(jsonPath("$.content[0].errorMessage").doesNotExist())
				.andExpect(jsonPath("$.content[1].id").value(movementsJob.id()))
				.andExpect(jsonPath("$.content[1].type").value("STOCK_MOVEMENTS"));

		mockMvc.perform(authorized(get("/api/reports").param("size", "2").param("page", "1")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.page").value(1))
				.andExpect(jsonPath("$.first").value(false))
				.andExpect(jsonPath("$.last").value(true))
				.andExpect(jsonPath("$.content.length()").value(1))
				.andExpect(jsonPath("$.content[0].id").value(summaryJob.id()))
				.andExpect(jsonPath("$.content[0].type").value("INVENTORY_SUMMARY"));
	}

	@Test
	void downloadRejectsIncompleteFailedOrUnknownReports() throws Exception {
		User admin = userRepository.findByUsername("test-admin").orElseThrow();

		ReportJob pending = reportJobRepository.saveAndFlush(new ReportJob(ReportType.LOW_STOCK, admin));

		ReportJob processing = new ReportJob(ReportType.INVENTORY_SUMMARY, admin);
		processing.markProcessing();
		processing = reportJobRepository.saveAndFlush(processing);

		ReportJob failed = new ReportJob(ReportType.STOCK_MOVEMENTS, admin);
		failed.markProcessing();
		failed.fail("Report generation failed: simulated failure");
		failed = reportJobRepository.saveAndFlush(failed);

		mockMvc.perform(authorized(get("/api/reports/" + pending.getId() + "/download")))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.title").value("Report not ready"))
				.andExpect(jsonPath("$.detail").value("Report " + pending.getId() + " is still queued. Try again shortly."));
		mockMvc.perform(authorized(get("/api/reports/" + processing.getId() + "/download")))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail")
						.value("Report " + processing.getId() + " is still being generated. Try again shortly."));
		mockMvc.perform(authorized(get("/api/reports/" + failed.getId() + "/download")))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail")
						.value("Report " + failed.getId() + " failed and has no file to download."));
		mockMvc.perform(authorized(get("/api/reports/" + failed.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("FAILED"))
				.andExpect(jsonPath("$.fileName").doesNotExist())
				.andExpect(jsonPath("$.rowCount").doesNotExist())
				.andExpect(jsonPath("$.errorMessage").value("Report generation failed: simulated failure"))
				.andExpect(jsonPath("$.createdAt").isNotEmpty())
				.andExpect(jsonPath("$.startedAt").isNotEmpty())
				.andExpect(jsonPath("$.completedAt").isNotEmpty());
		mockMvc.perform(authorized(get("/api/reports/999999")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("Report 999999 was not found"));
		mockMvc.perform(authorized(get("/api/reports/999999/download")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("Report 999999 was not found"));
	}

	private void seedInventory() {
		Category beverages = categoryRepository.saveAndFlush(new Category("Beverages", "Drinks"));
		Category snacks = categoryRepository.saveAndFlush(new Category("Snacks", "Biscuits"));
		categoryIds.add(beverages.getId());
		categoryIds.add(snacks.getId());
		Supplier acme = supplierRepository.saveAndFlush(
				new Supplier("Acme Supplies", "Asha Rai", "asha@acme.test", "9800000000", "Kathmandu"));
		supplierIds.add(acme.getId());

		Product cola = saveProduct("BEV-COLA", "Cola 500 ml", beverages, acme, "3.50", 0, 4);
		Product juice = saveProduct("BEV-JUICE", "Juice, \"Fresh\" 1 L", beverages, acme, "1.50", 7, 2);
		Product water = saveProduct("BEV-WATER", "Water 1 L", beverages, null, "2.00", 0, 5);
		saveProduct("SNK-BISCUITS", "Biscuits 200 g", snacks, acme, "4.00", 0, 5);

		stockMovementService.record(new StockMovementRequest(cola.getId(), StockTransactionType.STOCK_IN, 10,
				"=SUM(A1:A2)"), "test-admin");
		stockMovementService.record(new StockMovementRequest(water.getId(), StockTransactionType.STOCK_IN, 2,
				"Opening \"count\", day 1"), "test-admin");
	}

	private Product saveProduct(String sku, String name, Category category, Supplier supplier, String price,
			int quantityOnHand, int minimumStockLevel) {
		Product product = productRepository.saveAndFlush(new Product(sku, name, null, category, supplier,
				new BigDecimal(price), quantityOnHand, minimumStockLevel));
		productIds.add(product.getId());
		return product;
	}

	private ReportJobResponse requestReport(ReportType type) throws Exception {
		MvcResult result = mockMvc.perform(authorized(post("/api/reports"))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"type\":\"" + type.name() + "\"}"))
				.andExpect(status().isAccepted())
				.andExpect(jsonPath("$.type").value(type.name()))
				.andExpect(jsonPath("$.status").value("PENDING"))
				.andExpect(jsonPath("$.requestedBy").value("test-admin"))
				.andExpect(jsonPath("$.createdAt").isNotEmpty())
				.andExpect(jsonPath("$.fileName").doesNotExist())
				.andReturn();
		return readJob(result);
	}

	private ReportJobResponse getJob(long id) throws Exception {
		MvcResult result = mockMvc.perform(authorized(get("/api/reports/" + id)))
				.andExpect(status().isOk())
				.andReturn();
		return readJob(result);
	}

	private void awaitCompletion(long id) throws Exception {
		long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
		ReportJobResponse last = null;
		while (System.nanoTime() < deadline) {
			last = getJob(id);
			if (last.status() == ReportStatus.COMPLETED) {
				return;
			}
			if (last.status() == ReportStatus.FAILED) {
				fail("Report job " + id + " failed: " + last.errorMessage());
			}
			Thread.sleep(25);
		}
		fail("Report job " + id + " did not finish in time; last status was "
				+ (last == null ? "unknown" : last.status()));
	}

	private MvcResult download(long id, String expectedFileName) throws Exception {
		return mockMvc.perform(authorized(get("/api/reports/" + id + "/download")))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.CONTENT_TYPE, "text/csv;charset=UTF-8"))
				.andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, org.hamcrest.Matchers.allOf(
						org.hamcrest.Matchers.containsString("attachment"),
						org.hamcrest.Matchers.containsString(expectedFileName))))
				.andReturn();
	}

	private String[] csvLines(MvcResult download) {
		String content = new String(download.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8);
		return content.split("\r\n", -1);
	}

	private ReportJobResponse readJob(MvcResult result) throws Exception {
		Map<String, Object> body = JsonPath.parse(result.getResponse().getContentAsString(StandardCharsets.UTF_8))
				.read("$");
		Long id = ((Number) body.get("id")).longValue();
		ReportType type = ReportType.valueOf((String) body.get("type"));
		ReportStatus status = ReportStatus.valueOf((String) body.get("status"));
		String fileName = (String) body.get("fileName");
		Number rowCount = (Number) body.get("rowCount");
		String errorMessage = (String) body.get("errorMessage");
		String requestedBy = (String) body.get("requestedBy");
		Instant createdAt = Instant.parse((String) body.get("createdAt"));
		String startedAtRaw = (String) body.get("startedAt");
		String completedAtRaw = (String) body.get("completedAt");
		return new ReportJobResponse(id, type, status, fileName, rowCount == null ? null : rowCount.intValue(),
				errorMessage, requestedBy, createdAt,
				startedAtRaw == null ? null : Instant.parse(startedAtRaw),
				completedAtRaw == null ? null : Instant.parse(completedAtRaw));
	}

	private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder builder) {
		return builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
	}
}
