package com.imd.inventory.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.ActiveProfiles;

/**
 * Runs the stock monitor from several threads against real committed data.
 * The database's partial unique index and the writer's dedupe check must leave
 * exactly one unread alert per low-stock product even when runs overlap.
 */
@SpringBootTest
@ActiveProfiles("test")
class StockMonitorConcurrencyTest {

	@Autowired
	private StockMonitorService stockMonitorService;

	@Autowired
	private NotificationRepository notificationRepository;

	@Autowired
	private ProductRepository productRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	private final List<Long> productIds = new ArrayList<>();

	private final List<Long> categoryIds = new ArrayList<>();

	@AfterEach
	void cleanUp() {
		notificationRepository.deleteAll();
		productRepository.deleteAllById(productIds);
		categoryRepository.deleteAllById(categoryIds);
		productIds.clear();
		categoryIds.clear();
	}

	@Test
	void overlappingMonitorRunsInsertExactlyOneUnreadAlertPerProduct() throws Exception {
		Product outOfStock = newProduct(0, 5);
		Product veryLow = newProduct(1, 4);
		Product low = newProduct(3, 6);
		List<Long> lowStockIds = List.of(outOfStock.getId(), veryLow.getId(), low.getId());

		int workers = 6;
		List<MonitorRunResult> results = runConcurrently(workers, stockMonitorService::run);

		assertThat(results).hasSize(workers).doesNotContainNull();
		assertThat(results).allSatisfy(result -> assertThat(result.evaluated()).isEqualTo(3));
		assertThat(results.stream().mapToInt(MonitorRunResult::created).sum()).isEqualTo(3);
		assertThat(results.stream().mapToInt(MonitorRunResult::resolved).sum()).isZero();
		assertThat(results.stream().mapToInt(MonitorRunResult::skipped).sum())
				.isEqualTo(workers * 3 - 3);

		List<Notification> stored = notificationRepository.findAll();
		assertThat(stored).hasSize(3);
		assertThat(stored).extracting(notification -> notification.getProduct().getId())
				.containsExactlyInAnyOrderElementsOf(lowStockIds);
		assertThat(stored).allSatisfy(notification -> {
			assertThat(notification.getStatus()).isEqualTo(NotificationStatus.UNREAD);
			assertThat(notification.getType()).isEqualTo(NotificationType.LOW_STOCK);
		});
		assertThat(stored).filteredOn(notification -> notification.getProduct().getId().equals(outOfStock.getId()))
				.singleElement()
				.satisfies(notification -> {
					assertThat(notification.getQuantity()).isZero();
					assertThat(notification.getMessage()).contains("is out of stock (0 on hand, minimum 5).");
				});

		// A subsequent single run has nothing new to insert.
		assertThat(stockMonitorService.run()).isEqualTo(new MonitorRunResult(3, 0, 0, 3));
		assertThat(notificationRepository.count()).isEqualTo(3);
	}

	private List<MonitorRunResult> runConcurrently(int workers, java.util.function.Supplier<MonitorRunResult> task)
			throws Exception {
		ExecutorService executor = Executors.newFixedThreadPool(workers);
		CountDownLatch ready = new CountDownLatch(workers);
		CountDownLatch start = new CountDownLatch(1);
		try {
			List<Future<MonitorRunResult>> futures = new ArrayList<>();
			for (int i = 0; i < workers; i++) {
				futures.add(executor.submit(() -> {
					ready.countDown();
					start.await();
					return task.get();
				}));
			}
			assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
			start.countDown();

			List<MonitorRunResult> results = new ArrayList<>();
			for (Future<MonitorRunResult> future : futures) {
				results.add(future.get(30, TimeUnit.SECONDS));
			}
			return results;
		}
		finally {
			executor.shutdownNow();
			executor.awaitTermination(10, TimeUnit.SECONDS);
		}
	}

	private Product newProduct(int quantityOnHand, int minimumStockLevel) {
		Category category = categoryRepository.saveAndFlush(new Category(
				"Monitor Concurrency Category " + UUID.randomUUID(), null));
		categoryIds.add(category.getId());
		Product product = productRepository.saveAndFlush(new Product(
				"MON-" + UUID.randomUUID().toString().substring(0, 8),
				"Monitor Concurrency Product " + UUID.randomUUID(), null, category, null,
				new BigDecimal("7.25"), quantityOnHand, minimumStockLevel));
		productIds.add(product.getId());
		return product;
	}
}
