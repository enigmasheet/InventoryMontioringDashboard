package com.imd.inventory.notification;

import java.time.Instant;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

	@EntityGraph(attributePaths = "product")
	Page<Notification> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);

	@EntityGraph(attributePaths = "product")
	Page<Notification> findByStatusOrderByCreatedAtDescIdDesc(NotificationStatus status, Pageable pageable);

	long countByStatus(NotificationStatus status);

	Optional<Notification> findFirstByProductIdAndTypeOrderByCreatedAtDescIdDesc(Long productId,
			NotificationType type);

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
