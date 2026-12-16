package com.imd.inventory.admin;

/**
 * Row counts removed by a demo reset so the UI can report what was cleared.
 * The administrator account and Flyway schema history are always preserved.
 */
public record ResetSummaryResponse(
		long demandHistoryDeleted,
		long notificationsDeleted,
		long reportJobsDeleted,
		long stockMovementsDeleted,
		long productsDeleted,
		long suppliersDeleted,
		long categoriesDeleted,
		long usersPreserved) {
}
