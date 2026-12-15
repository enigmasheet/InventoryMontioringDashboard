package com.imd.inventory.category;

public final class CategoryMapper {

	private CategoryMapper() {
	}

	public static CategoryResponse toResponse(Category category) {
		return new CategoryResponse(category.getId(), category.getName(), category.getDescription(),
				category.getCreatedAt(), category.getUpdatedAt());
	}
}
