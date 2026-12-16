package com.imd.inventory.admin;

/**
 * Raised when a demo reset is requested while background report workers may
 * still be writing to the tables that would be truncated.
 */
public class ResetInProgressException extends RuntimeException {

	public ResetInProgressException(String message) {
		super(message);
	}
}
