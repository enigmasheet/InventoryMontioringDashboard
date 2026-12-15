package com.imd.inventory.report;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReportJobRepository extends JpaRepository<ReportJob, Long> {

	Page<ReportJob> findAllByOrderByCreatedAtDesc(Pageable pageable);

	Page<ReportJob> findByRequestedByIdOrderByCreatedAtDesc(Long requestedById, Pageable pageable);

	List<ReportJob> findByStatus(ReportStatus status);
}
