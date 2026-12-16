package com.imd.inventory.product;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record ProductUpdateRequest(
		@NotBlank(message = "SKU is required")
		@Size(max = 40, message = "SKU must be at most 40 characters")
		String sku,

		@NotBlank(message = "Name is required")
		@Size(max = 120, message = "Name must be at most 120 characters")
		String name,

		@Size(max = 500, message = "Description must be at most 500 characters")
		String description,

		@NotNull(message = "Category is required")
		@Positive(message = "Category must be a valid reference")
		Long categoryId,

		@Positive(message = "Supplier must be a valid reference")
		Long supplierId,

		@NotNull(message = "Unit price is required")
		@DecimalMin(value = "0.00", message = "Unit price must be zero or greater")
		@Digits(integer = 10, fraction = 2, message = "Unit price must have at most 10 integer digits and 2 decimal places")
		BigDecimal unitPrice,

		@NotNull(message = "Minimum stock level is required")
		@PositiveOrZero(message = "Minimum stock level must be zero or greater")
		Integer minimumStockLevel,

		@NotNull(message = "Version is required")
		@PositiveOrZero(message = "Version must be zero or greater")
		Long version) {
}
