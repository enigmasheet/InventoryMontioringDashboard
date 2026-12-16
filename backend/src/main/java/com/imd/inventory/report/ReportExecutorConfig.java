package com.imd.inventory.report;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(ReportExecutorProperties.class)
public class ReportExecutorConfig {

	/**
	 * Dedicated bounded pool for CSV generation. There are no spare threads:
	 * once all workers are busy, requests wait in the bounded queue, and when the
	 * queue is full the caller gets a rejection instead of unbounded growth.
	 */
	@Bean(name = "reportExecutor", destroyMethod = "shutdownNow")
	public ExecutorService reportExecutor(ReportExecutorProperties properties) {
		AtomicInteger counter = new AtomicInteger();
		ThreadFactory threadFactory = runnable -> {
			Thread thread = new Thread(runnable, "report-worker-" + counter.incrementAndGet());
			thread.setDaemon(false);
			return thread;
		};
		return new ThreadPoolExecutor(properties.workers(), properties.workers(), 0L, TimeUnit.MILLISECONDS,
				new ArrayBlockingQueue<>(properties.queueCapacity()), threadFactory,
				new ThreadPoolExecutor.AbortPolicy());
	}
}
