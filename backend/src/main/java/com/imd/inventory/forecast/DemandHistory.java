package com.imd.inventory.forecast;

import java.time.LocalDate;

import com.imd.inventory.common.persistence.AuditableEntity;
import com.imd.inventory.product.Product;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** One product's total demand for a single calendar month (period start is the 1st). */
@Entity
@Table(name = "demand_history")
public class DemandHistory extends AuditableEntity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "product_id", nullable = false)
	private Product product;

	@Column(name = "period_start", nullable = false)
	private LocalDate periodStart;

	@Column(name = "demand_quantity", nullable = false)
	private int demandQuantity;

	protected DemandHistory() {
	}

	public DemandHistory(Product product, LocalDate periodStart, int demandQuantity) {
		this.product = product;
		this.periodStart = periodStart;
		this.demandQuantity = demandQuantity;
	}

	public Long getId() {
		return id;
	}

	public Product getProduct() {
		return product;
	}

	public LocalDate getPeriodStart() {
		return periodStart;
	}

	public int getDemandQuantity() {
		return demandQuantity;
	}
}
