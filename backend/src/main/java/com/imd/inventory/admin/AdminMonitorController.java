package com.imd.inventory.admin;

import com.imd.inventory.notification.MonitorStatusResponse;
import com.imd.inventory.notification.MonitorStatusService;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/monitor")
public class AdminMonitorController {

	private final MonitorStatusService monitorStatusService;

	public AdminMonitorController(MonitorStatusService monitorStatusService) {
		this.monitorStatusService = monitorStatusService;
	}

	/** Latest scheduled stock monitor outcome; administrators only. */
	@GetMapping("/status")
	@PreAuthorize("hasRole('ADMIN')")
	public MonitorStatusResponse status() {
		return monitorStatusService.status();
	}
}
