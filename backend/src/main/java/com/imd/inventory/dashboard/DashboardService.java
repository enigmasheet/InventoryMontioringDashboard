package com.imd.inventory.dashboard;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.common.web.BusinessValidationException;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.product.ProductRepository.CategoryStockTotal;
import com.imd.inventory.stock.StockMovementMapper;
import com.imd.inventory.stock.StockMovementResponse;
import com.imd.inventory.stock.StockTransactionRepository;
import com.imd.inventory.stock.StockTransactionRepository.MovementFact;
import com.imd.inventory.supplier.SupplierRepository;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {

	static final Set<Integer> ALLOWED_TREND_DAYS = Set.of(7, 14, 30, 90);

	static final int DEFAULT_TREND_DAYS = 14;

	static final int RECENT_MOVEMENT_LIMIT = 8;

	static final int LOW_STOCK_LIMIT = 8;

	private static final BigDecimal ZERO_MONEY = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

	private final ProductRepository productRepository;

	private final CategoryRepository categoryRepository;

	private final SupplierRepository supplierRepository;

	private final StockTransactionRepository stockTransactionRepository;

	public DashboardService(ProductRepository productRepository, CategoryRepository categoryRepository,
			SupplierRepository supplierRepository, StockTransactionRepository stockTransactionRepository) {
		this.productRepository = productRepository;
		this.categoryRepository = categoryRepository;
		this.supplierRepository = supplierRepository;
		this.stockTransactionRepository = stockTransactionRepository;
	}

	@Transactional(readOnly = true)
	public DashboardSummaryResponse summary() {
		return summary(DEFAULT_TREND_DAYS);
	}

	@Transactional(readOnly = true)
	public DashboardSummaryResponse summary(int days) {
		if (!ALLOWED_TREND_DAYS.contains(days)) {
			throw new BusinessValidationException("days", "Days must be one of 7, 14, 30, or 90.");
		}
		LocalDate today = LocalDate.now(ZoneOffset.UTC);
		LocalDate firstTrendDay = today.minusDays(days - 1L);

		long totalProducts = productRepository.count();
		long totalCategories = categoryRepository.count();
		long totalSuppliers = supplierRepository.count();
		long totalUnitsOnHand = zeroIfNull(productRepository.sumQuantityOnHand());
		BigDecimal totalStockValue = money(productRepository.sumInventoryValue());
		long lowStockCount = productRepository.countLowStock();
		long outOfStockCount = productRepository.countOutOfStock();
		long totalMovements = stockTransactionRepository.count();

		List<DashboardSummaryResponse.CategoryStock> stockByCategory = productRepository.summarizeStockByCategory()
				.stream()
				.map(DashboardService::toCategoryStock)
				.toList();

		List<DashboardSummaryResponse.MovementTrendPoint> movementTrend = buildMovementTrend(firstTrendDay, today,
				days);

		List<DashboardSummaryResponse.LowStockProduct> lowStockProducts = productRepository.findLowStockProducts()
				.stream()
				.limit(LOW_STOCK_LIMIT)
				.map(DashboardService::toLowStockProduct)
				.toList();

		List<StockMovementResponse> recentMovements = stockTransactionRepository
				.findAllByOrderByCreatedAtDescIdDesc(PageRequest.of(0, RECENT_MOVEMENT_LIMIT))
				.map(StockMovementMapper::toResponse)
				.getContent();

		return new DashboardSummaryResponse(totalProducts, totalCategories, totalSuppliers, totalUnitsOnHand,
				totalStockValue, lowStockCount, outOfStockCount, totalMovements, days, stockByCategory, movementTrend,
				lowStockProducts, recentMovements);
	}

	private List<DashboardSummaryResponse.MovementTrendPoint> buildMovementTrend(LocalDate firstDay,
			LocalDate lastDay, int days) {
		Instant start = firstDay.atStartOfDay(ZoneOffset.UTC).toInstant();
		Map<LocalDate, long[]> buckets = new HashMap<>();
		for (MovementFact fact : stockTransactionRepository.findMovementFactsSince(start)) {
			LocalDate day = fact.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate();
			if (day.isBefore(firstDay) || day.isAfter(lastDay)) {
				continue;
			}
			long[] bucket = buckets.computeIfAbsent(day, key -> new long[3]);
			switch (fact.getType()) {
				case STOCK_IN -> bucket[0] += fact.getQuantity();
				case STOCK_OUT -> bucket[1] += fact.getQuantity();
				case ADJUSTMENT -> bucket[2] += Math.abs((long) fact.getQuantity());
			}
		}

		List<DashboardSummaryResponse.MovementTrendPoint> trend = new ArrayList<>(days);
		for (int offset = 0; offset < days; offset++) {
			LocalDate day = firstDay.plusDays(offset);
			long[] bucket = buckets.get(day);
			if (bucket == null) {
				trend.add(new DashboardSummaryResponse.MovementTrendPoint(day, 0, 0, 0));
			}
			else {
				trend.add(new DashboardSummaryResponse.MovementTrendPoint(day, bucket[0], bucket[1], bucket[2]));
			}
		}
		return trend;
	}

	private static DashboardSummaryResponse.CategoryStock toCategoryStock(CategoryStockTotal total) {
		return new DashboardSummaryResponse.CategoryStock(total.getCategoryId(), total.getCategoryName(),
				zeroIfNull(total.getProductCount()), zeroIfNull(total.getUnitsOnHand()), money(total.getStockValue()));
	}

	private static DashboardSummaryResponse.LowStockProduct toLowStockProduct(Product product) {
		return new DashboardSummaryResponse.LowStockProduct(product.getId(), product.getSku(), product.getName(),
				product.getCategory().getName(), product.getQuantityOnHand(), product.getMinimumStockLevel(),
				money(product.getUnitPrice()));
	}

	private static long zeroIfNull(Long value) {
		return value == null ? 0L : value;
	}

	private static BigDecimal money(BigDecimal value) {
		return value == null ? ZERO_MONEY : value.setScale(2, RoundingMode.HALF_UP);
	}
}
