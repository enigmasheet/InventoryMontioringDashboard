package com.imd.inventory.supplier;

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
class SupplierApiTest {

	private static final String LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	@Autowired
	private MockMvc mockMvc;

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
	void supplierCrudFlow() throws Exception {
		String name = "Test Supplier " + UUID.randomUUID();
		String renamed = name + " Renamed";

		MvcResult created = createSupplier(body(name, "Asha Rai", "asha@example.com", "+977-9800000000",
				"Kathmandu"));
		long id = idOf(created);

		mockMvc.perform(authorized(get("/api/suppliers/{id}", id)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.name").value(name))
				.andExpect(jsonPath("$.contactName").value("Asha Rai"))
				.andExpect(jsonPath("$.email").value("asha@example.com"))
				.andExpect(jsonPath("$.phone").value("+977-9800000000"))
				.andExpect(jsonPath("$.address").value("Kathmandu"));

		mockMvc.perform(authorized(get("/api/suppliers")).param("search", name))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.content[0].id").value(id))
				.andExpect(jsonPath("$.totalElements").value(1));

		mockMvc.perform(authorized(put("/api/suppliers/{id}", id))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body(renamed, "Bikash Shrestha", null, null, "Lalitpur")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value(renamed))
				.andExpect(jsonPath("$.contactName").value("Bikash Shrestha"))
				.andExpect(jsonPath("$.email").doesNotExist())
				.andExpect(jsonPath("$.phone").doesNotExist())
				.andExpect(jsonPath("$.address").value("Lalitpur"));

		mockMvc.perform(authorized(delete("/api/suppliers/{id}", id)))
				.andExpect(status().isNoContent());

		mockMvc.perform(authorized(get("/api/suppliers/{id}", id)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Not found"))
				.andExpect(jsonPath("$.detail", containsString(String.valueOf(id))));
	}

	@Test
	void createRejectsDuplicateNameIgnoringCaseAndSurroundingSpaces() throws Exception {
		String name = "Test Supplier Duplicate " + UUID.randomUUID();
		createSupplier(body(name, null, null, null, null));

		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("  " + name.toUpperCase(Locale.ROOT) + "  ", null, null, null, null)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.title").value("Conflict"))
				.andExpect(jsonPath("$.detail", containsString("already exists")));

		mockMvc.perform(authorized(get("/api/suppliers")).param("search", name))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(1));
	}

	@Test
	void updateRejectsDuplicateName() throws Exception {
		String firstName = "Test Supplier Update A " + UUID.randomUUID();
		String secondName = "Test Supplier Update B " + UUID.randomUUID();
		long firstId = idOf(createSupplier(body(firstName, null, null, null, null)));
		long secondId = idOf(createSupplier(body(secondName, null, null, null, null)));

		mockMvc.perform(authorized(put("/api/suppliers/{id}", secondId))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body(firstName, null, null, null, null)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail", containsString("already exists")));

		mockMvc.perform(authorized(get("/api/suppliers/{id}", secondId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value(secondName));
	}

	@Test
	void optionalFieldsAreNormalizedToNull() throws Exception {
		String name = "Test Supplier Optional " + UUID.randomUUID();

		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("  " + name + "  ", "   ", null, "   ", "   ")))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.name").value(name))
				.andExpect(jsonPath("$.contactName").doesNotExist())
				.andExpect(jsonPath("$.email").doesNotExist())
				.andExpect(jsonPath("$.phone").doesNotExist())
				.andExpect(jsonPath("$.address").doesNotExist());
	}

	@Test
	void listPaginatesAndSearches() throws Exception {
		String token = "Paging" + UUID.randomUUID();
		createSupplier(body(token + " Alpha", null, null, null, null));
		createSupplier(body(token + " Beta", null, null, null, null));
		createSupplier(body(token + " Gamma", null, null, null, null));

		mockMvc.perform(authorized(get("/api/suppliers"))
						.param("search", token)
						.param("page", "0")
						.param("size", "2"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(2)))
				.andExpect(jsonPath("$.content[0].name").value(token + " Alpha"))
				.andExpect(jsonPath("$.page").value(0))
				.andExpect(jsonPath("$.size").value(2))
				.andExpect(jsonPath("$.totalElements").value(3))
				.andExpect(jsonPath("$.totalPages").value(2))
				.andExpect(jsonPath("$.first").value(true))
				.andExpect(jsonPath("$.last").value(false));

		mockMvc.perform(authorized(get("/api/suppliers"))
						.param("search", token)
						.param("page", "1")
						.param("size", "2"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.content[0].name").value(token + " Gamma"))
				.andExpect(jsonPath("$.first").value(false))
				.andExpect(jsonPath("$.last").value(true));
	}

	@Test
	void createValidatesRequestFields() throws Exception {
		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("   ", null, null, null, null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.name").value("Name is required"));

		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("x".repeat(121), null, null, null, null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.name").value("Name must be at most 120 characters"));

		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Test Supplier " + UUID.randomUUID(), "c".repeat(101), null, null, null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.contactName").value("Contact name must be at most 100 characters"));

		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Test Supplier " + UUID.randomUUID(), null, "not-an-email", null, null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.email").value("Email must be a valid email address"));

		// A syntactically valid address longer than 120 characters isolates the size constraint.
		String longEmail = "e".repeat(64) + "@" + "d".repeat(56) + ".com";
		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Test Supplier " + UUID.randomUUID(), null, longEmail, null, null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.email").value("Email must be at most 120 characters"));

		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Test Supplier " + UUID.randomUUID(), null, null, "9".repeat(31), null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.phone").value("Phone must be at most 30 characters"));

		mockMvc.perform(authorized(post("/api/suppliers"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Test Supplier " + UUID.randomUUID(), null, null, null, "a".repeat(256))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.address").value("Address must be at most 255 characters"));
	}

	@Test
	void getUnknownSupplierReturnsNotFound() throws Exception {
		mockMvc.perform(authorized(get("/api/suppliers/{id}", 999_999_999L)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Not found"));
	}

	@Test
	void endpointsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/suppliers"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/api/suppliers")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Unauthorized " + UUID.randomUUID(), null, null, null, null)))
				.andExpect(status().isUnauthorized());
	}

	private MvcResult createSupplier(String json) throws Exception {
		return mockMvc.perform(post("/api/suppliers")
						.contentType(MediaType.APPLICATION_JSON)
						.content(json)
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isCreated())
				.andExpect(header().string(HttpHeaders.LOCATION, startsWith("/api/suppliers/")))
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

	private static String body(String name, String contactName, String email, String phone, String address) {
		return "{\"name\":\"" + name + "\",\"contactName\":" + quoteOrNull(contactName)
				+ ",\"email\":" + quoteOrNull(email) + ",\"phone\":" + quoteOrNull(phone)
				+ ",\"address\":" + quoteOrNull(address) + "}";
	}

	private static String quoteOrNull(String value) {
		return value == null ? "null" : "\"" + value + "\"";
	}
}
