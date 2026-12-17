package com.imd.inventory.notification;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import com.imd.inventory.product.Product;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

/**
 * Persisted low-stock alert. Lifecycle: UNREAD → READ when acknowledged, and
 * UNREAD/READ → RESOLVED when the product recovers above its minimum level.
 * Only one unread LOW_STOCK notification per product is allowed; the database
 * enforces this with a partial unique index.
 */
@Entity
@Table(name = "notifications")
public class Notification {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "product_id", nullable = false)
	private Product product;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 30)
	private NotificationType type;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private NotificationStatus status = NotificationStatus.UNREAD;

	@Column(nullable = false, length = 255)
	private String message;

	@Column(nullable = false)
	private int quantity;

	@Column(nullable = false)
	private int threshold;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "read_at")
	private Instant readAt;

	@Column(name = "resolved_at")
	private Instant resolvedAt;

	protected Notification() {
	}

	public Notification(Product product, NotificationType type, String message, int quantity, int threshold) {
		this.product = product;
		this.type = type;
		this.message = message;
		this.quantity = quantity;
		this.threshold = threshold;
	}

	@PrePersist
	void onCreate() {
		if (createdAt == null) {
			// PostgreSQL stores microsecond precision; truncate so the persisted value matches the first response.
			createdAt = nowMicros();
		}
	}

	public void markRead() {
		if (status == NotificationStatus.UNREAD) {
			status = NotificationStatus.READ;
			readAt = nowMicros();
		}
	}

	/**
	 * Resolves an active alert after the product recovers. Already resolved
	 * alerts keep their original resolution timestamp.
	 */
	public void markResolved() {
		if (status == NotificationStatus.UNREAD || status == NotificationStatus.READ) {
			status = NotificationStatus.RESOLVED;
			resolvedAt = nowMicros();
		}
	}

	/** Current UTC instant at the microsecond precision the database column stores. */
	public static Instant nowMicros() {
		return Instant.now().truncatedTo(ChronoUnit.MICROS);
	}

	public Long getId() {
		return id;
	}

	public Product getProduct() {
		return product;
	}

	public NotificationType getType() {
		return type;
	}

	public NotificationStatus getStatus() {
		return status;
	}

	public String getMessage() {
		return message;
	}

	public int getQuantity() {
		return quantity;
	}

	public int getThreshold() {
		return threshold;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getReadAt() {
		return readAt;
	}

	public Instant getResolvedAt() {
		return resolvedAt;
	}
}
