package com.imd.inventory.report;

/**
 * Raised when a download is requested for a report that has not completed
 * successfully. Mapped to HTTP 409 because the job exists but is not in a
 * downloadable state.
 */
public class ReportNotReadyException extends RuntimeException {

	public ReportNotReadyException(String message) {
		super(message);
	}
}
