package com.imd.inventory.product;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductResponse(
		Long id,
		String sku,
		String name,
		String description,
		Long categoryId,
		String categoryName,
		Long supplierId,
		String supplierName,
		BigDecimal unitPrice,
		int quantityOnHand,
		int minimumStockLevel,
		boolean lowStock,
		long version,
		Instant createdAt,
		Instant updatedAt) {
}
