package com.imd.inventory.report;

/**
 * Strategy for one report type. Each implementation loads its own rows and
 * renders a CSV file; the asynchronous processor only coordinates the job.
 */
public interface ReportCsvGenerator {

	ReportType type();

	GeneratedReport generate();
}
