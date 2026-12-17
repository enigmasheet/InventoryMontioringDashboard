package com.imd.inventory.analytics;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.stock.StockMovementRequest;
import com.imd.inventory.stock.StockMovementService;
import com.imd.inventory.stock.StockTransactionType;
import com.imd.inventory.supplier.Supplier;
import com.imd.inventory.supplier.SupplierRepository;
import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AnalyticsApiTest {

	private static final String LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private SupplierRepository supplierRepository;

	@Autowired
	private ProductRepository productRepository;

	@Autowired
	private StockMovementService stockMovementService;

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
	void inventoryAnalyticsRequiresAuthentication() throws Exception {
		mockMvc.perform(get("/api/analytics/inventory"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void inventoryAnalyticsReturnsEmptySnapshotForFreshInventory() throws Exception {
		LocalDate today = LocalDate.now(ZoneOffset.UTC);

		mockMvc.perform(authorized(get("/api/analytics/inventory")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.windowDays").value(90))
				.andExpect(jsonPath("$.asOfDate").value(today.toString()))
				.andExpect(jsonPath("$.inventory.skuCount").value(0))
				.andExpect(jsonPath("$.inventory.unitsOnHand").value(0))
				.andExpect(jsonPath("$.inventory.stockValue").value(0.0))
				.andExpect(jsonPath("$.movement.unitsIn").value(0))
				.andExpect(jsonPath("$.movement.daysOfCover").doesNotExist())
				.andExpect(jsonPath("$.abc.length()").value(3))
				.andExpect(jsonPath("$.abc[0].classification").value("A"))
				.andExpect(jsonPath("$.abc[1].classification").value("B"))
				.andExpect(jsonPath("$.abc[2].classification").value("C"))
				.andExpect(jsonPath("$.dormantStock.skuCount").value(0))
				.andExpect(jsonPath("$.topValueProducts").isEmpty())
				.andExpect(jsonPath("$.topOutboundProducts").isEmpty())
				.andExpect(jsonPath("$.categoryConcentration").isEmpty())
				.andExpect(jsonPath("$.supplierConcentration").isEmpty());
	}

	@Test
	void inventoryAnalyticsSummarizesCurrentStockAndWindowMovements() throws Exception {
		Category beverages = categoryRepository.saveAndFlush(new Category("Analytics Drinks " + UUID.randomUUID(),
				null));
		Category snacks = categoryRepository.saveAndFlush(new Category("Analytics Snacks " + UUID.randomUUID(), null));
		Supplier acme = supplierRepository.saveAndFlush(new Supplier("Analytics Acme " + UUID.randomUUID(), null, null,
				null, null));
		Product cola = productRepository.saveAndFlush(new Product("AN-COLA", "Analytics Cola", null, beverages, acme,
				new BigDecimal("2.00"), 10, 2));
		Product water = productRepository.saveAndFlush(new Product("AN-WATER", "Analytics Water", null, beverages,
				null, new BigDecimal("1.00"), 5, 2));
		Product chips = productRepository.saveAndFlush(new Product("AN-CHIPS", "Analytics Chips", null, snacks, null,
				new BigDecimal("4.00"), 0, 2));

		stockMovementService.record(new StockMovementRequest(cola.getId(), StockTransactionType.STOCK_IN, 6, null),
				"test-admin");
		stockMovementService.record(new StockMovementRequest(cola.getId(), StockTransactionType.STOCK_OUT, 4, null),
				"test-admin");
		stockMovementService.record(new StockMovementRequest(cola.getId(), StockTransactionType.ADJUSTMENT, -1, null),
				"test-admin");
		stockMovementService.record(new StockMovementRequest(water.getId(), StockTransactionType.STOCK_IN, 5, null),
				"test-admin");
		stockMovementService.record(new StockMovementRequest(chips.getId(), StockTransactionType.ADJUSTMENT, 2, null),
				"test-admin");
		stockMovementService.record(new StockMovementRequest(chips.getId(), StockTransactionType.STOCK_OUT, 2, null),
				"test-admin");

		// Final stock: Cola 11 (value 22.00), Water 10 (value 10.00), Chips 0 (value 0.00).
		mockMvc.perform(authorized(get("/api/analytics/inventory").param("window", "30")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.windowDays").value(30))
				.andExpect(jsonPath("$.inventory.skuCount").value(3))
				.andExpect(jsonPath("$.inventory.unitsOnHand").value(21))
				.andExpect(jsonPath("$.inventory.stockValue").value(32.0))
				.andExpect(jsonPath("$.inventory.lowStockCount").value(1))
				.andExpect(jsonPath("$.inventory.outOfStockCount").value(1))
				.andExpect(jsonPath("$.movement.unitsIn").value(11))
				.andExpect(jsonPath("$.movement.unitsOut").value(6))
				.andExpect(jsonPath("$.movement.adjustmentUnits").value(3))
				.andExpect(jsonPath("$.movement.netChange").value(6))
				.andExpect(jsonPath("$.movement.averageDailyOutbound").value(0.2))
				.andExpect(jsonPath("$.movement.daysOfCover").value(105.0))
				.andExpect(jsonPath("$.abc[0].classification").value("A"))
				.andExpect(jsonPath("$.abc[0].skuCount").value(2))
				.andExpect(jsonPath("$.abc[0].stockValue").value(32.0))
				.andExpect(jsonPath("$.abc[0].valueSharePercent").value(100.0))
				.andExpect(jsonPath("$.abc[1].classification").value("B"))
				.andExpect(jsonPath("$.abc[1].skuCount").value(0))
				.andExpect(jsonPath("$.abc[1].valueSharePercent").value(0.0))
				.andExpect(jsonPath("$.abc[2].classification").value("C"))
				.andExpect(jsonPath("$.abc[2].skuCount").value(1))
				.andExpect(jsonPath("$.abc[2].valueSharePercent").value(0.0))
				.andExpect(jsonPath("$.dormantStock.skuCount").value(1))
				.andExpect(jsonPath("$.dormantStock.unitsOnHand").value(10))
				.andExpect(jsonPath("$.dormantStock.stockValue").value(10.0))
				.andExpect(jsonPath("$.dormantStock.topProducts[0].sku").value("AN-WATER"))
				.andExpect(jsonPath("$.topValueProducts[0].sku").value("AN-COLA"))
				.andExpect(jsonPath("$.topValueProducts[0].valueSharePercent").value(68.75))
				.andExpect(jsonPath("$.topOutboundProducts[0].sku").value("AN-COLA"))
				.andExpect(jsonPath("$.topOutboundProducts[0].unitsIn").value(6))
				.andExpect(jsonPath("$.topOutboundProducts[0].unitsOut").value(4))
				.andExpect(jsonPath("$.topOutboundProducts[0].netChange").value(1))
				.andExpect(jsonPath("$.topOutboundProducts[0].daysOfCover").value(82.5))
				.andExpect(jsonPath("$.topOutboundProducts[1].sku").value("AN-CHIPS"))
				.andExpect(jsonPath("$.topOutboundProducts[1].daysOfCover").value(0.0))
				.andExpect(jsonPath("$.categoryConcentration[0].categoryName").value(
						org.hamcrest.Matchers.startsWith("Analytics Drinks ")))
				.andExpect(jsonPath("$.categoryConcentration[0].stockValue").value(32.0))
				.andExpect(jsonPath("$.categoryConcentration[1].categoryName").value(
						org.hamcrest.Matchers.startsWith("Analytics Snacks ")));
		// Every supported window is accepted and echoed; suppliers without an id group as Unassigned.
		mockMvc.perform(authorized(get("/api/analytics/inventory").param("window", "365")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.windowDays").value(365))
				.andExpect(jsonPath("$.supplierConcentration[0].supplierName").value(
						org.hamcrest.Matchers.startsWith("Analytics Acme ")))
				.andExpect(jsonPath("$.supplierConcentration[0].stockValue").value(22.0))
				.andExpect(jsonPath("$.supplierConcentration[1].supplierName").value("Unassigned"))
				.andExpect(jsonPath("$.supplierConcentration[1].stockValue").value(10.0))
				.andExpect(jsonPath("$.supplierConcentration[1].supplierId").doesNotExist());
	}

	@Test
	void inventoryAnalyticsRejectsUnsupportedWindowWithFieldError() throws Exception {
		mockMvc.perform(authorized(get("/api/analytics/inventory").param("window", "7")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Validation failed"))
				.andExpect(jsonPath("$.errors.window").value("Window must be one of 30, 90, or 365 days."));
		mockMvc.perform(authorized(get("/api/analytics/inventory").param("window", "abc")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"))
				.andExpect(jsonPath("$.detail").value("Parameter 'window' has an invalid value"));
	}

	private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder request) {
		return request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
	}
}
