package com.imd.inventory.admin;

import java.util.List;

import com.imd.inventory.report.ReportJobRepository;
import com.imd.inventory.report.ReportStatus;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Restores the local demo database to its initial state: all business tables
 * are emptied and their identity sequences restart at 1, while user accounts
 * (including the administrator login) and Flyway history are preserved.
 */
@Service
public class DemoResetService {

	private static final List<ReportStatus> ACTIVE_REPORT_STATUSES = List.of(
			ReportStatus.PENDING, ReportStatus.PROCESSING);

	private static final String DEMAND_HISTORY = "demand_history";
	private static final String NOTIFICATIONS = "notifications";
	private static final String REPORT_JOBS = "report_jobs";
	private static final String STOCK_TRANSACTIONS = "stock_transactions";
	private static final String PRODUCTS = "products";
	private static final String SUPPLIERS = "suppliers";
	private static final String CATEGORIES = "categories";
	private static final String USERS = "users";

	/** Business tables wiped by a reset, in dependency-safe order for TRUNCATE ... CASCADE. */
	private static final List<String> RESET_TABLES = List.of(
			DEMAND_HISTORY,
			NOTIFICATIONS,
			REPORT_JOBS,
			STOCK_TRANSACTIONS,
			PRODUCTS,
			SUPPLIERS,
			CATEGORIES);

	private static final String RESET_SQL = "TRUNCATE TABLE " + String.join(", ", RESET_TABLES)
			+ " RESTART IDENTITY CASCADE";

	private final JdbcTemplate jdbcTemplate;
	private final ReportJobRepository reportJobRepository;

	public DemoResetService(JdbcTemplate jdbcTemplate, ReportJobRepository reportJobRepository) {
		this.jdbcTemplate = jdbcTemplate;
		this.reportJobRepository = reportJobRepository;
	}

	/** Package-private view of the reset table list for schema drift tests. */
	static List<String> resetTables() {
		return RESET_TABLES;
	}

	@Transactional
	public ResetSummaryResponse reset() {
		if (reportJobRepository.existsByStatusIn(ACTIVE_REPORT_STATUSES)) {
			throw new ResetInProgressException(
					"Report generation is in progress. Wait for active reports to finish and try again.");
		}

		long demandHistoryDeleted = count(DEMAND_HISTORY);
		long notificationsDeleted = count(NOTIFICATIONS);
		long reportJobsDeleted = count(REPORT_JOBS);
		long stockMovementsDeleted = count(STOCK_TRANSACTIONS);
		long productsDeleted = count(PRODUCTS);
		long suppliersDeleted = count(SUPPLIERS);
		long categoriesDeleted = count(CATEGORIES);
		long usersPreserved = count(USERS);

		jdbcTemplate.execute(RESET_SQL);

		return new ResetSummaryResponse(demandHistoryDeleted, notificationsDeleted, reportJobsDeleted,
				stockMovementsDeleted, productsDeleted, suppliersDeleted, categoriesDeleted, usersPreserved);
	}

	private long count(String table) {
		Long count = jdbcTemplate.queryForObject("select count(*) from " + table, Long.class);
		return count == null ? 0 : count;
	}
}
