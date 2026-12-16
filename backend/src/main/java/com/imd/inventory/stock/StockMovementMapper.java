package com.imd.inventory.stock;

import com.imd.inventory.product.Product;
import com.imd.inventory.user.User;

public final class StockMovementMapper {

	private StockMovementMapper() {
	}

	public static StockMovementResponse toResponse(StockTransaction transaction) {
		Product product = transaction.getProduct();
		User performedBy = transaction.getPerformedBy();
		return new StockMovementResponse(
				transaction.getId(),
				product.getId(),
				product.getSku(),
				product.getName(),
				transaction.getType(),
				transaction.getQuantity(),
				transaction.getPreviousQuantity(),
				transaction.getNewQuantity(),
				transaction.getNote(),
				performedBy == null ? null : performedBy.getUsername(),
				transaction.getCreatedAt());
	}
}
