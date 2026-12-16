package com.imd.inventory.report;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

/**
 * Runs report generation off the HTTP request thread using {@link CompletableFuture}
 * on the bounded {@code reportExecutor}. The job's PENDING row is already
 * committed before {@link #dispatch(Long)} queues the task, so the worker always
 * sees it. Any failure is persisted on the job instead of being lost.
 */
@Service
public class ReportProcessor {

	private static final Logger log = LoggerFactory.getLogger(ReportProcessor.class);

	static final String QUEUE_FULL_MESSAGE = "The report queue was full before this job started.";

	/**
	 * Client-visible failure text. The underlying exception (which may contain
	 * database or SQL details) is logged server-side and never stored on the job.
	 */
	static final String FAILED_MESSAGE = "Report generation failed. Please try again.";

	private final ReportJobStore reportJobStore;

	private final Map<ReportType, ReportCsvGenerator> generators;

	private final ExecutorService reportExecutor;

	public ReportProcessor(ReportJobStore reportJobStore, List<ReportCsvGenerator> generators,
			@Qualifier("reportExecutor") ExecutorService reportExecutor) {
		this.reportJobStore = reportJobStore;
		this.reportExecutor = reportExecutor;
		this.generators = generators.stream()
				.collect(Collectors.toUnmodifiableMap(ReportCsvGenerator::type, Function.identity()));
		if (this.generators.size() != ReportType.values().length) {
			throw new IllegalStateException("Every report type needs exactly one CSV generator");
		}
	}

	/**
	 * Queues the job. When the bounded queue rejects it, the job is marked
	 * FAILED so the history explains what happened, then the caller is told with
	 * {@link ReportQueueFullException}.
	 */
	public void dispatch(Long jobId) {
		try {
			CompletableFuture.runAsync(() -> process(jobId), reportExecutor);
		}
		catch (RejectedExecutionException ex) {
			log.warn("Report job {} was rejected because the executor queue is full", jobId);
			reportJobStore.fail(jobId, QUEUE_FULL_MESSAGE);
			throw new ReportQueueFullException();
		}
	}

	void process(Long jobId) {
		try {
			Optional<ReportType> type = reportJobStore.startProcessing(jobId);
			if (type.isEmpty()) {
				return;
			}
			ReportCsvGenerator generator = generators.get(type.get());
			if (generator == null) {
				throw new IllegalStateException("No CSV generator registered for " + type.get());
			}
			GeneratedReport report = generator.generate();
			reportJobStore.complete(jobId, report);
		}
		catch (Exception ex) {
			log.error("Report job {} failed", jobId, ex);
			try {
				reportJobStore.fail(jobId, FAILED_MESSAGE);
			}
			catch (Exception failEx) {
				log.error("Could not mark report job {} as failed", jobId, failEx);
			}
		}
	}
}
