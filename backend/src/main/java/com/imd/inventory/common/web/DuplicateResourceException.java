package com.imd.inventory.common.web;

/**
 * Thrown when a write would violate a uniqueness rule. Mapped to HTTP 409.
 */
public class DuplicateResourceException extends RuntimeException {

	public DuplicateResourceException(String message) {
		super(message);
	}
}
