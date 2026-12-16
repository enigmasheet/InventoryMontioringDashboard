package com.imd.inventory.report;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ReportJobTest {

	@Test
	void tracksLifecycleAndTruncatesTimestampsToMicroseconds() {
		ReportJob job = new ReportJob(ReportType.INVENTORY_SUMMARY, null);

		job.onCreate();
		assertThat(job.getCreatedAt().getNano() % 1000).isZero();
		assertThat(job.getStatus()).isEqualTo(ReportStatus.PENDING);

		job.markProcessing();
		assertThat(job.getStatus()).isEqualTo(ReportStatus.PROCESSING);
		assertThat(job.getStartedAt().getNano() % 1000).isZero();
		assertThat(job.getErrorMessage()).isNull();

		job.complete("inventory-summary.csv", "SKU\r\nA-1\r\n", 1);
		assertThat(job.getStatus()).isEqualTo(ReportStatus.COMPLETED);
		assertThat(job.getFileName()).isEqualTo("inventory-summary.csv");
		assertThat(job.getContent()).isEqualTo("SKU\r\nA-1\r\n");
		assertThat(job.getRowCount()).isEqualTo(1);
		assertThat(job.getCompletedAt().getNano() % 1000).isZero();
		assertThat(job.getErrorMessage()).isNull();
	}

	@Test
	void failTruncatesLongErrorMessagesToColumnLimit() {
		ReportJob job = new ReportJob(ReportType.LOW_STOCK, null);
		job.markProcessing();

		job.fail("x".repeat(600));

		assertThat(job.getStatus()).isEqualTo(ReportStatus.FAILED);
		assertThat(job.getErrorMessage()).hasSize(500);
		assertThat(job.getCompletedAt()).isNotNull();
		assertThat(job.getCompletedAt().getNano() % 1000).isZero();
	}

	@Test
	void failFallsBackToGenericMessageWhenReasonIsBlank() {
		ReportJob job = new ReportJob(ReportType.STOCK_MOVEMENTS, null);

		job.fail("   ");

		assertThat(job.getStatus()).isEqualTo(ReportStatus.FAILED);
		assertThat(job.getErrorMessage()).isEqualTo("Report generation failed");
	}
}
