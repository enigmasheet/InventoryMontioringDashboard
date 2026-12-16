package com.imd.inventory.report;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * The report queue lives in memory, so jobs left PENDING by a previous process
 * are queued again once the application is ready. Jobs caught mid-flight are
 * marked FAILED because their in-memory work was lost on shutdown.
 */
@Component
public class ReportJobRecovery {

	private static final Logger log = LoggerFactory.getLogger(ReportJobRecovery.class);

	static final String INTERRUPTED_MESSAGE = "Report generation was interrupted by a server restart. Request the report again.";

	private final ReportJobStore reportJobStore;

	private final ReportProcessor reportProcessor;

	public ReportJobRecovery(ReportJobStore reportJobStore, ReportProcessor reportProcessor) {
		this.reportJobStore = reportJobStore;
		this.reportProcessor = reportProcessor;
	}

	@EventListener(ApplicationReadyEvent.class)
	public void recover() {
		for (ReportJob job : reportJobStore.findWithStatus(ReportStatus.PROCESSING)) {
			log.warn("Report job {} was interrupted by shutdown; marking it FAILED", job.getId());
			reportJobStore.fail(job.getId(), INTERRUPTED_MESSAGE);
		}
		for (ReportJob job : reportJobStore.findWithStatus(ReportStatus.PENDING)) {
			log.info("Re-queueing pending report job {}", job.getId());
			try {
				reportProcessor.dispatch(job.getId());
			}
			catch (ReportQueueFullException ex) {
				// The job has already been marked FAILED by the processor.
				log.warn("Could not re-queue pending report job {}: queue is full", job.getId());
			}
		}
	}
}
