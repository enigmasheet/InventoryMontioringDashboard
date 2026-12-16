package com.imd.inventory.report;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import com.imd.inventory.user.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

/**
 * Tracks an asynchronous CSV report generation request and stores the generated
 * content for download.
 */
@Entity
@Table(name = "report_jobs")
public class ReportJob {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Enumerated(EnumType.STRING)
	@Column(name = "report_type", nullable = false, length = 30)
	private ReportType reportType;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private ReportStatus status = ReportStatus.PENDING;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "requested_by")
	private User requestedBy;

	@Column(name = "file_name", length = 120)
	private String fileName;

	@Column(columnDefinition = "text")
	private String content;

	@Column(name = "row_count")
	private Integer rowCount;

	@Column(name = "error_message", length = 500)
	private String errorMessage;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "started_at")
	private Instant startedAt;

	@Column(name = "completed_at")
	private Instant completedAt;

	protected ReportJob() {
	}

	public ReportJob(ReportType reportType, User requestedBy) {
		this.reportType = reportType;
		this.requestedBy = requestedBy;
	}

	@PrePersist
	void onCreate() {
		if (createdAt == null) {
			createdAt = nowMicros();
		}
	}

	public void markProcessing() {
		status = ReportStatus.PROCESSING;
		startedAt = nowMicros();
		errorMessage = null;
	}

	public void complete(String fileName, String content, int rowCount) {
		this.fileName = fileName;
		this.content = content;
		this.rowCount = rowCount;
		this.status = ReportStatus.COMPLETED;
		this.completedAt = nowMicros();
		this.errorMessage = null;
	}

	public void fail(String errorMessage) {
		status = ReportStatus.FAILED;
		this.errorMessage = truncate(errorMessage);
		this.completedAt = nowMicros();
	}

	/** Current UTC instant at the microsecond precision the database columns store. */
	private static Instant nowMicros() {
		return Instant.now().truncatedTo(ChronoUnit.MICROS);
	}

	private static String truncate(String value) {
		if (value == null || value.isBlank()) {
			return "Report generation failed";
		}
		String trimmed = value.trim();
		return trimmed.length() > 500 ? trimmed.substring(0, 500) : trimmed;
	}

	public Long getId() {
		return id;
	}

	public ReportType getReportType() {
		return reportType;
	}

	public ReportStatus getStatus() {
		return status;
	}

	public User getRequestedBy() {
		return requestedBy;
	}

	public String getFileName() {
		return fileName;
	}

	public String getContent() {
		return content;
	}

	public Integer getRowCount() {
		return rowCount;
	}

	public String getErrorMessage() {
		return errorMessage;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getStartedAt() {
		return startedAt;
	}

	public Instant getCompletedAt() {
		return completedAt;
	}
}
