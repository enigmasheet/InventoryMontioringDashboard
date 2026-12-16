package com.imd.inventory.stock;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class StockMovementApiTest {

	private static final String LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private ProductRepository productRepository;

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
	void stockInRecordsLedgerEntryAndUpdatesProduct() throws Exception {
		Product product = newProduct(4);

		MvcResult created = mockMvc.perform(authorized(post("/api/stock-movements"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(movementBody(product.getId(), "STOCK_IN", 5, "  Initial delivery  ")))
				.andExpect(status().isCreated())
				.andExpect(header().string(HttpHeaders.LOCATION, startsWith("/api/stock-movements/")))
				.andExpect(jsonPath("$.id").isNumber())
				.andExpect(jsonPath("$.productId").value(product.getId()))
				.andExpect(jsonPath("$.productSku").value(product.getSku()))
				.andExpect(jsonPath("$.productName").value(product.getName()))
				.andExpect(jsonPath("$.type").value("STOCK_IN"))
				.andExpect(jsonPath("$.quantity").value(5))
				.andExpect(jsonPath("$.previousQuantity").value(0))
				.andExpect(jsonPath("$.newQuantity").value(5))
				.andExpect(jsonPath("$.note").value("Initial delivery"))
				.andExpect(jsonPath("$.performedBy").value("test-admin"))
				.andExpect(jsonPath("$.createdAt").isNotEmpty())
				.andReturn();
		long movementId = ((Number) JsonPath.read(
				created.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.id")).longValue();

		mockMvc.perform(authorized(get("/api/products/{id}", product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.quantityOnHand").value(5))
				.andExpect(jsonPath("$.lowStock").value(false));

		mockMvc.perform(authorized(get("/api/stock-movements")).param("productId", String.valueOf(product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.content[0].id").value(movementId))
				.andExpect(jsonPath("$.totalElements").value(1));
	}

	@Test
	void stockOutAndAdjustmentsKeepLedgerAndQuantityInStep() throws Exception {
		Product product = newProduct(2);
		long stockInId = recordMovement(product.getId(), "STOCK_IN", 10, null);
		long stockOutId = recordMovement(product.getId(), "STOCK_OUT", 3, "Customer order");
		long shrinkId = recordMovement(product.getId(), "ADJUSTMENT", -2, "Damaged units");
		long gainId = recordMovement(product.getId(), "ADJUSTMENT", 4, "Recount surplus");

		mockMvc.perform(authorized(get("/api/products/{id}", product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.quantityOnHand").value(9))
				.andExpect(jsonPath("$.lowStock").value(false));

		MvcResult ledger = mockMvc.perform(authorized(get("/api/stock-movements"))
						.param("productId", String.valueOf(product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(4))
				.andExpect(jsonPath("$.content", hasSize(4)))
				.andReturn();
		String json = ledger.getResponse().getContentAsString(StandardCharsets.UTF_8);

		List<Number> ids = JsonPath.read(json, "$.content[*].id");
		org.assertj.core.api.Assertions.assertThat(ids.stream().map(Number::longValue).toList())
				.containsExactly(gainId, shrinkId, stockOutId, stockInId);
		org.assertj.core.api.Assertions.assertThat(JsonPath.<List<String>>read(json, "$.content[*].type"))
				.containsExactly("ADJUSTMENT", "ADJUSTMENT", "STOCK_OUT", "STOCK_IN");
		org.assertj.core.api.Assertions.assertThat(JsonPath.<List<Integer>>read(json, "$.content[*].quantity"))
				.containsExactly(4, -2, 3, 10);
		org.assertj.core.api.Assertions.assertThat(JsonPath.<List<Integer>>read(json, "$.content[*].previousQuantity"))
				.containsExactly(5, 7, 10, 0);
		org.assertj.core.api.Assertions.assertThat(JsonPath.<List<Integer>>read(json, "$.content[*].newQuantity"))
				.containsExactly(9, 5, 7, 10);
	}

	@Test
	void stockOutAndAdjustmentCannotReduceStockBelowZero() throws Exception {
		Product product = newProduct(1);
		recordMovement(product.getId(), "STOCK_IN", 3, null);

		expectQuantityRejected(product.getId(), "STOCK_OUT", 4,
				"Insufficient stock: only 3 units are available.");
		expectQuantityRejected(product.getId(), "ADJUSTMENT", -4,
				"Adjustment would reduce stock below zero; current stock is 3.");

		mockMvc.perform(authorized(get("/api/products/{id}", product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.quantityOnHand").value(3));

		mockMvc.perform(authorized(get("/api/stock-movements")).param("productId", String.valueOf(product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(1));
	}

	@Test
	void movementQuantitiesFollowTypeRulesAndGuardOverflow() throws Exception {
		Product product = newProduct(1);

		expectQuantityRejected(product.getId(), "STOCK_IN", 0,
				"Quantity must be greater than zero for stock in.");
		expectQuantityRejected(product.getId(), "STOCK_IN", -1,
				"Quantity must be greater than zero for stock in.");
		expectQuantityRejected(product.getId(), "STOCK_OUT", 0,
				"Quantity must be greater than zero for stock out.");
		expectQuantityRejected(product.getId(), "STOCK_OUT", -2,
				"Quantity must be greater than zero for stock out.");
		expectQuantityRejected(product.getId(), "ADJUSTMENT", 0,
				"Adjustment quantity must not be zero.");

		recordMovement(product.getId(), "STOCK_IN", 5, null);
		expectQuantityRejected(product.getId(), "STOCK_IN", Integer.MAX_VALUE,
				"Stock in quantity is too large for the current stock level.");
		expectQuantityRejected(product.getId(), "ADJUSTMENT", Integer.MAX_VALUE,
				"Adjustment is too large for the current stock level.");

		mockMvc.perform(authorized(get("/api/products/{id}", product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.quantityOnHand").value(5));

		mockMvc.perform(authorized(get("/api/stock-movements")).param("productId", String.valueOf(product.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(1));
	}

	@Test
	void requestValidationRejectsMissingOrInvalidFields() throws Exception {
		Product product = newProduct(1);
		String url = "/api/stock-movements";

		mockMvc.perform(authorized(post(url))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"type\":\"STOCK_IN\",\"quantity\":1}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.productId").value("Product is required"));

		mockMvc.perform(authorized(post(url))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"productId\":" + product.getId() + ",\"quantity\":1}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.type").value("Movement type is required"));

		mockMvc.perform(authorized(post(url))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"productId\":" + product.getId() + ",\"type\":\"STOCK_IN\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.quantity").value("Quantity is required"));

		mockMvc.perform(authorized(post(url))
						.contentType(MediaType.APPLICATION_JSON)
						.content(movementBody(0L, "STOCK_IN", 1, null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.productId").value("Product must be a valid reference"));

		mockMvc.perform(authorized(post(url))
						.contentType(MediaType.APPLICATION_JSON)
						.content(movementBody(product.getId(), "STOCK_IN", 1, "n".repeat(256))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.note").value("Note must be at most 255 characters"));

		mockMvc.perform(authorized(post(url))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"productId\":" + product.getId() + ",\"type\":\"TRANSFER\",\"quantity\":1}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"));

		mockMvc.perform(authorized(get("/api/stock-movements")).param("type", "TRANSFER"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"))
				.andExpect(jsonPath("$.detail").value("Parameter 'type' has an invalid value"));

		mockMvc.perform(authorized(get("/api/stock-movements")).param("productId", "abc"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Malformed request"))
				.andExpect(jsonPath("$.detail").value("Parameter 'productId' has an invalid value"));
	}

	@Test
	void unknownProductReturnsNotFound() throws Exception {
		mockMvc.perform(authorized(post("/api/stock-movements"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(movementBody(999_999_999L, "STOCK_IN", 1, null)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Not found"))
				.andExpect(jsonPath("$.detail", containsString("Product 999999999 was not found")));
	}

	@Test
	void listFiltersByProductAndTypeAndPaginatesNewestFirst() throws Exception {
		Product first = newProduct(1);
		Product second = newProduct(1);
		long firstIn = recordMovement(first.getId(), "STOCK_IN", 5, null);
		long firstOut = recordMovement(first.getId(), "STOCK_OUT", 2, null);
		long firstAdjustment = recordMovement(first.getId(), "ADJUSTMENT", 1, null);
		long secondIn = recordMovement(second.getId(), "STOCK_IN", 7, null);

		mockMvc.perform(authorized(get("/api/stock-movements"))
						.param("page", "0")
						.param("size", "2"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(2)))
				.andExpect(jsonPath("$.content[0].id").value(secondIn))
				.andExpect(jsonPath("$.content[1].id").value(firstAdjustment))
				.andExpect(jsonPath("$.totalElements").value(4))
				.andExpect(jsonPath("$.totalPages").value(2))
				.andExpect(jsonPath("$.first").value(true))
				.andExpect(jsonPath("$.last").value(false));

		mockMvc.perform(authorized(get("/api/stock-movements"))
						.param("page", "1")
						.param("size", "2"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(2)))
				.andExpect(jsonPath("$.content[0].id").value(firstOut))
				.andExpect(jsonPath("$.content[1].id").value(firstIn))
				.andExpect(jsonPath("$.first").value(false))
				.andExpect(jsonPath("$.last").value(true));

		mockMvc.perform(authorized(get("/api/stock-movements"))
						.param("productId", String.valueOf(first.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(3))
				.andExpect(jsonPath("$.content[0].id").value(firstAdjustment))
				.andExpect(jsonPath("$.content[1].id").value(firstOut))
				.andExpect(jsonPath("$.content[2].id").value(firstIn));

		mockMvc.perform(authorized(get("/api/stock-movements")).param("type", "STOCK_IN"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(2))
				.andExpect(jsonPath("$.content[0].id").value(secondIn))
				.andExpect(jsonPath("$.content[0].productId").value(second.getId()))
				.andExpect(jsonPath("$.content[1].id").value(firstIn))
				.andExpect(jsonPath("$.content[1].productId").value(first.getId()));

		mockMvc.perform(authorized(get("/api/stock-movements"))
						.param("productId", String.valueOf(first.getId()))
						.param("type", "STOCK_OUT"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(1))
				.andExpect(jsonPath("$.content[0].id").value(firstOut))
				.andExpect(jsonPath("$.content[0].quantity").value(2))
				.andExpect(jsonPath("$.content[0].previousQuantity").value(5))
				.andExpect(jsonPath("$.content[0].newQuantity").value(3));

		mockMvc.perform(authorized(get("/api/stock-movements"))
						.param("productId", "999999999"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(0)))
				.andExpect(jsonPath("$.totalElements").value(0));
	}

	@Test
	void endpointsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/stock-movements"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/api/stock-movements")
						.contentType(MediaType.APPLICATION_JSON)
						.content(movementBody(1L, "STOCK_IN", 1, null)))
				.andExpect(status().isUnauthorized());
	}

	private Product newProduct(int minimumStockLevel) {
		Category category = categoryRepository.saveAndFlush(new Category(
				"Stock Test Category " + UUID.randomUUID(), null));
		return productRepository.saveAndFlush(new Product("STK-" + UUID.randomUUID().toString().substring(0, 8),
				"Stock Test Product " + UUID.randomUUID(), null, category, null, new BigDecimal("12.50"), 0,
				minimumStockLevel));
	}

	private long recordMovement(long productId, String type, int quantity, String note) throws Exception {
		MvcResult result = mockMvc.perform(authorized(post("/api/stock-movements"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(movementBody(productId, type, quantity, note)))
				.andExpect(status().isCreated())
				.andReturn();
		return ((Number) JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8),
				"$.id")).longValue();
	}

	private void expectQuantityRejected(long productId, String type, int quantity, String message)
			throws Exception {
		ResultActions actions = mockMvc.perform(authorized(post("/api/stock-movements"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(movementBody(productId, type, quantity, null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.title").value("Validation failed"))
				.andExpect(jsonPath("$.detail").value(message))
				.andExpect(jsonPath("$.errors.quantity").value(message));
		org.assertj.core.api.Assertions.assertThat(actions.andReturn().getResponse().getContentAsString()).isNotBlank();
	}

	private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder authorized(
			org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder builder) {
		return builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
	}

	private static String movementBody(long productId, String type, int quantity, String note) {
		String noteJson = note == null ? "null" : "\"" + note + "\"";
		return "{\"productId\":" + productId + ",\"type\":\"" + type + "\",\"quantity\":" + quantity
				+ ",\"note\":" + noteJson + "}";
	}
}
