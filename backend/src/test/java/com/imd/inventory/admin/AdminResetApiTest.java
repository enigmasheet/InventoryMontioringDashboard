package com.imd.inventory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import com.imd.inventory.user.User;
import com.imd.inventory.user.UserRepository;
import com.imd.inventory.user.UserRole;
import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AdminResetApiTest {

	private static final String ADMIN_LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	private String adminToken;

	@BeforeEach
	void signIn() throws Exception {
		adminToken = login(ADMIN_LOGIN_BODY);
	}

	@Test
	void requiresAuthentication() throws Exception {
		mockMvc.perform(post("/api/admin/reset"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void rejectsStaffUsersWithProblemDetail() throws Exception {
		String suffix = uniqueSuffix();
		String password = "staff-password";
		userRepository.save(new User("staff-" + suffix, passwordEncoder.encode(password),
				"Reset Staff", UserRole.STAFF));
		String staffToken = login("""
				{"username":"staff-%s","password":"%s"}
				""".formatted(suffix, password));
		String sku = "STAFF-KEEP-" + suffix;
		seedBusinessGraph(sku);

		mockMvc.perform(post("/api/admin/reset").header("Authorization", "Bearer " + staffToken))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.title").value("Forbidden"))
				.andExpect(jsonPath("$.detail").value("You do not have permission to perform this action"));

		assertThat(countProductsWithSku(sku)).isEqualTo(1);
	}

	@Test
	void resetClearsBusinessTablesKeepsUsersAndRestartsIdentity() throws Exception {
		String sku = "RESET-ALL-" + uniqueSuffix();
		seedBusinessGraph(sku);
		long usersBefore = count("users");
		long adminId = userRepository.findByUsername("test-admin").orElseThrow().getId();

		MvcResult result = mockMvc.perform(post("/api/admin/reset")
						.header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productsDeleted").isNumber())
				.andExpect(jsonPath("$.usersPreserved").value(usersBefore))
				.andReturn();

		long demandHistoryDeleted = number(result, "$.demandHistoryDeleted");
		long notificationsDeleted = number(result, "$.notificationsDeleted");
		long reportJobsDeleted = number(result, "$.reportJobsDeleted");
		long stockMovementsDeleted = number(result, "$.stockMovementsDeleted");
		long productsDeleted = number(result, "$.productsDeleted");
		long suppliersDeleted = number(result, "$.suppliersDeleted");
		long categoriesDeleted = number(result, "$.categoriesDeleted");
		assertThat(demandHistoryDeleted).isGreaterThanOrEqualTo(1);
		assertThat(notificationsDeleted).isGreaterThanOrEqualTo(1);
		assertThat(reportJobsDeleted).isGreaterThanOrEqualTo(1);
		assertThat(stockMovementsDeleted).isGreaterThanOrEqualTo(1);
		assertThat(productsDeleted).isGreaterThanOrEqualTo(1);
		assertThat(suppliersDeleted).isGreaterThanOrEqualTo(1);
		assertThat(categoriesDeleted).isGreaterThanOrEqualTo(1);

		assertThat(count("demand_history")).isZero();
		assertThat(count("notifications")).isZero();
		assertThat(count("report_jobs")).isZero();
		assertThat(count("stock_transactions")).isZero();
		assertThat(count("products")).isZero();
		assertThat(count("suppliers")).isZero();
		assertThat(count("categories")).isZero();
		assertThat(count("users")).isEqualTo(usersBefore);
		assertThat(userRepository.findById(adminId)).isPresent();

		// The existing administrator token still works after the reset.
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
						.get("/api/auth/me").header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.username").value("test-admin"));

		// Identity sequences restart at 1 for a clean demo workspace.
		Long nextCategoryId = jdbcTemplate.queryForObject("""
				insert into categories (name, description, created_at, updated_at)
				values (?, null, now(), now()) returning id
				""", Long.class, "Fresh Category " + sku);
		assertThat(nextCategoryId).isEqualTo(1L);

		// A second reset on the already clean database is idempotent.
		mockMvc.perform(post("/api/admin/reset").header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.productsDeleted").value(0))
				.andExpect(jsonPath("$.categoriesDeleted").value(1))
				.andExpect(jsonPath("$.suppliersDeleted").value(0))
				.andExpect(jsonPath("$.demandHistoryDeleted").value(0))
				.andExpect(jsonPath("$.notificationsDeleted").value(0))
				.andExpect(jsonPath("$.reportJobsDeleted").value(0))
				.andExpect(jsonPath("$.stockMovementsDeleted").value(0))
				.andExpect(jsonPath("$.usersPreserved").value(usersBefore));
	}

	@Test
	void resetCoversEveryBusinessTableInTheSchema() {
		List<String> schemaTables = jdbcTemplate.queryForList("""
				select table_name
				from information_schema.tables
				where table_schema = current_schema()
				  and table_type = 'BASE TABLE'
				  and table_name not in ('users', 'flyway_schema_history')
				order by table_name
				""", String.class);

		assertThat(schemaTables)
				.containsExactlyInAnyOrderElementsOf(DemoResetService.resetTables())
				.doesNotContain("users", "flyway_schema_history");
	}

	@Test
	void resetReturnsConflictWhileAReportJobIsActive() throws Exception {
		String sku = "RESET-BUSY-" + uniqueSuffix();
		String productName = seedBusinessGraph(sku);
		long adminId = userRepository.findByUsername("test-admin").orElseThrow().getId();
		jdbcTemplate.update("""
				insert into report_jobs (report_type, status, requested_by, created_at)
				values ('INVENTORY_SUMMARY', 'PENDING', ?, now())
				""", adminId);

		mockMvc.perform(post("/api/admin/reset").header("Authorization", "Bearer " + adminToken))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.title").value("Reset unavailable"))
				.andExpect(jsonPath("$.detail").value(
						"Report generation is in progress. Wait for active reports to finish and try again."));

		assertThat(countProductsWithSku(sku)).isEqualTo(1);
		assertThat(productName).isNotBlank();
	}

	private String seedBusinessGraph(String sku) {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		long adminId = userRepository.findByUsername("test-admin").orElseThrow().getId();
		Long categoryId = jdbcTemplate.queryForObject("""
				insert into categories (name, description, created_at, updated_at)
				values (?, 'Reset test', now(), now()) returning id
				""", Long.class, "Reset Category " + suffix);
		Long supplierId = jdbcTemplate.queryForObject("""
				insert into suppliers (name, contact_name, email, phone, address, created_at, updated_at)
				values (?, 'Contact', 'reset@example.test', '555-0100', 'Test address', now(), now())
				returning id
				""", Long.class, "Reset Supplier " + suffix);
		String productName = "Reset Product " + suffix;
		Long productId = jdbcTemplate.queryForObject("""
				insert into products (sku, name, description, category_id, supplier_id, unit_price,
				                       quantity_on_hand, minimum_stock_level, version, created_at, updated_at)
				values (?, ?, null, ?, ?, 1.20, 5, 10, 0, now(), now()) returning id
				""", Long.class, sku, productName, categoryId, supplierId);
		jdbcTemplate.update("""
				insert into demand_history (product_id, period_start, demand_quantity, created_at, updated_at)
				values (?, DATE '2024-01-01', 10, now(), now())
				""", productId);
		jdbcTemplate.update("""
				insert into stock_transactions (product_id, type, quantity, previous_quantity, new_quantity,
				                                note, performed_by, created_at)
				values (?, 'STOCK_IN', 5, 0, 5, 'Reset test', ?, now())
				""", productId, adminId);
		jdbcTemplate.update("""
				insert into notifications (product_id, type, status, message, quantity, threshold, created_at)
				values (?, 'LOW_STOCK', 'UNREAD', 'Low stock', 5, 10, now())
				""", productId);
		jdbcTemplate.update("""
				insert into report_jobs (report_type, status, requested_by, file_name, content, row_count,
				                         created_at, completed_at)
				values ('INVENTORY_SUMMARY', 'COMPLETED', ?, 'reset-test.csv', 'csv-content', 1, now(), now())
				""", adminId);
		return productName;
	}

	private String login(String body) throws Exception {
		MvcResult result = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isOk())
				.andReturn();
		return JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8),
				"$.accessToken");
	}

	private long count(String table) {
		Long count = jdbcTemplate.queryForObject("select count(*) from " + table, Long.class);
		return count == null ? 0 : count;
	}

	private long countProductsWithSku(String sku) {
		Long count = jdbcTemplate.queryForObject(
				"select count(*) from products where sku = ?", Long.class, sku);
		return count == null ? 0 : count;
	}

	private static long number(MvcResult result, String path) throws Exception {
		Number value = JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8), path);
		return value.longValue();
	}

	private static String uniqueSuffix() {
		return UUID.randomUUID().toString().substring(0, 8);
	}
}
