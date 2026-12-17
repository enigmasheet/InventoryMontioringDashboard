package com.imd.inventory.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;

import org.junit.jupiter.api.Test;

class MonitorRunTrackerTest {

	private final MonitorRunTracker tracker = new MonitorRunTracker();

	@Test
	void recordsTheLatestSuccessfulRunAndCountsRuns() {
		Instant firstStart = Instant.parse("2026-12-16T10:00:00Z");
		Instant firstEnd = Instant.parse("2026-12-16T10:00:01.250Z");
		Instant secondStart = Instant.parse("2026-12-16T10:01:00Z");
		Instant secondEnd = Instant.parse("2026-12-16T10:01:00.100Z");

		tracker.recordSuccess(firstStart, firstEnd, new MonitorRunResult(4, 1, 0, 3));
		tracker.recordSuccess(secondStart, secondEnd, new MonitorRunResult(2, 0, 1, 1));

		assertThat(tracker.totalRuns()).isEqualTo(2);
		MonitorRunStatus last = tracker.lastRun();
		assertThat(last.runNumber()).isEqualTo(2);
		assertThat(last.startedAt()).isEqualTo(secondStart);
		assertThat(last.finishedAt()).isEqualTo(secondEnd);
		assertThat(last.durationMs()).isEqualTo(100);
		assertThat(last.evaluated()).isEqualTo(2);
		assertThat(last.created()).isZero();
		assertThat(last.resolved()).isEqualTo(1);
		assertThat(last.skipped()).isEqualTo(1);
		assertThat(last.outcome()).isEqualTo(MonitorRunOutcome.SUCCESS);
		assertThat(last.errorMessage()).isNull();
	}

	@Test
	void recordsFailureSummaryWithoutNewlinesAndTruncatesLongMessages() {
		Instant start = Instant.parse("2026-12-16T10:00:00Z");
		Instant end = Instant.parse("2026-12-16T10:00:00.005Z");
		String longMessage = "line one\nline two " + "x".repeat(300);

		tracker.recordFailure(start, end, new IllegalStateException(longMessage));

		MonitorRunStatus last = tracker.lastRun();
		assertThat(last.outcome()).isEqualTo(MonitorRunOutcome.FAILED);
		assertThat(last.durationMs()).isEqualTo(5);
		assertThat(last.evaluated()).isZero();
		assertThat(last.errorMessage()).startsWith("IllegalStateException: line one line two")
				.doesNotContain("\n")
				.hasSize(240);
	}

	@Test
	void resetForgetsPreviousRuns() {
		tracker.recordSuccess(Instant.parse("2026-12-16T10:00:00Z"), Instant.parse("2026-12-16T10:00:01Z"),
				new MonitorRunResult(1, 0, 0, 1));

		tracker.reset();

		assertThat(tracker.totalRuns()).isZero();
		assertThat(tracker.lastRun()).isNull();
	}
}
