package com.imd.inventory.product;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface ProductRepository extends JpaRepository<Product, Long> {

	boolean existsBySkuIgnoreCase(String sku);

	Page<Product> findByNameContainingIgnoreCaseOrSkuContainingIgnoreCase(String name, String sku,
			Pageable pageable);

	Page<Product> findByCategoryId(Long categoryId, Pageable pageable);

	Page<Product> findBySupplierId(Long supplierId, Pageable pageable);

	@Query("select p from Product p where p.quantityOnHand <= p.minimumStockLevel order by p.quantityOnHand asc")
	List<Product> findLowStockProducts();

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select p from Product p where p.id = :id")
	Optional<Product> findByIdForUpdate(@Param("id") Long id);
}
