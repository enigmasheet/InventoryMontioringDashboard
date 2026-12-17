package com.imd.inventory.notification;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Keeps the outcome of the most recent stock monitor pass in memory for the
 * admin status endpoint. State resets when the application restarts.
 */
@Component
public class MonitorRunTracker {

	private static final Logger log = LoggerFactory.getLogger(MonitorRunTracker.class);

	private static final int MAX_ERROR_LENGTH = 240;

	private final AtomicReference<MonitorRunStatus> lastRun = new AtomicReference<>();

	private final AtomicLong runCounter = new AtomicLong();

	public void recordSuccess(Instant startedAt, Instant finishedAt, MonitorRunResult result) {
		long runNumber = runCounter.incrementAndGet();
		long durationMs = Math.max(0L, Duration.between(startedAt, finishedAt).toMillis());
		lastRun.set(new MonitorRunStatus(runNumber, startedAt, finishedAt, durationMs, result.evaluated(),
				result.created(), result.resolved(), result.skipped(), MonitorRunOutcome.SUCCESS, null));
		if (result.created() > 0 || result.resolved() > 0) {
			log.info("Stock monitor run {} evaluated {} products, created {} and resolved {} alerts in {} ms",
					runNumber, result.evaluated(), result.created(), result.resolved(), durationMs);
		}
		else {
			log.debug("Stock monitor run {} evaluated {} products; no alert changes in {} ms", runNumber,
					result.evaluated(), durationMs);
		}
	}

	public void recordFailure(Instant startedAt, Instant finishedAt, Throwable error) {
		long runNumber = runCounter.incrementAndGet();
		long durationMs = Math.max(0L, Duration.between(startedAt, finishedAt).toMillis());
		String errorMessage = summarize(error);
		lastRun.set(new MonitorRunStatus(runNumber, startedAt, finishedAt, durationMs, 0, 0, 0, 0,
				MonitorRunOutcome.FAILED, errorMessage));
		log.error("Stock monitor run {} failed after {} ms", runNumber, durationMs, error);
	}

	public MonitorRunStatus lastRun() {
		return lastRun.get();
	}

	public long totalRuns() {
		return runCounter.get();
	}

	/** Test hook: forget previous runs so status assertions start clean. */
	void reset() {
		lastRun.set(null);
		runCounter.set(0L);
	}

	private static String summarize(Throwable error) {
		if (error == null) {
			return "Unknown monitor failure";
		}
		String name = error.getClass().getSimpleName();
		String message = error.getMessage();
		String summary = message == null || message.isBlank() ? name : name + ": " + message.replaceAll("\\s+", " ").trim();
		return summary.length() <= MAX_ERROR_LENGTH ? summary : summary.substring(0, MAX_ERROR_LENGTH - 1) + "…";
	}
}
