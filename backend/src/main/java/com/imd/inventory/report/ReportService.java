package com.imd.inventory.report;

import com.imd.inventory.common.web.PageResponse;
import com.imd.inventory.common.web.ResourceNotFoundException;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

@Service
public class ReportService {

	private final ReportJobStore reportJobStore;

	private final ReportProcessor reportProcessor;

	public ReportService(ReportJobStore reportJobStore, ReportProcessor reportProcessor) {
		this.reportJobStore = reportJobStore;
		this.reportProcessor = reportProcessor;
	}

	/**
	 * Persists a PENDING job, then queues it. The job row is committed before
	 * the worker starts, so the response can be returned immediately without
	 * waiting for CSV generation.
	 */
	public ReportJobResponse request(ReportType type, String username) {
		ReportJob job = reportJobStore.create(type, username);
		reportProcessor.dispatch(job.getId());
		return ReportMapper.toResponse(job);
	}

	public PageResponse<ReportJobResponse> list(Pageable pageable) {
		return PageResponse.from(reportJobStore.findAll(pageable), ReportMapper::toResponse);
	}

	public ReportJobResponse get(Long id) {
		ReportJob job = reportJobStore.findDetailed(id)
				.orElseThrow(() -> new ResourceNotFoundException("Report " + id + " was not found"));
		return ReportMapper.toResponse(job);
	}

	public ReportDownload download(Long id) {
		ReportJob job = reportJobStore.findDetailed(id)
				.orElseThrow(() -> new ResourceNotFoundException("Report " + id + " was not found"));
		if (job.getStatus() != ReportStatus.COMPLETED || job.getContent() == null || job.getFileName() == null) {
			String detail = switch (job.getStatus()) {
				case PENDING -> "Report " + id + " is still queued. Try again shortly.";
				case PROCESSING -> "Report " + id + " is still being generated. Try again shortly.";
				case FAILED -> "Report " + id + " failed and has no file to download.";
				case COMPLETED -> "Report " + id + " has no file to download.";
			};
			throw new ReportNotReadyException(detail);
		}
		return new ReportDownload(job.getFileName(), job.getContent());
	}
}
