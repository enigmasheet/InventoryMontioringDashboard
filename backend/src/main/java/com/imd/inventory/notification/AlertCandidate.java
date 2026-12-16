package com.imd.inventory.notification;

/**
 * Immutable alert produced by a rule. It carries the message and the stock
 * snapshot at evaluation time so the persisted notification is self-contained.
 */
public record AlertCandidate(
		NotificationType type,
		AlertSeverity severity,
		String message,
		int quantity,
		int threshold) {
}
