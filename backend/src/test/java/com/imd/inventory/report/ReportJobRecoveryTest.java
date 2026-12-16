package com.imd.inventory.report;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;

class ReportJobRecoveryTest {

	private final ReportJobStore store = mock(ReportJobStore.class);

	private final ReportProcessor processor = mock(ReportProcessor.class);

	@Test
	void failsInterruptedJobsAndRequeuesPendingOnes() {
		ReportJob interrupted = mock(ReportJob.class);
		when(interrupted.getId()).thenReturn(1L);
		ReportJob pending = mock(ReportJob.class);
		when(pending.getId()).thenReturn(2L);
		when(store.findWithStatus(ReportStatus.PROCESSING)).thenReturn(List.of(interrupted));
		when(store.findWithStatus(ReportStatus.PENDING)).thenReturn(List.of(pending));

		new ReportJobRecovery(store, processor).recover();

		verify(store).fail(1L, ReportJobRecovery.INTERRUPTED_MESSAGE);
		verify(processor).dispatch(2L);
	}

	@Test
	void swallowedQueueRejectionLeavesJobMarkedFailedByProcessor() {
		ReportJob pending = mock(ReportJob.class);
		when(pending.getId()).thenReturn(2L);
		when(store.findWithStatus(ReportStatus.PROCESSING)).thenReturn(List.of());
		when(store.findWithStatus(ReportStatus.PENDING)).thenReturn(List.of(pending));
		doThrow(new ReportQueueFullException()).when(processor).dispatch(2L);

		assertThatCode(() -> new ReportJobRecovery(store, processor).recover())
				.doesNotThrowAnyException();

		verify(processor).dispatch(2L);
	}
}
