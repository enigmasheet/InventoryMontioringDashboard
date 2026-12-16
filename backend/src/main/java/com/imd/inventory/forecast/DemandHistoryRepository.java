package com.imd.inventory.forecast;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DemandHistoryRepository extends JpaRepository<DemandHistory, Long> {

	/**
	 * Loads every demand observation joined with its product metadata so the
	 * forecast service can build per-product series without extra queries.
	 */
	@Query("""
			select h from DemandHistory h
			join fetch h.product p
			join fetch p.category c
			left join fetch p.supplier s
			order by lower(p.name) asc, p.sku asc, h.periodStart asc
			""")
	List<DemandHistory> findAllForForecast();

	@Modifying(flushAutomatically = true)
	@Query("delete from DemandHistory h where h.product.id in :productIds")
	void deleteByProductIdIn(@Param("productIds") Collection<Long> productIds);
}
