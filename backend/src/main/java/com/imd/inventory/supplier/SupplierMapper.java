package com.imd.inventory.supplier;

public final class SupplierMapper {

	private SupplierMapper() {
	}

	public static SupplierResponse toResponse(Supplier supplier) {
		return new SupplierResponse(supplier.getId(), supplier.getName(), supplier.getContactName(),
				supplier.getEmail(), supplier.getPhone(), supplier.getAddress(), supplier.getCreatedAt(),
				supplier.getUpdatedAt());
	}
}
