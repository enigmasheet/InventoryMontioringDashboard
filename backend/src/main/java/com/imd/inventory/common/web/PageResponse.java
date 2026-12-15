package com.imd.inventory.common.web;

import java.util.List;
import java.util.function.Function;

import org.springframework.data.domain.Page;

/**
 * Stable pagination contract. Spring Data's {@code Page} serialization is an
 * implementation detail, so API clients receive this explicit shape instead.
 */
public record PageResponse<T>(
		List<T> content,
		int page,
		int size,
		long totalElements,
		int totalPages,
		boolean first,
		boolean last) {

	public static <T, R> PageResponse<R> from(Page<T> page, Function<? super T, ? extends R> mapper) {
		List<R> content = page.getContent().stream().map(mapper).toList();
		return new PageResponse<>(content, page.getNumber(), page.getSize(), page.getTotalElements(),
				page.getTotalPages(), page.isFirst(), page.isLast());
	}
}
