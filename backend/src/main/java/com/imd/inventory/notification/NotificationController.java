package com.imd.inventory.notification;

import com.imd.inventory.common.web.PageResponse;

import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

	private final NotificationService notificationService;

	public NotificationController(NotificationService notificationService) {
		this.notificationService = notificationService;
	}

	@GetMapping
	public PageResponse<NotificationResponse> list(@RequestParam(required = false) NotificationStatus status,
			@PageableDefault(size = 20) Pageable pageable) {
		return notificationService.list(status, pageable);
	}

	@GetMapping("/unread-count")
	public UnreadCountResponse unreadCount() {
		return notificationService.unreadCount();
	}

	@PostMapping("/{id}/read")
	public NotificationResponse markRead(@PathVariable Long id) {
		return notificationService.markRead(id);
	}

	@PostMapping("/read-all")
	public MarkAllReadResponse markAllRead() {
		return notificationService.markAllRead();
	}
}
