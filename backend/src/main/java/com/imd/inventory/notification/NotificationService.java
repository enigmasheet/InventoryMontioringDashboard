package com.imd.inventory.notification;

import com.imd.inventory.common.web.PageResponse;
import com.imd.inventory.common.web.ResourceNotFoundException;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

	private final NotificationRepository notificationRepository;

	public NotificationService(NotificationRepository notificationRepository) {
		this.notificationRepository = notificationRepository;
	}

	@Transactional(readOnly = true)
	public PageResponse<NotificationResponse> list(NotificationStatus status, Pageable pageable) {
		Page<Notification> page = status == null
				? notificationRepository.findAllByOrderByCreatedAtDescIdDesc(pageable)
				: notificationRepository.findByStatusOrderByCreatedAtDescIdDesc(status, pageable);
		return PageResponse.from(page, NotificationMapper::toResponse);
	}

	@Transactional(readOnly = true)
	public UnreadCountResponse unreadCount() {
		return new UnreadCountResponse(notificationRepository.countByStatus(NotificationStatus.UNREAD));
	}

	/**
	 * Marks one notification read. Calling this for an already read notification
	 * is idempotent and keeps the original {@code readAt} timestamp.
	 */
	@Transactional
	public NotificationResponse markRead(Long id) {
		Notification notification = notificationRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Notification " + id + " was not found"));
		notification.markRead();
		return NotificationMapper.toResponse(notification);
	}

	@Transactional
	public MarkAllReadResponse markAllRead() {
		int updated = notificationRepository.markAllRead(NotificationStatus.READ, NotificationStatus.UNREAD,
				Notification.nowMicros());
		return new MarkAllReadResponse(updated);
	}
}
