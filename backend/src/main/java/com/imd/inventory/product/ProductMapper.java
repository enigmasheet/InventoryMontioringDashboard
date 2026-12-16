package com.imd.inventory.product;

import com.imd.inventory.category.Category;
import com.imd.inventory.supplier.Supplier;

public final class ProductMapper {

	private ProductMapper() {
	}

	public static ProductResponse toResponse(Product product) {
		Category category = product.getCategory();
		Supplier supplier = product.getSupplier();
		return new ProductResponse(
				product.getId(),
				product.getSku(),
				product.getName(),
				product.getDescription(),
				category.getId(),
				category.getName(),
				supplier == null ? null : supplier.getId(),
				supplier == null ? null : supplier.getName(),
				product.getUnitPrice(),
				product.getQuantityOnHand(),
				product.getMinimumStockLevel(),
				product.isLowStock(),
				product.getVersion(),
				product.getCreatedAt(),
				product.getUpdatedAt());
	}
}
