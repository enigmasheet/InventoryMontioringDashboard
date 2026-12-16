package com.imd.inventory.report;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReportJobRepository extends JpaRepository<ReportJob, Long> {

	@EntityGraph(attributePaths = "requestedBy")
	Page<ReportJob> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);

	@EntityGraph(attributePaths = "requestedBy")
	@Query("select j from ReportJob j where j.id = :id")
	Optional<ReportJob> findDetailedById(@Param("id") Long id);

	List<ReportJob> findByStatus(ReportStatus status);

	boolean existsByStatusIn(Collection<ReportStatus> statuses);
}
