package com.imd.inventory.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import com.jayway.jsonpath.JsonPath;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

/**
 * Security regression tests for the stateless JWT filter chain and the RFC 9457
 * error contract on framework-level failures.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityHardeningTest {

	private static final String TEST_SECRET = "YWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWFhYWE=";

	private static final String TEST_ISSUER = "inventory-dashboard-api-test";

	@Autowired
	private MockMvc mockMvc;

	@Test
	void protectedApiEndpointsRejectMissingToken() throws Exception {
		List<String> getEndpoints = List.of(
				"/api/auth/me",
				"/api/categories",
				"/api/categories/1",
				"/api/suppliers",
				"/api/suppliers/1",
				"/api/products",
				"/api/products/1",
				"/api/stock-movements",
				"/api/dashboard/summary",
				"/api/analytics/inventory",
				"/api/admin/monitor/status",
				"/api/notifications",
				"/api/notifications/unread-count",
				"/api/reports",
				"/api/reports/1",
				"/api/reports/1/download",
				"/actuator/info");
		for (String path : getEndpoints) {
			mockMvc.perform(get(path))
					.andExpect(status().isUnauthorized());
		}

		List<String> postEndpoints = List.of(
				"/api/categories",
				"/api/suppliers",
				"/api/products",
				"/api/stock-movements",
				"/api/notifications/1/read",
				"/api/notifications/read-all",
				"/api/reports");
		for (String path : postEndpoints) {
			mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content("{}"))
					.andExpect(status().isUnauthorized());
		}
	}

	@Test
	void onlyLoginAndHealthArePublicAndOtherActuatorEndpointsStayHidden() throws Exception {
		mockMvc.perform(get("/actuator/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"))
				.andExpect(jsonPath("$.components").doesNotExist())
				.andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("diskSpace"))));

		mockMvc.perform(get("/actuator/info"))
				.andExpect(status().isUnauthorized());

		String token = login();

		mockMvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.username").value("test-admin"));

		for (String path : List.of("/actuator/env", "/actuator/configprops", "/actuator/beans",
				"/actuator/metrics")) {
			mockMvc.perform(get(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
					.andExpect(status().isNotFound());
		}
	}

	@Test
	void rejectsExpiredWrongIssuerWrongSecretAndTamperedTokens() throws Exception {
		Instant now = Instant.now();

		assertThat(statusOf(token("test-admin", TEST_ISSUER, now.plusSeconds(300), TEST_SECRET)))
				.isEqualTo(200);
		assertThat(statusOf(token("test-admin", TEST_ISSUER, now.minusSeconds(60), TEST_SECRET)))
				.isEqualTo(401);
		assertThat(statusOf(token("test-admin", "some-other-issuer", now.plusSeconds(300), TEST_SECRET)))
				.isEqualTo(401);
		String otherSecret = Base64.getEncoder()
				.encodeToString("bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb".getBytes(StandardCharsets.UTF_8));
		assertThat(statusOf(token("test-admin", TEST_ISSUER, now.plusSeconds(300), otherSecret)))
				.isEqualTo(401);

		String valid = login();
		String tampered = valid.substring(0, valid.length() - 2) + (valid.endsWith("AA") ? "BB" : "AA");
		assertThat(statusOf(tampered)).isEqualTo(401);
		assertThat(statusOf("not-a-jwt")).isEqualTo(401);
	}

	@Test
	void doesNotGrantCorsHeadersToCrossOriginCallers() throws Exception {
		String token = login();

		mockMvc.perform(get("/api/reports")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
						.header(HttpHeaders.ORIGIN, "https://evil.example"))
				.andExpect(status().isOk())
				.andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));

		mockMvc.perform(options("/api/reports")
						.header(HttpHeaders.ORIGIN, "https://evil.example")
						.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
				.andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
	}

	@Test
	void frameworkLevelErrorsUseProblemJsonWhenAuthenticated() throws Exception {
		String token = login();

		mockMvc.perform(get("/api/does-not-exist").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
				.andExpect(status().isNotFound())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

		mockMvc.perform(post("/api/reports")
						.header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
						.contentType(MediaType.TEXT_PLAIN)
						.content("not json"))
				.andExpect(status().isUnsupportedMediaType())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

		mockMvc.perform(delete("/api/auth/login"))
				.andExpect(status().isMethodNotAllowed())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
	}

	private int statusOf(String bearerToken) throws Exception {
		return mockMvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken))
				.andReturn()
				.getResponse()
				.getStatus();
	}

	private String login() throws Exception {
		MvcResult result = mockMvc.perform(post("/api/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"username":"test-admin","password":"test-admin-password"}
								"""))
				.andExpect(status().isOk())
				.andReturn();
		return JsonPath.read(result.getResponse().getContentAsString(), "$.accessToken");
	}

	private String token(String subject, String issuer, Instant expiresAt, String secretBase64) {
		SecretKey key = new SecretKeySpec(Base64.getDecoder().decode(secretBase64), "HmacSHA256");
		JwtEncoder encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer(issuer)
				.subject(subject)
				.issuedAt(Instant.now().minusSeconds(120))
				.expiresAt(expiresAt)
				.claim("roles", List.of("ADMIN"))
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}
}
