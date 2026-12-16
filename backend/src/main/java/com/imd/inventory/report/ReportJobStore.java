package com.imd.inventory.report;

import java.util.List;
import java.util.Optional;

import com.imd.inventory.user.User;
import com.imd.inventory.user.UserRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Transactional persistence steps for the report lifecycle. Each step commits on
 * its own so the request thread and the asynchronous worker never share an
 * EntityManager or an open transaction.
 */
@Service
public class ReportJobStore {

	private final ReportJobRepository reportJobRepository;

	private final UserRepository userRepository;

	public ReportJobStore(ReportJobRepository reportJobRepository, UserRepository userRepository) {
		this.reportJobRepository = reportJobRepository;
		this.userRepository = userRepository;
	}

	@Transactional
	public ReportJob create(ReportType type, String username) {
		User requestedBy = userRepository.findByUsername(username)
				.orElseThrow(() -> new IllegalStateException("Authenticated user '" + username + "' was not found"));
		return reportJobRepository.saveAndFlush(new ReportJob(type, requestedBy));
	}

	@Transactional
	public Optional<ReportType> startProcessing(Long id) {
		ReportJob job = reportJobRepository.findById(id).orElse(null);
		if (job == null || job.getStatus() != ReportStatus.PENDING) {
			return Optional.empty();
		}
		job.markProcessing();
		return Optional.of(job.getReportType());
	}

	@Transactional
	public void complete(Long id, GeneratedReport report) {
		ReportJob job = reportJobRepository.findById(id)
				.orElseThrow(() -> new IllegalStateException("Report job " + id + " disappeared while processing"));
		if (job.getStatus() != ReportStatus.PROCESSING) {
			return;
		}
		job.complete(report.fileName(), report.content(), report.rowCount());
	}

	@Transactional
	public void fail(Long id, String errorMessage) {
		reportJobRepository.findById(id).ifPresent(job -> {
			if (job.getStatus() != ReportStatus.COMPLETED) {
				job.fail(errorMessage);
			}
		});
	}

	@Transactional(readOnly = true)
	public Optional<ReportJob> findDetailed(Long id) {
		return reportJobRepository.findDetailedById(id);
	}

	@Transactional(readOnly = true)
	public Page<ReportJob> findAll(Pageable pageable) {
		return reportJobRepository.findAllByOrderByCreatedAtDescIdDesc(pageable);
	}

	@Transactional(readOnly = true)
	public List<ReportJob> findWithStatus(ReportStatus status) {
		return reportJobRepository.findByStatus(status);
	}
}
