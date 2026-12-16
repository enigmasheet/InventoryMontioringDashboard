package com.imd.inventory.forecast;

import java.util.Locale;

/** Reporting granularity for the on-request demand forecast. */
public enum ForecastGranularity {

	WEEKLY, MONTHLY, QUARTERLY, YEARLY;

	/**
	 * Parses a case-insensitive granularity name.
	 * @throws IllegalArgumentException when the value is blank or unknown
	 */
	public static ForecastGranularity parse(String value) {
		if (value == null || value.isBlank()) {
			throw new IllegalArgumentException("granularity is required");
		}
		return ForecastGranularity.valueOf(value.trim().toUpperCase(Locale.ROOT));
	}
}
