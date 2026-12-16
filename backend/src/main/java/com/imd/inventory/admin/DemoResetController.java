package com.imd.inventory.admin;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class DemoResetController {

	private final DemoResetService resetService;

	public DemoResetController(DemoResetService resetService) {
		this.resetService = resetService;
	}

	/**
	 * Clears every business table and restarts identity sequences so the demo can
	 * start over. Only the administrator role may call this endpoint.
	 */
	@PostMapping("/reset")
	@PreAuthorize("hasRole('ADMIN')")
	public ResetSummaryResponse reset() {
		return resetService.reset();
	}
}
