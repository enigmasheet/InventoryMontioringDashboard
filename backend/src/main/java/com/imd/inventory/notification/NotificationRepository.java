package com.imd.inventory.notification;

import java.time.Instant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

	Page<Notification> findAllByOrderByCreatedAtDesc(Pageable pageable);

	Page<Notification> findByStatusOrderByCreatedAtDesc(NotificationStatus status, Pageable pageable);

	long countByStatus(NotificationStatus status);

	boolean existsByProductIdAndTypeAndStatus(Long productId, NotificationType type, NotificationStatus status);

	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("""
			update Notification n
			set n.status = :readStatus, n.readAt = :readAt
			where n.status = :unreadStatus
			""")
	int markAllRead(@Param("readStatus") NotificationStatus readStatus,
			@Param("unreadStatus") NotificationStatus unreadStatus,
			@Param("readAt") Instant readAt);
}
