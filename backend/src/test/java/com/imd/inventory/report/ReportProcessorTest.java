package com.imd.inventory.report;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;

import org.junit.jupiter.api.Test;

class ReportProcessorTest {

	private final ReportJobStore store = mock(ReportJobStore.class);

	private final ReportCsvGenerator generator = mock(ReportCsvGenerator.class);

	private final ExecutorService executor = mock(ExecutorService.class);

	private ReportProcessor processor() {
		when(generator.type()).thenReturn(ReportType.LOW_STOCK);
		return new ReportProcessor(store,
				List.of(generator, mockGeneratorFor(ReportType.INVENTORY_SUMMARY),
						mockGeneratorFor(ReportType.STOCK_MOVEMENTS)),
				executor);
	}

	private ReportCsvGenerator mockGeneratorFor(ReportType type) {
		ReportCsvGenerator other = mock(ReportCsvGenerator.class);
		when(other.type()).thenReturn(type);
		return other;
	}

	@Test
	void dispatchRunsTaskThroughCompletableFutureAndCompletesJob() {
		doAnswer(invocation -> {
			invocation.<Runnable>getArgument(0).run();
			return null;
		}).when(executor).execute(any(Runnable.class));
		when(store.startProcessing(7L)).thenReturn(Optional.of(ReportType.LOW_STOCK));
		GeneratedReport report = new GeneratedReport("low-stock-20261216-101740Z.csv", "SKU\r\nA-1\r\n", 1);
		when(generator.generate()).thenReturn(report);

		processor().dispatch(7L);

		verify(store).startProcessing(7L);
		verify(generator).generate();
		verify(store).complete(7L, report);
		verify(store, never()).fail(any(), any());
	}

	@Test
	void dispatchWhenQueueIsFullFailsJobAndSignalsCaller() {
		doThrow(new RejectedExecutionException("queue full")).when(executor).execute(any(Runnable.class));

		ReportProcessor processor = processor();

		assertThatThrownBy(() -> processor.dispatch(7L)).isInstanceOf(ReportQueueFullException.class)
				.hasMessage("The report queue is full. Try again shortly.");
		verify(store).fail(7L, ReportProcessor.QUEUE_FULL_MESSAGE);
		verify(store, never()).startProcessing(any());
	}

	@Test
	void processMarksJobFailedWithGenericMessageWhenGeneratorThrows() {
		when(store.startProcessing(7L)).thenReturn(Optional.of(ReportType.LOW_STOCK));
		when(generator.generate()).thenThrow(new IllegalStateException("database offline"));

		processor().process(7L);

		verify(store).fail(7L, ReportProcessor.FAILED_MESSAGE);
		verify(store, never()).complete(any(), any());
	}

	@Test
	void processUsesGenericMessageWhenExceptionHasNoMessage() {
		when(store.startProcessing(7L)).thenReturn(Optional.of(ReportType.LOW_STOCK));
		when(generator.generate()).thenThrow(new IllegalStateException());

		processor().process(7L);

		verify(store).fail(7L, ReportProcessor.FAILED_MESSAGE);
	}

	@Test
	void processSkipsJobThatIsNoLongerPending() {
		when(store.startProcessing(7L)).thenReturn(Optional.empty());

		processor().process(7L);

		verify(generator, never()).generate();
		verify(store, never()).complete(any(), any());
		verify(store, never()).fail(any(), any());
	}

	@Test
	void processorRequiresAGeneratorForEveryReportType() {
		when(generator.type()).thenReturn(ReportType.LOW_STOCK);
		assertThatThrownBy(() -> new ReportProcessor(store, List.of(generator), executor))
				.isInstanceOf(IllegalStateException.class)
				.hasMessage("Every report type needs exactly one CSV generator");
	}
}
