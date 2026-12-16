package com.imd.inventory.common.web;

/**
 * Raised when a client submits an update using a stale optimistic-lock version.
 */
public class VersionConflictException extends RuntimeException {

	public VersionConflictException(String message) {
		super(message);
	}
}
