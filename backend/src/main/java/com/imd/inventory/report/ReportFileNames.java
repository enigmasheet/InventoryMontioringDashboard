package com.imd.inventory.report;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/** Deterministic UTC file names for generated CSV reports. */
final class ReportFileNames {

	private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss'Z'")
			.withZone(ZoneOffset.UTC);

	private ReportFileNames() {
	}

	static String create(String slug) {
		return slug + "-" + STAMP.format(Instant.now()) + ".csv";
	}
}
