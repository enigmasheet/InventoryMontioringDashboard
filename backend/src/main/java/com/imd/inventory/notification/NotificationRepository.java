package com.imd.inventory.notification;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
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

	/** Distinct products that still have an alert awaiting recovery. */
	@Query("""
			select distinct n.product.id from Notification n
			where n.type = :type and n.status in :statuses
			""")
	List<Long> findProductIdsByTypeAndStatusIn(@Param("type") NotificationType type,
			@Param("statuses") Collection<NotificationStatus> statuses);

	/**
	 * Resolves every active alert for one product. The status guard makes the
	 * operation idempotent under concurrent monitor runs.
	 */
	@Modifying(clearAutomatically = true, flushAutomatically = true)
	@Query("""
			update Notification n
			set n.status = :resolvedStatus, n.resolvedAt = :resolvedAt
			where n.product.id = :productId
			  and n.type = :type
			  and n.status in :activeStatuses
			""")
	int resolveActiveForProduct(@Param("productId") Long productId, @Param("type") NotificationType type,
			@Param("activeStatuses") Collection<NotificationStatus> activeStatuses,
			@Param("resolvedStatus") NotificationStatus resolvedStatus,
			@Param("resolvedAt") Instant resolvedAt);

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
