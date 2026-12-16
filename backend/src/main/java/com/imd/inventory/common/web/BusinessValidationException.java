package com.imd.inventory.common.web;

import java.util.Map;

/**
 * A domain validation failure that should be reported as HTTP 400 with the same
 * {@code errors} field map shape as Jakarta Bean Validation failures.
 */
public class BusinessValidationException extends RuntimeException {

	private final Map<String, String> errors;

	public BusinessValidationException(String field, String message) {
		super(message);
		this.errors = Map.of(field, message);
	}

	public Map<String, String> getErrors() {
		return errors;
	}
}
