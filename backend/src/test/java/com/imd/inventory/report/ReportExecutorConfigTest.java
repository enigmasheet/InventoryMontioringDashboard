package com.imd.inventory.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;

class ReportExecutorConfigTest {

	@Test
	void rejectsNonPositivePoolSettings() {
		assertThatThrownBy(() -> new ReportExecutorProperties(0, 5))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("workers");
		assertThatThrownBy(() -> new ReportExecutorProperties(2, 0))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("queue-capacity");
	}

	@Test
	void buildsFixedSizePoolWithBoundedQueueAndAbortPolicy() throws Exception {
		ExecutorService executor = new ReportExecutorConfig()
				.reportExecutor(new ReportExecutorProperties(2, 3));
		try {
			assertThat(executor).isInstanceOf(ThreadPoolExecutor.class);
			ThreadPoolExecutor pool = (ThreadPoolExecutor) executor;
			assertThat(pool.getCorePoolSize()).isEqualTo(2);
			assertThat(pool.getMaximumPoolSize()).isEqualTo(2);
			assertThat(pool.getQueue()).isInstanceOf(ArrayBlockingQueue.class);
			assertThat(pool.getQueue().remainingCapacity()).isEqualTo(3);
			assertThat(pool.getRejectedExecutionHandler())
					.isInstanceOf(ThreadPoolExecutor.AbortPolicy.class);

			String threadName = executor.submit(() -> Thread.currentThread().getName())
					.get(5, TimeUnit.SECONDS);
			assertThat(threadName).startsWith("report-worker-");
		}
		finally {
			executor.shutdownNow();
		}
	}
}
