package com.imd.inventory.report;

/**
 * Raised when the bounded report executor and its queue are both saturated.
 * Mapped to HTTP 429; the persisted job is marked failed with a clear message.
 */
public class ReportQueueFullException extends RuntimeException {

	public ReportQueueFullException() {
		super("The report queue is full. Try again shortly.");
	}
}
