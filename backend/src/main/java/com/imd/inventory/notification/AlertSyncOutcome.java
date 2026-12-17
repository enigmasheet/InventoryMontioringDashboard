package com.imd.inventory.notification;

/** Result of reconciling one product's alert state against its current stock. */
public enum AlertSyncOutcome {
	/** A new unread alert was inserted. */
	CREATED,
	/** One or more active alerts were resolved after recovery. */
	RESOLVED,
	/** No alert was created or resolved. */
	SKIPPED
}
