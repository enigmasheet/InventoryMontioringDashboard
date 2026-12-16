package com.imd.inventory.stock;

import java.time.Instant;

public record StockMovementResponse(
		Long id,
		Long productId,
		String productSku,
		String productName,
		StockTransactionType type,
		int quantity,
		int previousQuantity,
		int newQuantity,
		String note,
		String performedBy,
		Instant createdAt) {
}
