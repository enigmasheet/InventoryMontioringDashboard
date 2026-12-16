package com.imd.inventory.notification;

/** Number of unread notifications transitioned by a mark-all-read request. */
public record MarkAllReadResponse(int updated) {
}
