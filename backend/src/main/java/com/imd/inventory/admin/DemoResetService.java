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

	private static final String RESET_SQL = """
			TRUNCATE TABLE demand_history, notifications, report_jobs, stock_transactions,
			               products, suppliers, categories
			RESTART IDENTITY CASCADE
			""";

	private final JdbcTemplate jdbcTemplate;
	private final ReportJobRepository reportJobRepository;

	public DemoResetService(JdbcTemplate jdbcTemplate, ReportJobRepository reportJobRepository) {
		this.jdbcTemplate = jdbcTemplate;
		this.reportJobRepository = reportJobRepository;
	}

	@Transactional
	public ResetSummaryResponse reset() {
		if (reportJobRepository.existsByStatusIn(ACTIVE_REPORT_STATUSES)) {
			throw new ResetInProgressException(
					"Report generation is in progress. Wait for active reports to finish and try again.");
		}

		long demandHistoryDeleted = count("demand_history");
		long notificationsDeleted = count("notifications");
		long reportJobsDeleted = count("report_jobs");
		long stockMovementsDeleted = count("stock_transactions");
		long productsDeleted = count("products");
		long suppliersDeleted = count("suppliers");
		long categoriesDeleted = count("categories");
		long usersPreserved = count("users");

		jdbcTemplate.execute(RESET_SQL);

		return new ResetSummaryResponse(demandHistoryDeleted, notificationsDeleted, reportJobsDeleted,
				stockMovementsDeleted, productsDeleted, suppliersDeleted, categoriesDeleted, usersPreserved);
	}

	private long count(String table) {
		Long count = jdbcTemplate.queryForObject("select count(*) from " + table, Long.class);
		return count == null ? 0 : count;
	}
}
