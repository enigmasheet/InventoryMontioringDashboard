package com.imd.inventory.supplier;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SupplierRequest(
		@NotBlank(message = "Name is required")
		@Size(max = 120, message = "Name must be at most 120 characters")
		String name,

		@Size(max = 100, message = "Contact name must be at most 100 characters")
		String contactName,

		@Email(message = "Email must be a valid email address")
		@Size(max = 120, message = "Email must be at most 120 characters")
		String email,

		@Size(max = 30, message = "Phone must be at most 30 characters")
		String phone,

		@Size(max = 255, message = "Address must be at most 255 characters")
		String address) {
}
