package com.imd.inventory.notification;

import com.imd.inventory.product.Product;

/** Maps persisted notifications to the API response. */
public final class NotificationMapper {

	private NotificationMapper() {
	}

	public static NotificationResponse toResponse(Notification notification) {
		Product product = notification.getProduct();
		AlertSeverity severity = notification.getQuantity() == 0
				? AlertSeverity.OUT_OF_STOCK
				: AlertSeverity.LOW_STOCK;
		return new NotificationResponse(notification.getId(), product.getId(), product.getSku(), product.getName(),
				notification.getType(), severity, notification.getStatus(), notification.getMessage(),
				notification.getQuantity(), notification.getThreshold(), notification.getCreatedAt(),
				notification.getReadAt(), notification.getResolvedAt());
	}
}
