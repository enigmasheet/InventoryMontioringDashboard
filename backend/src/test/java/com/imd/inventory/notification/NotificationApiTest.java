package com.imd.inventory.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.stock.StockMovementRequest;
import com.imd.inventory.stock.StockMovementService;
import com.imd.inventory.stock.StockTransactionRepository;
import com.imd.inventory.stock.StockTransactionType;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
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
 * Exercises the persisted notification API together with the stock monitor.
 * The test is intentionally NOT {@code @Transactional}: the monitor writes each
 * alert in its own {@code REQUIRES_NEW} transaction, so rows commit for real
 * and are removed explicitly in {@link #cleanUp()}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NotificationApiTest {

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
	private NotificationRepository notificationRepository;

	@Autowired
	private StockMonitorService stockMonitorService;

	@Autowired
	private StockMovementService stockMovementService;

	@Autowired
	private StockTransactionRepository stockTransactionRepository;

	private final List<Long> productIds = new ArrayList<>();

	private final List<Long> categoryIds = new ArrayList<>();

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

	@AfterEach
	void cleanUp() {
		notificationRepository.deleteAll();
		for (Long productId : productIds) {
			stockTransactionRepository.deleteAll(stockTransactionRepository
					.findByProductIdOrderByCreatedAtDescIdDesc(productId, Pageable.unpaged()).getContent());
			productRepository.deleteById(productId);
		}
		categoryRepository.deleteAllById(categoryIds);
		productIds.clear();
		categoryIds.clear();
	}

	@Test
	void notificationEndpointsRequireAuthentication() throws Exception {
		mockMvc.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/notifications/unread-count")).andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/notifications/1/read")).andExpect(status().isUnauthorized());
		mockMvc.perform(post("/api/notifications/read-all")).andExpect(status().isUnauthorized());
	}

	@Test
	void monitorCreatesOneAlertPerLowStockProductAndSkipsRepeats() throws Exception {
		Product outOfStock = newProduct("Out Item", 0, 5);
		Product low = newProduct("Low Item", 2, 5);
		newProduct("Healthy Item", 6, 5);

		MonitorRunResult first = stockMonitorService.run();
		assertThat(first).isEqualTo(new MonitorRunResult(2, 2, 0, 0));

		// Re-running while both alerts are unread must not duplicate them.
		MonitorRunResult second = stockMonitorService.run();
		assertThat(second).isEqualTo(new MonitorRunResult(2, 0, 0, 2));
		assertThat(notificationRepository.count()).isEqualTo(2);

		mockMvc.perform(authorized(get("/api/notifications")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(2))
				.andExpect(jsonPath("$.content.length()").value(2))
				// Newest first: the low alert (created second) precedes the out-of-stock alert.
				.andExpect(jsonPath("$.content[0].id").isNumber())
				.andExpect(jsonPath("$.content[0].productId").value(low.getId()))
				.andExpect(jsonPath("$.content[0].productSku").value(low.getSku()))
				.andExpect(jsonPath("$.content[0].productName").value("Low Item"))
				.andExpect(jsonPath("$.content[0].type").value("LOW_STOCK"))
				.andExpect(jsonPath("$.content[0].severity").value("LOW_STOCK"))
				.andExpect(jsonPath("$.content[0].status").value("UNREAD"))
				.andExpect(jsonPath("$.content[0].message")
						.value("Low Item is low on stock: 2 on hand, minimum 5."))
				.andExpect(jsonPath("$.content[0].quantity").value(2))
				.andExpect(jsonPath("$.content[0].threshold").value(5))
				.andExpect(jsonPath("$.content[0].createdAt").isNotEmpty())
				.andExpect(jsonPath("$.content[0].readAt").doesNotExist())
				.andExpect(jsonPath("$.content[1].productId").value(outOfStock.getId()))
				.andExpect(jsonPath("$.content[1].productName").value("Out Item"))
				.andExpect(jsonPath("$.content[1].severity").value("OUT_OF_STOCK"))
				.andExpect(jsonPath("$.content[1].message")
						.value("Out Item is out of stock (0 on hand, minimum 5)."))
				.andExpect(jsonPath("$.content[1].quantity").value(0))
				.andExpect(jsonPath("$.content[1].threshold").value(5));

		mockMvc.perform(authorized(get("/api/notifications").param("status", "UNREAD")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(2));
		mockMvc.perform(authorized(get("/api/notifications").param("status", "READ")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(0));

		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(2));

		// Pagination keeps the newest-first ordering.
		mockMvc.perform(authorized(get("/api/notifications").param("size", "1")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content.length()").value(1))
				.andExpect(jsonPath("$.content[0].productName").value("Low Item"))
				.andExpect(jsonPath("$.page").value(0))
				.andExpect(jsonPath("$.size").value(1))
				.andExpect(jsonPath("$.totalElements").value(2))
				.andExpect(jsonPath("$.totalPages").value(2))
				.andExpect(jsonPath("$.first").value(true))
				.andExpect(jsonPath("$.last").value(false));
		mockMvc.perform(authorized(get("/api/notifications").param("size", "1").param("page", "1")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content[0].productName").value("Out Item"))
				.andExpect(jsonPath("$.first").value(false))
				.andExpect(jsonPath("$.last").value(true));
	}

	@Test
	void markingNotificationsReadUpdatesStatusAndUnreadCount() throws Exception {
		Product first = newProduct("First Low", 1, 3);
		stockMonitorService.run();
		long firstId = notificationRepository.findFirstByProductIdAndTypeOrderByCreatedAtDescIdDesc(first.getId(),
				NotificationType.LOW_STOCK).orElseThrow().getId();

		MvcResult marked = mockMvc.perform(authorized(post("/api/notifications/" + firstId + "/read")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(firstId))
				.andExpect(jsonPath("$.status").value("READ"))
				.andExpect(jsonPath("$.readAt").isNotEmpty())
				.andReturn();
		String readAt = JsonPath.read(marked.getResponse().getContentAsString(StandardCharsets.UTF_8),
				"$.readAt");

		// Acknowledging twice is idempotent and preserves the original read timestamp.
		mockMvc.perform(authorized(post("/api/notifications/" + firstId + "/read")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("READ"))
				.andExpect(jsonPath("$.readAt").value(readAt));
		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(0));
		mockMvc.perform(authorized(get("/api/notifications").param("status", "READ")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(1))
				.andExpect(jsonPath("$.content[0].id").value(firstId));
		mockMvc.perform(authorized(get("/api/notifications").param("status", "UNREAD")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(0));

		// Nothing unread: mark-all-read reports zero updates.
		mockMvc.perform(authorized(post("/api/notifications/read-all")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.updated").value(0));

		Product second = newProduct("Second Low", 2, 4);
		stockMonitorService.run();
		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(1));

		mockMvc.perform(authorized(post("/api/notifications/read-all")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.updated").value(1));
		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(0));
		mockMvc.perform(authorized(get("/api/notifications").param("status", "READ")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(2));
		assertThat(notificationRepository.findFirstByProductIdAndTypeOrderByCreatedAtDescIdDesc(second.getId(),
				NotificationType.LOW_STOCK).orElseThrow().getReadAt()).isNotNull();

		mockMvc.perform(authorized(post("/api/notifications/999999999/read")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("Notification 999999999 was not found"));
	}

	@Test
	void acknowledgedAlertIsRecreatedOnlyAfterStockChanges() throws Exception {
		Product product = newProduct("Restock Me", 2, 5);

		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 1, 0, 0));
		Notification first = latestNotification(product.getId());
		long firstId = first.getId();
		mockMvc.perform(authorized(post("/api/notifications/" + firstId + "/read")))
				.andExpect(status().isOk());

		// Stock is unchanged since the alert was created, so the acknowledgement sticks.
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 0, 0, 1));
		assertThat(notificationRepository.count()).isEqualTo(1);
		Instant updatedBeforeMovement = productRepository.findById(product.getId()).orElseThrow().getUpdatedAt();

		// A committed stock movement re-evaluates alerts promptly and re-arms the low-stock alert.
		stockMovementService.record(new StockMovementRequest(product.getId(), StockTransactionType.STOCK_OUT, 1,
				"Picked for order"), "test-admin");
		assertThat(notificationRepository.count()).isEqualTo(2);
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 0, 0, 1));

		Notification second = latestNotification(product.getId());
		assertThat(second.getId()).isNotEqualTo(firstId);
		assertThat(second.getStatus()).isEqualTo(NotificationStatus.UNREAD);
		assertThat(second.getMessage()).isEqualTo("Restock Me is low on stock: 1 on hand, minimum 5.");
		assertThat(second.getQuantity()).isEqualTo(1);
		assertThat(second.getThreshold()).isEqualTo(5);
		assertThat(second.getCreatedAt()).isAfter(first.getCreatedAt());
		assertThat(productRepository.findById(product.getId()).orElseThrow().getUpdatedAt())
				.isAfter(updatedBeforeMovement);

		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(1));
		mockMvc.perform(authorized(get("/api/notifications")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(2))
				.andExpect(jsonPath("$.content[0].id").value(second.getId()))
				.andExpect(jsonPath("$.content[0].status").value("UNREAD"))
				.andExpect(jsonPath("$.content[0].severity").value("LOW_STOCK"))
				.andExpect(jsonPath("$.content[1].id").value(firstId))
				.andExpect(jsonPath("$.content[1].status").value("READ"))
				.andExpect(jsonPath("$.content[1].message").value(containsString("2 on hand")));

		// Acknowledging the refreshed alert sticks until the next stock change.
		mockMvc.perform(authorized(post("/api/notifications/" + second.getId() + "/read")))
				.andExpect(status().isOk());
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 0, 0, 1));
		assertThat(notificationRepository.count()).isEqualTo(2);
	}

	@Test
	void recoveryResolvesActiveAlertAndLaterDropRaisesAFreshOne() throws Exception {
		Product product = newProduct("Recoverable", 2, 5);
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 1, 0, 0));
		long firstId = latestNotification(product.getId()).getId();

		// Stock recovers above the minimum: the committed movement resolves the active alert.
		stockMovementService.record(new StockMovementRequest(product.getId(), StockTransactionType.STOCK_IN, 4,
				"Restocked"), "test-admin");
		Notification resolved = latestNotification(product.getId());
		assertThat(resolved.getId()).isEqualTo(firstId);
		assertThat(resolved.getStatus()).isEqualTo(NotificationStatus.RESOLVED);
		assertThat(resolved.getResolvedAt()).isNotNull();
		assertThat(resolved.getReadAt()).isNull();
		Instant resolvedAt = resolved.getResolvedAt();

		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(0));
		mockMvc.perform(authorized(get("/api/notifications").param("status", "RESOLVED")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalElements").value(1))
				.andExpect(jsonPath("$.content[0].id").value(firstId))
				.andExpect(jsonPath("$.content[0].status").value("RESOLVED"))
				.andExpect(jsonPath("$.content[0].resolvedAt").isNotEmpty())
				.andExpect(jsonPath("$.content[0].readAt").doesNotExist());

		// Marking a resolved alert read is idempotent and keeps its resolved state.
		mockMvc.perform(authorized(post("/api/notifications/" + firstId + "/read")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("RESOLVED"))
				.andExpect(jsonPath("$.resolvedAt").value(resolvedAt.toString()));
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(0, 0, 0, 0));
		assertThat(notificationRepository.count()).isEqualTo(1);

		// Another drop below the minimum creates a fresh alert despite the resolved history.
		stockMovementService.record(new StockMovementRequest(product.getId(), StockTransactionType.STOCK_OUT, 3,
				"Picked again"), "test-admin");
		assertThat(notificationRepository.count()).isEqualTo(2);
		Notification second = latestNotification(product.getId());
		assertThat(second.getId()).isNotEqualTo(firstId);
		assertThat(second.getStatus()).isEqualTo(NotificationStatus.UNREAD);
		assertThat(second.getQuantity()).isEqualTo(3);
		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(1));
	}

	@Test
	void readAlertBecomesResolvedOnRecoveryKeepingReadTimestamp() throws Exception {
		Product product = newProduct("Read Then Recovered", 1, 4);
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 1, 0, 0));
		long id = latestNotification(product.getId()).getId();
		mockMvc.perform(authorized(post("/api/notifications/" + id + "/read")))
				.andExpect(status().isOk());
		Instant readAt = latestNotification(product.getId()).getReadAt();

		stockMovementService.record(new StockMovementRequest(product.getId(), StockTransactionType.STOCK_IN, 6,
				"Supplier delivery"), "test-admin");
		Notification resolved = latestNotification(product.getId());
		assertThat(resolved.getStatus()).isEqualTo(NotificationStatus.RESOLVED);
		assertThat(resolved.getReadAt()).isEqualTo(readAt);
		assertThat(resolved.getResolvedAt()).isNotNull();

		// RESOLVED is not counted by mark-all-read and is excluded from unread totals.
		mockMvc.perform(authorized(post("/api/notifications/read-all")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.updated").value(0));
		mockMvc.perform(authorized(get("/api/notifications/unread-count")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.count").value(0));
	}

	@Test
	void monitorResolvesActiveAlertWhenProductRecoversWithoutMovementEvent() throws Exception {
		Product product = newProduct("Threshold Edit", 2, 5);
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 1, 0, 0));
		long id = latestNotification(product.getId()).getId();

		// Simulate a catalog edit raising the product above its minimum without a stock movement.
		Product loaded = productRepository.findById(product.getId()).orElseThrow();
		loaded.setQuantityOnHand(9);
		productRepository.saveAndFlush(loaded);

		// The monitor includes products with active alerts even when they are no longer low-stock.
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(1, 0, 1, 0));
		Notification resolved = notificationRepository.findById(id).orElseThrow();
		assertThat(resolved.getStatus()).isEqualTo(NotificationStatus.RESOLVED);
		assertThat(resolved.getResolvedAt()).isNotNull();
	}

	@Test
	void monitorDoesNothingWhenNoProductIsLow() {
		newProduct("Plenty", 10, 5);

		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(0, 0, 0, 0));
		assertThat(notificationRepository.count()).isZero();
	}

	private Notification latestNotification(Long productId) {
		return notificationRepository.findFirstByProductIdAndTypeOrderByCreatedAtDescIdDesc(productId,
				NotificationType.LOW_STOCK).orElseThrow();
	}

	private Product newProduct(String name, int quantityOnHand, int minimumStockLevel) {
		Category category = categoryRepository.saveAndFlush(new Category(
				"Notification Category " + UUID.randomUUID(), null));
		categoryIds.add(category.getId());
		Product product = productRepository.saveAndFlush(new Product(
				"NTC-" + UUID.randomUUID().toString().substring(0, 8), name, null, category, null,
				new BigDecimal("19.50"), quantityOnHand, minimumStockLevel));
		productIds.add(product.getId());
		return product;
	}

	private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder builder) {
		return builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
	}
}
