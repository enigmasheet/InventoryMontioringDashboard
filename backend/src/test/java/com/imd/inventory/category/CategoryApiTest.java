package com.imd.inventory.category;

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
class CategoryApiTest {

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
	void categoryCrudFlow() throws Exception {
		String name = "Test Category " + UUID.randomUUID();
		String renamed = name + " Renamed";

		MvcResult created = createCategory(name, "Created by an integration test");
		long id = idOf(created);

		mockMvc.perform(authorized(get("/api/categories/{id}", id)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.name").value(name));

		mockMvc.perform(authorized(get("/api/categories")).param("search", name))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content", hasSize(1)))
				.andExpect(jsonPath("$.content[0].id").value(id))
				.andExpect(jsonPath("$.totalElements").value(1));

		mockMvc.perform(authorized(put("/api/categories/{id}", id))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body(renamed, null)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value(renamed))
				.andExpect(jsonPath("$.description").doesNotExist());

		mockMvc.perform(authorized(delete("/api/categories/{id}", id)))
				.andExpect(status().isNoContent());

		mockMvc.perform(authorized(get("/api/categories/{id}", id)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Not found"))
				.andExpect(jsonPath("$.detail", containsString(String.valueOf(id))));
	}

	@Test
	void createRejectsDuplicateNameIgnoringCaseAndSurroundingSpaces() throws Exception {
		String name = "Test Duplicate " + UUID.randomUUID();
		createCategory(name, null);

		mockMvc.perform(authorized(post("/api/categories"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("  " + name.toUpperCase(Locale.ROOT) + "  ", null)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.title").value("Conflict"))
				.andExpect(jsonPath("$.detail", containsString("already exists")));

		mockMvc.perform(authorized(get("/api/categories")).param("search", name))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(1));
	}

	@Test
	void updateRejectsDuplicateName() throws Exception {
		String firstName = "Test Update A " + UUID.randomUUID();
		String secondName = "Test Update B " + UUID.randomUUID();
		long firstId = idOf(createCategory(firstName, null));
		long secondId = idOf(createCategory(secondName, null));

		mockMvc.perform(authorized(put("/api/categories/{id}", secondId))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body(firstName, null)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail", containsString("already exists")));

		mockMvc.perform(authorized(get("/api/categories/{id}", secondId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value(secondName));
	}

	@Test
	void listPaginatesAndSearches() throws Exception {
		String token = "Paging" + UUID.randomUUID();
		createCategory(token + " Alpha", null);
		createCategory(token + " Beta", null);
		createCategory(token + " Gamma", null);

		mockMvc.perform(authorized(get("/api/categories"))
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

		mockMvc.perform(authorized(get("/api/categories"))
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
		mockMvc.perform(authorized(post("/api/categories"))
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"name":"   ","description":null}
								"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.name").value("Name is required"));

		mockMvc.perform(authorized(post("/api/categories"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("x".repeat(81), null)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.name").value("Name must be at most 80 characters"));

		mockMvc.perform(authorized(post("/api/categories"))
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Test Description " + UUID.randomUUID(), "y".repeat(256))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors.description")
						.value("Description must be at most 255 characters"));
	}

	@Test
	void getUnknownCategoryReturnsNotFound() throws Exception {
		mockMvc.perform(authorized(get("/api/categories/{id}", 999_999_999L)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.title").value("Not found"));
	}

	@Test
	void endpointsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/categories"))
				.andExpect(status().isUnauthorized());

		mockMvc.perform(post("/api/categories")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body("Unauthorized " + UUID.randomUUID(), null)))
				.andExpect(status().isUnauthorized());
	}

	private MvcResult createCategory(String name, String description) throws Exception {
		return mockMvc.perform(post("/api/categories")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body(name, description))
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isCreated())
				.andExpect(header().string(HttpHeaders.LOCATION, startsWith("/api/categories/")))
				.andExpect(jsonPath("$.id").isNumber())
				.andExpect(jsonPath("$.name").value(name.trim()))
				.andReturn();
	}

	private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder builder) {
		return builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
	}

	private static long idOf(MvcResult result) throws Exception {
		String json = result.getResponse().getContentAsString(StandardCharsets.UTF_8);
		return ((Number) JsonPath.read(json, "$.id")).longValue();
	}

	private static String body(String name, String description) {
		String encodedDescription = description == null ? "null" : "\"" + description + "\"";
		return "{\"name\":\"" + name + "\",\"description\":" + encodedDescription + "}";
	}
}
