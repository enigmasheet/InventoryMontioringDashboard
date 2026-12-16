package com.imd.inventory.stock;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * A stock movement request. For {@code STOCK_IN} and {@code STOCK_OUT},
 * quantity is a positive amount. For {@code ADJUSTMENT}, quantity is a signed
 * delta that must not be zero.
 */
public record StockMovementRequest(
		@NotNull(message = "Product is required")
		@Positive(message = "Product must be a valid reference")
		Long productId,

		@NotNull(message = "Movement type is required")
		StockTransactionType type,

		@NotNull(message = "Quantity is required")
		Integer quantity,

		@Size(max = 255, message = "Note must be at most 255 characters")
		String note) {
}
