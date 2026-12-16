package com.imd.inventory.report;

import com.imd.inventory.user.User;

public final class ReportMapper {

	private ReportMapper() {
	}

	public static ReportJobResponse toResponse(ReportJob job) {
		User requestedBy = job.getRequestedBy();
		return new ReportJobResponse(job.getId(), job.getReportType(), job.getStatus(), job.getFileName(),
				job.getRowCount(), job.getErrorMessage(), requestedBy != null ? requestedBy.getUsername() : null,
				job.getCreatedAt(), job.getStartedAt(), job.getCompletedAt());
	}
}
