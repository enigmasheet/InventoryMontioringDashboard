package com.imd.inventory.forecast;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * A CSV import validation failure reported as HTTP 400 with the same
 * {@code errors} field map shape as Jakarta Bean Validation failures. Keys are
 * {@code line N} for row problems, {@code header} for the column header, or
 * {@code SKU <sku>} for cross-row series problems.
 */
public class CsvImportException extends RuntimeException {

	private final Map<String, String> errors;

	public CsvImportException(String message, Map<String, String> errors) {
		super(message);
		this.errors = Collections.unmodifiableMap(new LinkedHashMap<>(errors));
	}

	public Map<String, String> getErrors() {
		return errors;
	}
}
