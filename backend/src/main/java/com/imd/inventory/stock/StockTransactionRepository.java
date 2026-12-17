package com.imd.inventory.stock;

import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Ledger reads always load the product and actor in the same query to avoid
 * N+1 lookups when mapping responses.
 */
public interface StockTransactionRepository extends JpaRepository<StockTransaction, Long> {

	@EntityGraph(attributePaths = { "product", "performedBy" })
	Page<StockTransaction> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);

	@EntityGraph(attributePaths = { "product", "performedBy" })
	Page<StockTransaction> findByProductIdOrderByCreatedAtDescIdDesc(Long productId, Pageable pageable);

	@EntityGraph(attributePaths = { "product", "performedBy" })
	Page<StockTransaction> findByTypeOrderByCreatedAtDescIdDesc(StockTransactionType type, Pageable pageable);

	@EntityGraph(attributePaths = { "product", "performedBy" })
	Page<StockTransaction> findByProductIdAndTypeOrderByCreatedAtDescIdDesc(Long productId,
			StockTransactionType type, Pageable pageable);

	boolean existsByProductId(Long productId);

	/** Full ledger in chronological order for the stock movements CSV report. */
	@Query("""
			select t from StockTransaction t
			join fetch t.product p
			left join fetch t.performedBy u
			order by t.createdAt asc, t.id asc
			""")
	List<StockTransaction> findAllForReport();

	/**
	 * Scalar facts used to build the dashboard trend. Only three columns are
	 * selected and the query is bounded by the indexed {@code created_at} column.
	 */
	@Query("select t.type as type, t.quantity as quantity, t.createdAt as createdAt from StockTransaction t where t.createdAt >= :start")
	List<MovementFact> findMovementFactsSince(@Param("start") Instant start);

	/**
	 * Per-product movement totals grouped by transaction type for an analytics
	 * window. Stock-in/out rows store a positive quantity; adjustments store a
	 * signed delta, so both the signed sum and the absolute total are selected.
	 */
	@Query("""
			select t.product.id as productId,
			       t.type as type,
			       sum(t.quantity) as signedQuantity,
			       sum(case when t.quantity < 0 then -t.quantity else t.quantity end) as absoluteQuantity
			from StockTransaction t
			where t.createdAt >= :start and t.createdAt < :endExclusive
			group by t.product.id, t.type
			""")
	List<ProductMovementTotal> summarizeProductMovements(@Param("start") Instant start,
			@Param("endExclusive") Instant endExclusive);

	/** Read-only projection for {@link #findMovementFactsSince(Instant)}. */
	interface MovementFact {

		StockTransactionType getType();

		int getQuantity();

		Instant getCreatedAt();
	}

	/** Read-only projection for {@link #summarizeProductMovements(Instant, Instant)}. */
	interface ProductMovementTotal {

		Long getProductId();

		StockTransactionType getType();

		Long getSignedQuantity();

		Long getAbsoluteQuantity();
	}
}
