package com.imd.inventory.stock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.common.web.BusinessValidationException;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.ActiveProfiles;

/**
 * Exercises pessimistic locking with real, separately committed transactions.
 * The test is intentionally NOT {@code @Transactional} so that worker threads
 * can observe each other's committed stock movements.
 */
@SpringBootTest
@ActiveProfiles("test")
class StockMovementConcurrencyTest {

	private static final String ACTOR = "test-admin";

	@Autowired
	private StockMovementService stockMovementService;

	@Autowired
	private ProductRepository productRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private StockTransactionRepository stockTransactionRepository;

	private final List<Long> productIds = new ArrayList<>();

	private final List<Long> categoryIds = new ArrayList<>();

	@AfterEach
	void cleanUp() {
		for (Long productId : productIds) {
			stockTransactionRepository.deleteAll(stockTransactionRepository
					.findByProductIdOrderByCreatedAtDescIdDesc(productId, Pageable.unpaged()).getContent());
			productRepository.deleteById(productId);
		}
		categoryRepository.deleteAllById(categoryIds);
	}

	@Test
	void concurrentStockInNeverLosesAQuantityUpdate() throws Exception {
		Product product = newProduct(0, 0);
		int workers = 8;

		List<Throwable> failures = runConcurrently(workers,
				i -> () -> stockMovementService.record(
						new StockMovementRequest(product.getId(), StockTransactionType.STOCK_IN, 1, null), ACTOR));

		assertThat(failures).isEmpty();
		assertThat(productRepository.findById(product.getId()).orElseThrow().getQuantityOnHand())
				.isEqualTo(workers);

		List<StockMovementResponse> ledger = stockMovementService.list(product.getId(), null,
				Pageable.unpaged()).content();
		assertThat(ledger).hasSize(workers);
		// Pessimistic locking serialized the movements, so every previous/new pair is unique and gapless.
		assertThat(ledger).extracting(StockMovementResponse::previousQuantity)
				.containsExactlyInAnyOrderElementsOf(IntStream.range(0, workers).boxed().toList());
		assertThat(ledger).extracting(StockMovementResponse::newQuantity)
				.containsExactlyInAnyOrderElementsOf(IntStream.rangeClosed(1, workers).boxed().toList());
	}

	@Test
	void concurrentStockOutNeverOversellsTheAvailableQuantity() throws Exception {
		int available = 10;
		int workers = 14;
		Product product = newProduct(available, 0);

		List<Throwable> failures = runConcurrently(workers,
				i -> () -> stockMovementService.record(
						new StockMovementRequest(product.getId(), StockTransactionType.STOCK_OUT, 1, null), ACTOR));

		// Exactly the requests that exceeded the remaining stock fail; none corrupt the count.
		assertThat(failures).hasSize(workers - available).allSatisfy(failure -> {
			assertThat(failure).isInstanceOf(BusinessValidationException.class);
			assertThat(failure.getMessage()).startsWith("Insufficient stock: only ");
		});
		assertThat(productRepository.findById(product.getId()).orElseThrow().getQuantityOnHand()).isZero();

		List<StockMovementResponse> ledger = stockMovementService.list(product.getId(), null,
				Pageable.unpaged()).content();
		assertThat(ledger).hasSize(available);
		assertThat(ledger).allSatisfy(movement -> {
			assertThat(movement.previousQuantity() - movement.newQuantity()).isEqualTo(1);
			assertThat(movement.quantity()).isEqualTo(1);
		});
		assertThat(ledger).extracting(StockMovementResponse::newQuantity)
				.containsExactlyInAnyOrderElementsOf(IntStream.range(0, available).boxed().toList());
	}

	@Test
	void stockOutFailsWithoutSideEffectsWhenQuantityExceedsStock() {
		Product product = newProduct(6, 0);

		assertThatThrownBy(() -> stockMovementService.record(
				new StockMovementRequest(product.getId(), StockTransactionType.STOCK_OUT, 7, null), ACTOR))
				.isInstanceOf(BusinessValidationException.class)
				.hasMessage("Insufficient stock: only 6 units are available.");

		assertThat(productRepository.findById(product.getId()).orElseThrow().getQuantityOnHand()).isEqualTo(6);
		assertThat(stockMovementService.list(product.getId(), null, Pageable.unpaged()).content()).isEmpty();
	}

	private interface WorkerFactory {
		Runnable create(int index);
	}

	private static List<Throwable> runConcurrently(int workers, WorkerFactory factory) throws Exception {
		ExecutorService executor = Executors.newFixedThreadPool(workers);
		CountDownLatch ready = new CountDownLatch(workers);
		CountDownLatch start = new CountDownLatch(1);
		try {
			List<Future<Throwable>> futures = new ArrayList<>();
			for (int i = 0; i < workers; i++) {
				Runnable task = factory.create(i);
				futures.add(executor.submit(() -> {
					ready.countDown();
					start.await();
					try {
						task.run();
						return null;
					}
					catch (Throwable failure) {
						return failure;
					}
				}));
			}
			assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
			start.countDown();

			List<Throwable> failures = new ArrayList<>();
			for (Future<Throwable> future : futures) {
				Throwable failure = future.get(30, TimeUnit.SECONDS);
				if (failure != null) {
					failures.add(failure);
				}
			}
			return failures;
		}
		finally {
			executor.shutdownNow();
			executor.awaitTermination(10, TimeUnit.SECONDS);
		}
	}

	private Product newProduct(int quantityOnHand, int minimumStockLevel) {
		Category category = categoryRepository.saveAndFlush(new Category(
				"Stock Concurrency Category " + UUID.randomUUID(), null));
		categoryIds.add(category.getId());
		Product product = productRepository.saveAndFlush(new Product(
				"CON-" + UUID.randomUUID().toString().substring(0, 8),
				"Stock Concurrency Product " + UUID.randomUUID(), null, category, null,
				new BigDecimal("9.99"), quantityOnHand, minimumStockLevel));
		productIds.add(product.getId());
		return product;
	}
}
