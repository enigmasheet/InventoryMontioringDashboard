package com.imd.inventory.notification;

import java.time.Instant;

/** Notification API contract; includes product context and derived severity. */
public record NotificationResponse(
		Long id,
		Long productId,
		String productSku,
		String productName,
		NotificationType type,
		AlertSeverity severity,
		NotificationStatus status,
		String message,
		int quantity,
		int threshold,
		Instant createdAt,
		Instant readAt,
		Instant resolvedAt) {
}
