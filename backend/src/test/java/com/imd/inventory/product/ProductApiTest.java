package com.imd.inventory.product;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ProductApiTest {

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
	void productCrudFlow() throws Exception {
		Category category = newCategory();
		Supplier supplier = newSupplier();
		String sku = "SKU-" + UUID.randomUUID();
		String name = "Test Product " + UUID.randomUUID();

		MvcResult created = createProduct(
				createBody(sku, name, "A useful product", category.getId(), supplier.getId(), "125.50", 5));
		long id = idOf(created);
		mockMvc.perform(authorized(get("/api/products/{id}", id)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.sku").value(sku))
				.andExpect(jsonPath("$.name").value(name))
				.andExpect(jsonPath("$.description").value("A useful product"))
				.andExpect(jsonPath("$.categoryId").value(category.getId()))
				.andExpect(jsonPath("$.categoryName").value(category.getName()))
				.andExpect(jsonPath("$.supplierId").value(supplier.getId()))
				.andExpect(jsonPath("$.supplierName").value(supplier.getName()))
				.andExpect(jsonPath("$.unitPrice").value(125.50))
				.andExpect(jsonPath("$.quantityOnHand").value(0))
				.andExpect(jsonPath("$.minimumStockLevel").value(5))
				.andExpect(jsonPath("$.lowStock").value(true))
				.andExpect(jsonPath("$.version").value(0));

		String renamed = name + " Renamed";
		MvcResult updated = mockMvc.perform(authorized(put("/api/products/{id}", id))
						.contentType(MediaType.APPLICATION_JSON)
						.content(updateBody(sku, renamed, category.getId(), null, "99.99", 2, 0)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value(renamed))
				.andExpect(jsonPath("$.description").doesNotExist())
				.andExpect(jsonPath("$.supplierId").doesNotExist())
				.andExpect(jsonPath("$.supplierName").doesNotExist())
				.andExpect(jsonPath("$.unitPrice").value(99.99))
				.andExpect(jsonPath("$.quantityOnHand").value(0))
				.andExpect(jsonPath("$.minimumStockLevel").value(2))
				.andExpect(jsonPath("$.version").value(1))
				.andReturn();
		long version = ((Number) JsonPath.read(
				updated.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.version")).longValue();
		org.assertj.core.api.Assertions.assertThat(version).isEqualTo(1L);

		mockMvc.perform(authorized(delete("/api/products/{id}", id)))
				.andExpect(status().isNoContent());

		mockMvc.perform(authorized(get("/api/products/{id}", id)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Not found"))
				.andExpect(jsonPath("$.detail", containsString(String.valueOf(id))));
	}

	@Test
	void duplicateSkuIsRejectedIgnoringCaseAndSurroundingSpaces() throws Exception {
		Category category = newCategory();
		String sku = "SKU-" + UUID.randomUUID().toString().substring(0, 8);
		createProduct(createBody(sku, "Test Product " + UUID.randomUUID(), null, category.getId(), null, "10.00", 1));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(createBody("  " + sku.toLowerCase(Locale.ROOT) + "  ",
								"Duplicate Product " + UUID.randomUUID(), null, category.getId(), null, "10.00", 1)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.title").value("Conflict"))
				.andExpect(jsonPath("$.detail", containsString("already exists")));

		String secondSku = "SKU-" + UUID.randomUUID().toString().substring(0, 8);
		long secondId = idOf(createProduct(
				createBody(secondSku, "Second Product " + UUID.randomUUID(), null, category.getId(), null, "10.00", 1)));
		mockMvc.perform(authorized(put("/api/products/{id}", secondId))
						.contentType(MediaType.APPLICATION_JSON)
						.content(updateBody(sku.toUpperCase(Locale.ROOT),
								"Renamed Product " + UUID.randomUUID(), category.getId(), null, "10.00", 1, 0)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail", containsString("already exists")));

		mockMvc.perform(authorized(get("/api/products/{id}", secondId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.sku").value(secondSku));
	}

	@Test
	void staleVersionUpdateIsRejectedAndLeavesProductUnchanged() throws Exception {
		Category category = newCategory();
		String sku = "SKU-" + UUID.randomUUID();
		String name = "Test Product " + UUID.randomUUID();
		long id = idOf(createProduct(
				createBody(sku, name, null, category.getId(), null, "10.00", 1)));

		String updatedName = name + " Updated";
		mockMvc.perform(authorized(put("/api/products/{id}", id))
						.contentType(MediaType.APPLICATION_JSON)
						.content(updateBody(sku, updatedName, category.getId(), null, "12.00", 3, 0)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.version").value(1));

		mockMvc.perform(authorized(put("/api/products/{id}", id))
						.contentType(MediaType.APPLICATION_JSON)
						.content(updateBody(sku, name + " Stale", category.getId(), null, "99.00", 9, 0)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.title").value("Conflict"))
				.andExpect(jsonPath("$.detail", containsString("modified by another request")));

		mockMvc.perform(authorized(get("/api/products/{id}", id)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value(updatedName))
				.andExpect(jsonPath("$.version").value(1))
				.andExpect(jsonPath("$.unitPrice").value(12.00))
				.andExpect(jsonPath("$.minimumStockLevel").value(3));
	}

	@Test
	void listSearchesFiltersAndPaginates() throws Exception {
		Category firstCategory = newCategory();
		Category secondCategory = newCategory();
		Supplier supplier = newSupplier();
		String marker = "P" + UUID.randomUUID();
		String alphaSku = "A-" + marker;

		long alphaId = idOf(createProduct(createBody(alphaSku, marker + " Alpha", null, firstCategory.getId(),
				supplier.getId(), "10.00", 1)));
		idOf(createProduct(createBody("B-" + marker, marker + " Beta", null, secondCategory.getId(), null, "20.00", 1)));
		idOf(createProduct(createBody("C-" + marker, marker + " Gamma", null, firstCategory.getId(), null, "30.00", 1)));

		mockMvc.perform(authorized(get("/api/products"))
						.param("search", marker)
						.param("page", "0")
						.param("size", "2")
						.param("sort", "name,asc"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(2)))
				.andExpect(jsonPath("$.content[0].name").value(marker + " Alpha"))
				.andExpect(jsonPath("$.content[1].name").value(marker + " Beta"))
				.andExpect(jsonPath("$.page").value(0))
				.andExpect(jsonPath("$.size").value(2))
				.andExpect(jsonPath("$.totalElements").value(3))
				.andExpect(jsonPath("$.totalPages").value(2))
				.andExpect(jsonPath("$.first").value(true))
				.andExpect(jsonPath("$.last").value(false));

		mockMvc.perform(authorized(get("/api/products"))
						.param("search", marker)
						.param("page", "1")
						.param("size", "2")
						.param("sort", "name,asc"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.content[0].name").value(marker + " Gamma"))
				.andExpect(jsonPath("$.first").value(false))
				.andExpect(jsonPath("$.last").value(true));

		mockMvc.perform(authorized(get("/api/products"))
						.param("search", marker)
						.param("categoryId", String.valueOf(firstCategory.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(2)))
				.andExpect(jsonPath("$.totalElements").value(2))
				.andExpect(jsonPath("$.content[*].categoryId",
						org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is(firstCategory.getId().intValue()))));

		mockMvc.perform(authorized(get("/api/products"))
						.param("search", marker)
						.param("supplierId", String.valueOf(supplier.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.content[0].id").value(alphaId));

		mockMvc.perform(authorized(get("/api/products"))
						.param("search", "a-" + marker.toLowerCase(Locale.ROOT)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.content[0].sku").value(alphaSku));

		mockMvc.perform(authorized(get("/api/products"))
						.param("search", "no-match-" + UUID.randomUUID()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(0)))
				.andExpect(jsonPath("$.totalElements").value(0));

		// Unfiltered listing must not send an untyped null string parameter to PostgreSQL.
		mockMvc.perform(authorized(get("/api/products"))
						.param("page", "0")
						.param("size", "1")
						.param("sort", "name,asc"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.size").value(1));
	}

	@Test
	void createValidatesRequestFields() throws Exception {
		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"   \"", "\"Test\"", "1", "null", "null", "10.00", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.sku").value("SKU is required"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"   \"", "1", "null", "null",
								"10.00", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.name").value("Name is required"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"Test\"", "null", "null", "null",
								"10.00", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.categoryId").value("Category is required"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"Test\"", "0", "0", "null",
								"10.00", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.categoryId").value("Category must be a valid reference"))
				.andExpect(jsonPath("$.errors.supplierId").value("Supplier must be a valid reference"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"Test\"", "1", "null", "null",
								"null", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.unitPrice").value("Unit price is required"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"Test\"", "1", "null", "null",
								"-0.01", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.unitPrice").value("Unit price must be zero or greater"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"Test\"", "1", "null", "null",
								"12.345", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.unitPrice")
						.value("Unit price must have at most 10 integer digits and 2 decimal places"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"Test\"", "1", "null", "null",
								"10.00", "-1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.minimumStockLevel").value("Minimum stock level must be zero or greater"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"" + "S".repeat(41) + "\"", "\"Test\"", "1", "null", "null",
								"10.00", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.sku").value("SKU must be at most 40 characters"));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"" + "N".repeat(121) + "\"", "1",
								"null", "\"" + "D".repeat(501) + "\"", "10.00", "1")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.name").value("Name must be at most 120 characters"))
				.andExpect(jsonPath("$.errors.description").value("Description must be at most 500 characters"));

		Category category = newCategory();
		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(rawBody("\"SKU-" + UUID.randomUUID() + "\"", "\"Test\"",
								String.valueOf(category.getId()), "null", "null", "10.00", "null")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.minimumStockLevel").value("Minimum stock level is required"));
	}

	@Test
	void updateRequiresVersion() throws Exception {
		Category category = newCategory();
		String sku = "SKU-" + UUID.randomUUID();
		long id = idOf(createProduct(createBody(sku, "Test Product " + UUID.randomUUID(), null, category.getId(),
				null, "10.00", 1)));

		mockMvc.perform(authorized(put("/api/products/{id}", id))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"sku\":\"" + sku + "\",\"name\":\"Renamed\",\"categoryId\":" + category.getId()
								+ ",\"unitPrice\":10.00,\"minimumStockLevel\":1}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.version").value("Version is required"));
	}

	@Test
	void unknownRelationsReturnNotFound() throws Exception {
		Category category = newCategory();

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(createBody("SKU-" + UUID.randomUUID(), "Test Product " + UUID.randomUUID(), null,
								999_999_999L, null, "10.00", 1)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail", containsString("Category")));

		mockMvc.perform(authorized(post("/api/products"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(createBody("SKU-" + UUID.randomUUID(), "Test Product " + UUID.randomUUID(), null,
								category.getId(), 999_999_999L, "10.00", 1)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail", containsString("Supplier")));
	}

	@Test
	void deleteReferencedByStockTransactionConflicts() throws Exception {
		Category category = newCategory();
		long id = idOf(createProduct(createBody("SKU-" + UUID.randomUUID(),
				"Test Product " + UUID.randomUUID(), null, category.getId(), null, "10.00", 1)));

		// Insert through JDBC so the stock row is not part of the test's JPA persistence context.
		jdbcTemplate.update("""
				insert into stock_transactions (product_id, type, quantity, previous_quantity, new_quantity, note, created_at)
				values (?, 'STOCK_IN', 5, 0, 5, 'Initial stock', now())
				""", id);

		mockMvc.perform(authorized(delete("/api/products/{id}", id)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.title").value("Conflict"));
	}

	@Test
	void getUnknownProductReturnsNotFound() throws Exception {
		mockMvc.perform(authorized(get("/api/products/{id}", 999_999_999L)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Not found"));
	}

	@Test
	void endpointsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/products"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/api/products")
						.contentType(MediaType.APPLICATION_JSON)
						.content(createBody("SKU-" + UUID.randomUUID(), "Unauthorized", null, 1L, null, "10.00", 1)))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(put("/api/products/{id}", 1L)
						.contentType(MediaType.APPLICATION_JSON)
						.content(updateBody("SKU", "Unauthorized", 1L, null, "10.00", 1, 0)))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(delete("/api/products/{id}", 1L))
				.andExpect(status().isUnauthorized());
	}

	private Category newCategory() {
		return categoryRepository.saveAndFlush(new Category("Product Test Category " + UUID.randomUUID(), null));
	}

	private Supplier newSupplier() {
		return supplierRepository.saveAndFlush(new Supplier("Product Test Supplier " + UUID.randomUUID(), null, null,
				null, null));
	}

	private MvcResult createProduct(String json) throws Exception {
		return mockMvc.perform(post("/api/products")
						.contentType(MediaType.APPLICATION_JSON)
						.content(json)
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isCreated())
				.andExpect(header().string(HttpHeaders.LOCATION, startsWith("/api/products/")))
				.andExpect(jsonPath("$.id").isNumber())
				.andReturn();
	}

	private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder builder) {
		return builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
	}

	private static long idOf(MvcResult result) throws Exception {
		String json = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
		return ((Number) JsonPath.read(json, "$.id")).longValue();
	}

	private static String createBody(String sku, String name, String description, Long categoryId, Long supplierId,
			String unitPrice, int minimumStockLevel) {
		return "{\"sku\":\"" + sku + "\",\"name\":\"" + name + "\",\"description\":" + quoteOrNull(description)
				+ ",\"categoryId\":" + categoryId + ",\"supplierId\":" + supplierId
				+ ",\"unitPrice\":" + unitPrice + ",\"minimumStockLevel\":" + minimumStockLevel + "}";
	}

	private static String updateBody(String sku, String name, Long categoryId, Long supplierId, String unitPrice,
			int minimumStockLevel, long version) {
		return "{\"sku\":\"" + sku + "\",\"name\":\"" + name + "\",\"description\":null,\"categoryId\":" + categoryId
				+ ",\"supplierId\":" + supplierId + ",\"unitPrice\":" + unitPrice + ",\"minimumStockLevel\":"
				+ minimumStockLevel + ",\"version\":" + version + "}";
	}

	private static String rawBody(String sku, String name, String categoryId, String supplierId, String description,
			String unitPrice, String minimumStockLevel) {
		return "{\"sku\":" + sku + ",\"name\":" + name + ",\"description\":" + description + ",\"categoryId\":"
				+ categoryId + ",\"supplierId\":" + supplierId + ",\"unitPrice\":" + unitPrice
				+ ",\"minimumStockLevel\":" + minimumStockLevel + "}";
	}

	private static String quoteOrNull(String value) {
		return value == null ? "null" : "\"" + value + "\"";
	}
}
