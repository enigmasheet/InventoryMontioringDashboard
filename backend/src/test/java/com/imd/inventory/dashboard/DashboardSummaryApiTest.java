package com.imd.inventory.dashboard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.supplier.Supplier;
import com.imd.inventory.supplier.SupplierRepository;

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

import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class DashboardSummaryApiTest {

	private static final String LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private ProductRepository productRepository;

	@Autowired
	private SupplierRepository supplierRepository;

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
	void summaryIsEmptyForAFreshInventory() throws Exception {
		LocalDate today = LocalDate.now(ZoneOffset.UTC);

		mockMvc.perform(authorized(get("/api/dashboard/summary")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalProducts").value(0))
				.andExpect(jsonPath("$.totalCategories").value(0))
				.andExpect(jsonPath("$.totalSuppliers").value(0))
				.andExpect(jsonPath("$.totalUnitsOnHand").value(0))
				.andExpect(jsonPath("$.totalStockValue").value(0.0))
				.andExpect(jsonPath("$.lowStockCount").value(0))
				.andExpect(jsonPath("$.outOfStockCount").value(0))
				.andExpect(jsonPath("$.totalMovements").value(0))
				.andExpect(jsonPath("$.stockByCategory").isEmpty())
				.andExpect(jsonPath("$.lowStockProducts").isEmpty())
				.andExpect(jsonPath("$.recentMovements").isEmpty())
				.andExpect(jsonPath("$.movementTrend.length()").value(14))
				.andExpect(jsonPath("$.movementTrend[0].date").value(today.minusDays(13).toString()))
				.andExpect(jsonPath("$.movementTrend[13].date").value(today.toString()))
				.andExpect(jsonPath("$.movementTrend[13].unitsIn").value(0))
				.andExpect(jsonPath("$.movementTrend[13].unitsOut").value(0))
				.andExpect(jsonPath("$.movementTrend[13].adjustmentUnits").value(0));
	}

	@Test
	void summaryAggregatesProductsStockMovementsAndLowStock() throws Exception {
		Category beverages = categoryRepository.saveAndFlush(new Category("Dashboard Beverages " + UUID.randomUUID(),
				null));
		Category snacks = categoryRepository.saveAndFlush(new Category("Dashboard Snacks " + UUID.randomUUID(), null));
		// A category without products still counts as a category but has no stock bucket.
		categoryRepository.saveAndFlush(new Category("Dashboard Empty " + UUID.randomUUID(), null));
		supplierRepository.saveAndFlush(new Supplier("Dashboard Supplier " + UUID.randomUUID(), null, null, null,
				null));

		Product cola = newProduct("DSH-COLA-500", "Cola 500 ml", beverages, "10.00", 2);
		Product water = newProduct("DSH-WATER-1L", "Water 1 L", beverages, "2.50", 1);
		Product chips = newProduct("DSH-CHIPS-100", "Chips 100 g", snacks, "4.00", 5);

		recordMovement(cola.getId(), "STOCK_IN", 8, "Opening stock");
		recordMovement(cola.getId(), "STOCK_OUT", 3, "Customer order");
		recordMovement(chips.getId(), "STOCK_IN", 3, "Opening stock");
		recordMovement(chips.getId(), "ADJUSTMENT", -1, "Damaged");
		long newestMovementId = recordMovement(chips.getId(), "ADJUSTMENT", 1, "Recount surplus");

		MvcResult result = mockMvc.perform(authorized(get("/api/dashboard/summary")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalProducts").value(3))
				.andExpect(jsonPath("$.totalCategories").value(3))
				.andExpect(jsonPath("$.totalSuppliers").value(1))
				.andExpect(jsonPath("$.totalUnitsOnHand").value(8))
				.andExpect(jsonPath("$.totalStockValue").value(62.0))
				.andExpect(jsonPath("$.lowStockCount").value(2))
				.andExpect(jsonPath("$.outOfStockCount").value(1))
				.andExpect(jsonPath("$.totalMovements").value(5))
				// Category stock: Beverages 5 units worth 50.00, Snacks 3 units worth 12.00.
				.andExpect(jsonPath("$.stockByCategory.length()").value(2))
				.andExpect(jsonPath("$.stockByCategory[0].categoryId").value(beverages.getId()))
				.andExpect(jsonPath("$.stockByCategory[0].categoryName").value(beverages.getName()))
				.andExpect(jsonPath("$.stockByCategory[0].productCount").value(2))
				.andExpect(jsonPath("$.stockByCategory[0].unitsOnHand").value(5))
				.andExpect(jsonPath("$.stockByCategory[0].stockValue").value(50.0))
				.andExpect(jsonPath("$.stockByCategory[1].categoryId").value(snacks.getId()))
				.andExpect(jsonPath("$.stockByCategory[1].productCount").value(1))
				.andExpect(jsonPath("$.stockByCategory[1].unitsOnHand").value(3))
				.andExpect(jsonPath("$.stockByCategory[1].stockValue").value(12.0))
				// Low stock is ordered by quantity on hand, lowest first.
				.andExpect(jsonPath("$.lowStockProducts.length()").value(2))
				.andExpect(jsonPath("$.lowStockProducts[0].id").value(water.getId()))
				.andExpect(jsonPath("$.lowStockProducts[0].sku").value("DSH-WATER-1L"))
				.andExpect(jsonPath("$.lowStockProducts[0].name").value("Water 1 L"))
				.andExpect(jsonPath("$.lowStockProducts[0].categoryName").value(beverages.getName()))
				.andExpect(jsonPath("$.lowStockProducts[0].quantityOnHand").value(0))
				.andExpect(jsonPath("$.lowStockProducts[0].minimumStockLevel").value(1))
				.andExpect(jsonPath("$.lowStockProducts[0].unitPrice").value(2.5))
				.andExpect(jsonPath("$.lowStockProducts[1].id").value(chips.getId()))
				.andExpect(jsonPath("$.lowStockProducts[1].quantityOnHand").value(3))
				.andExpect(jsonPath("$.lowStockProducts[1].minimumStockLevel").value(5))
				.andExpect(jsonPath("$.lowStockProducts[1].categoryName").value(snacks.getName()))
				// Recent movements are newest first and enriched with product and actor names.
				.andExpect(jsonPath("$.recentMovements.length()").value(5))
				.andExpect(jsonPath("$.recentMovements[0].id").value(newestMovementId))
				.andExpect(jsonPath("$.recentMovements[0].productName").value("Chips 100 g"))
				.andExpect(jsonPath("$.recentMovements[0].type").value("ADJUSTMENT"))
				.andExpect(jsonPath("$.recentMovements[0].quantity").value(1))
				.andExpect(jsonPath("$.recentMovements[0].previousQuantity").value(2))
				.andExpect(jsonPath("$.recentMovements[0].newQuantity").value(3))
				.andExpect(jsonPath("$.recentMovements[0].performedBy").value("test-admin"))
				.andExpect(jsonPath("$.recentMovements[4].productId").value(cola.getId()))
				.andExpect(jsonPath("$.recentMovements[4].type").value("STOCK_IN"))
				.andReturn();

		String json = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
		List<Map<String, Object>> trend = JsonPath.read(json, "$.movementTrend");
		LocalDate today = LocalDate.now(ZoneOffset.UTC);
		assertThat(trend).hasSize(14);
		assertThat(trend.get(0).get("date")).isEqualTo(today.minusDays(13).toString());
		assertThat(trend.get(13).get("date")).isEqualTo(today.toString());
		long unitsIn = trend.stream().mapToLong(point -> ((Number) point.get("unitsIn")).longValue()).sum();
		long unitsOut = trend.stream().mapToLong(point -> ((Number) point.get("unitsOut")).longValue()).sum();
		long adjustmentUnits = trend.stream()
				.mapToLong(point -> ((Number) point.get("adjustmentUnits")).longValue())
				.sum();
		assertThat(unitsIn).isEqualTo(11);
		assertThat(unitsOut).isEqualTo(3);
		// Absolute adjustment units: |-1| + |+1| = 2.
		assertThat(adjustmentUnits).isEqualTo(2);
	}

	@Test
	void recentMovementsAreCappedWhileTrendsCoverEveryMovement() throws Exception {
		Category category = categoryRepository.saveAndFlush(new Category("Dashboard Cap " + UUID.randomUUID(), null));
		Product product = newProduct("DSH-CAP-1", "Capped Movement Product", category, "1.00", 0);

		long lastMovementId = 0;
		for (int i = 0; i < 10; i++) {
			lastMovementId = recordMovement(product.getId(), "STOCK_IN", 1, "Batch " + i);
		}

		MvcResult result = mockMvc.perform(authorized(get("/api/dashboard/summary")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalMovements").value(10))
				.andExpect(jsonPath("$.recentMovements.length()").value(8))
				.andExpect(jsonPath("$.recentMovements[0].id").value(lastMovementId))
				.andReturn();

		List<Number> recentIds = JsonPath.read(
				result.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.recentMovements[*].id");
		assertThat(recentIds).hasSize(8);
		for (int i = 1; i < recentIds.size(); i++) {
			assertThat(recentIds.get(i).longValue()).isLessThan(recentIds.get(i - 1).longValue());
		}

		// Trend counts every movement, not just the eight shown in the recent list.
		List<Map<String, Object>> trend = JsonPath.read(
				result.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.movementTrend");
		long unitsIn = trend.stream().mapToLong(point -> ((Number) point.get("unitsIn")).longValue()).sum();
		assertThat(unitsIn).isEqualTo(10);
	}

	@Test
	void summaryHonorsTrendWindowAndRejectsUnsupportedDays() throws Exception {
		LocalDate today = LocalDate.now(ZoneOffset.UTC);

		for (int days : List.of(7, 30, 90)) {
			mockMvc.perform(authorized(get("/api/dashboard/summary").param("days", String.valueOf(days))))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.trendDays").value(days))
					.andExpect(jsonPath("$.movementTrend.length()").value(days))
					.andExpect(jsonPath("$.movementTrend[0].date").value(today.minusDays(days - 1L).toString()))
					.andExpect(jsonPath("$.movementTrend[" + (days - 1) + "].date").value(today.toString()));
		}

		mockMvc.perform(authorized(get("/api/dashboard/summary").param("days", "60")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Validation failed"))
				.andExpect(jsonPath("$.errors.days").value("Days must be one of 7, 14, 30, or 90."));
		mockMvc.perform(authorized(get("/api/dashboard/summary").param("days", "abc")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"))
				.andExpect(jsonPath("$.detail").value("Parameter 'days' has an invalid value"));

		// The default remains the original 14-day trend.
		mockMvc.perform(authorized(get("/api/dashboard/summary")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.trendDays").value(14))
				.andExpect(jsonPath("$.movementTrend.length()").value(14));
	}

	@Test
	void summaryRequiresAuthentication() throws Exception {
		mockMvc.perform(get("/api/dashboard/summary"))
				.andExpect(status().isUnauthorized());
	}

	private Product newProduct(String sku, String name, Category category, String unitPrice, int minimumStockLevel) {
		return productRepository.saveAndFlush(new Product(sku, name, null, category, null,
				new BigDecimal(unitPrice), 0, minimumStockLevel));
	}

	private long recordMovement(long productId, String type, int quantity, String note) throws Exception {
		String body = "{\"productId\":" + productId + ",\"type\":\"" + type + "\",\"quantity\":" + quantity
				+ ",\"note\":\"" + note + "\"}";
		MvcResult result = mockMvc.perform(authorized(post("/api/stock-movements"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isCreated())
				.andReturn();
		return ((Number) JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8),
				"$.id")).longValue();
	}

	private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder builder) {
		return builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
	}
}
