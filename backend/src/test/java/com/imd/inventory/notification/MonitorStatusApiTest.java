package com.imd.inventory.notification;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import com.imd.inventory.user.User;
import com.imd.inventory.user.UserRepository;
import com.imd.inventory.user.UserRole;
import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Covers the admin-only monitor status endpoint. Alert writes made by the
 * monitor run in their own transactions, so this class manages its own staff
 * user cleanup instead of wrapping tests in a rollback-only transaction.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MonitorStatusApiTest {

	private static final String ADMIN_LOGIN_BODY = """
			{"username":"test-admin","password":"test-admin-password"}
			""";

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private MonitorRunTracker runTracker;

	@Autowired
	private StockMonitorService stockMonitorService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	private String staffUsername;

	@BeforeEach
	void setUp() {
		runTracker.reset();
	}

	@AfterEach
	void cleanUp() {
		if (staffUsername != null) {
			userRepository.findByUsername(staffUsername).ifPresent(userRepository::delete);
			staffUsername = null;
		}
	}

	@Test
	void statusRequiresAuthentication() throws Exception {
		mockMvc.perform(get("/api/admin/monitor/status"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void statusRejectsStaffUsersWithProblemDetail() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		staffUsername = "status-staff-" + suffix;
		userRepository.save(new User(staffUsername, passwordEncoder.encode("staff-password"), "Status Staff",
				UserRole.STAFF));
		String staffToken = login("""
				{"username":"%s","password":"staff-password"}
				""".formatted(staffUsername));

		mockMvc.perform(get("/api/admin/monitor/status")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + staffToken))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.title").value("Forbidden"))
				.andExpect(jsonPath("$.detail").value("You do not have permission to perform this action"));
	}

	@Test
	void administratorSeesConfigurationAndLatestRunOutcome() throws Exception {
		String adminToken = login(ADMIN_LOGIN_BODY);

		mockMvc.perform(get("/api/admin/monitor/status")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.enabled").value(false))
				.andExpect(jsonPath("$.intervalMs").value(60000))
				.andExpect(jsonPath("$.initialDelayMs").value(15000))
				.andExpect(jsonPath("$.totalRuns").value(0))
				.andExpect(jsonPath("$.lastRun").doesNotExist());

		stockMonitorService.run();

		mockMvc.perform(get("/api/admin/monitor/status")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalRuns").value(1))
				.andExpect(jsonPath("$.lastRun.runNumber").value(1))
				.andExpect(jsonPath("$.lastRun.outcome").value("SUCCESS"))
				.andExpect(jsonPath("$.lastRun.startedAt").isNotEmpty())
				.andExpect(jsonPath("$.lastRun.finishedAt").isNotEmpty())
				.andExpect(jsonPath("$.lastRun.durationMs").isNumber())
				.andExpect(jsonPath("$.lastRun.evaluated").isNumber())
				.andExpect(jsonPath("$.lastRun.created").isNumber())
				.andExpect(jsonPath("$.lastRun.resolved").isNumber())
				.andExpect(jsonPath("$.lastRun.skipped").isNumber())
				.andExpect(jsonPath("$.lastRun.errorMessage").doesNotExist());
	}

	private String login(String body) throws Exception {
		MvcResult result = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isOk())
				.andReturn();
		return JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8), "$.accessToken");
	}
}
