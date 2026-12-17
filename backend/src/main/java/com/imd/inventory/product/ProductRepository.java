package com.imd.inventory.product;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface ProductRepository extends JpaRepository<Product, Long> {

	boolean existsBySkuIgnoreCase(String sku);

	boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

	@EntityGraph(attributePaths = { "category", "supplier" })
	Optional<Product> findBySkuIgnoreCase(String sku);

	/** Bulk lookup used by the CSV import to link rows to existing products. */
	@Query("""
			select p from Product p
			join fetch p.category
			left join fetch p.supplier
			where lower(p.sku) in :skus
			""")
	List<Product> findAllByLowerSkuIn(@Param("skus") Collection<String> skus);

	@EntityGraph(attributePaths = { "category", "supplier" })
	@Query("select p from Product p where p.id = :id")
	Optional<Product> findDetailedById(@Param("id") Long id);

	/**
	 * {@code pattern} is always a non-null lowercase LIKE pattern such as
	 * {@code %cola%} (or {@code %} for no search) so PostgreSQL never has to
	 * type an untyped null string parameter.
	 */
	@Query(value = """
			select p from Product p
			join fetch p.category c
			left join fetch p.supplier s
			where (lower(p.name) like :pattern or lower(p.sku) like :pattern)
			and (:categoryId is null or c.id = :categoryId)
			and (:supplierId is null or s.id = :supplierId)
			""", countQuery = """
			select count(p) from Product p
			where (lower(p.name) like :pattern or lower(p.sku) like :pattern)
			and (:categoryId is null or p.category.id = :categoryId)
			and (:supplierId is null or p.supplier.id = :supplierId)
			""")
	Page<Product> search(@Param("pattern") String pattern, @Param("categoryId") Long categoryId,
			@Param("supplierId") Long supplierId, Pageable pageable);

	Page<Product> findByCategoryId(Long categoryId, Pageable pageable);

	Page<Product> findBySupplierId(Long supplierId, Pageable pageable);

	@EntityGraph(attributePaths = "category")
	@Query("select p from Product p where p.quantityOnHand <= p.minimumStockLevel order by p.quantityOnHand asc, p.name asc")
	List<Product> findLowStockProducts();

	/** Lightweight identifiers for the stock monitor's candidate set. */
	@Query("select p.id from Product p where p.quantityOnHand <= p.minimumStockLevel order by p.quantityOnHand asc, p.id asc")
	List<Long> findLowStockProductIds();

	/** Inventory snapshot rows for the asynchronous inventory summary CSV report. */
	@Query("""
			select p from Product p
			join fetch p.category c
			left join fetch p.supplier s
			order by lower(c.name) asc, lower(p.name) asc, p.sku asc
			""")
	List<Product> findAllForInventorySummary();

	/** Full product snapshot with category and supplier for inventory analytics. */
	@Query("""
			select p from Product p
			join fetch p.category
			left join fetch p.supplier
			order by p.id asc
			""")
	List<Product> findAllForAnalytics();

	/** Low-stock rows for the CSV report, including supplier and shortfall ordering. */
	@Query("""
			select p from Product p
			join fetch p.category c
			left join fetch p.supplier s
			where p.quantityOnHand <= p.minimumStockLevel
			order by p.quantityOnHand asc, (p.minimumStockLevel - p.quantityOnHand) desc, lower(p.name) asc, p.sku asc
			""")
	List<Product> findLowStockForReport();

	@Query("select sum(p.quantityOnHand) from Product p")
	Long sumQuantityOnHand();

	@Query("select sum(p.unitPrice * p.quantityOnHand) from Product p")
	BigDecimal sumInventoryValue();

	@Query("select count(p) from Product p where p.quantityOnHand <= p.minimumStockLevel")
	long countLowStock();

	@Query("select count(p) from Product p where p.quantityOnHand = 0")
	long countOutOfStock();

	/**
	 * Product aggregates grouped by category for the dashboard chart. Categories
	 * without products do not appear because the query groups product rows.
	 */
	@Query("""
			select p.category.id as categoryId,
			       p.category.name as categoryName,
			       count(p) as productCount,
			       sum(p.quantityOnHand) as unitsOnHand,
			       sum(p.unitPrice * p.quantityOnHand) as stockValue
			from Product p
			group by p.category.id, p.category.name
			order by sum(p.quantityOnHand) desc, p.category.name asc
			""")
	List<CategoryStockTotal> summarizeStockByCategory();

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select p from Product p where p.id = :id")
	Optional<Product> findByIdForUpdate(@Param("id") Long id);

	/** Read-only projection for {@link #summarizeStockByCategory()}. */
	interface CategoryStockTotal {

		Long getCategoryId();

		String getCategoryName();

		Long getProductCount();

		Long getUnitsOnHand();

		BigDecimal getStockValue();
	}
}
