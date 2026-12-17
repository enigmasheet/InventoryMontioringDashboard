package com.imd.inventory.stock;

import java.time.Instant;

import com.imd.inventory.product.Product;
import com.imd.inventory.user.User;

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
 * Immutable audit record of a stock movement. Adjustment rows store a signed
 * delta, while stock-in and stock-out rows store a positive quantity.
 */
@Entity
@Table(name = "stock_transactions")
public class StockTransaction {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "product_id", nullable = false)
	private Product product;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private StockTransactionType type;

	@Column(nullable = false)
	private int quantity;

	@Column(name = "previous_quantity", nullable = false)
	private int previousQuantity;

	@Column(name = "new_quantity", nullable = false)
	private int newQuantity;

	@Column(length = 255)
	private String note;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "performed_by")
	private User performedBy;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	protected StockTransaction() {
	}

	public StockTransaction(Product product, StockTransactionType type, int quantity, int previousQuantity,
			int newQuantity, String note, User performedBy) {
		this(product, type, quantity, previousQuantity, newQuantity, note, performedBy, null);
	}

	/** Builds a dated ledger row, used when importing seeded demo inventory history. */
	public StockTransaction(Product product, StockTransactionType type, int quantity, int previousQuantity,
			int newQuantity, String note, User performedBy, Instant createdAt) {
		this.product = product;
		this.type = type;
		this.quantity = quantity;
		this.previousQuantity = previousQuantity;
		this.newQuantity = newQuantity;
		this.note = note;
		this.performedBy = performedBy;
		this.createdAt = createdAt;
	}

	@PrePersist
	void onCreate() {
		if (createdAt == null) {
			createdAt = Instant.now();
		}
	}

	public Long getId() {
		return id;
	}

	public Product getProduct() {
		return product;
	}

	public StockTransactionType getType() {
		return type;
	}

	public int getQuantity() {
		return quantity;
	}

	public int getPreviousQuantity() {
		return previousQuantity;
	}

	public int getNewQuantity() {
		return newQuantity;
	}

	public String getNote() {
		return note;
	}

	public User getPerformedBy() {
		return performedBy;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
