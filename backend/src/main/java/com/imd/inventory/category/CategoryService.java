package com.imd.inventory.category;

import com.imd.inventory.common.web.DuplicateResourceException;
import com.imd.inventory.common.web.PageResponse;
import com.imd.inventory.common.web.ResourceNotFoundException;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CategoryService {

	private final CategoryRepository categoryRepository;

	public CategoryService(CategoryRepository categoryRepository) {
		this.categoryRepository = categoryRepository;
	}

	@Transactional(readOnly = true)
	public PageResponse<CategoryResponse> list(String search, Pageable pageable) {
		Page<Category> page = (search == null || search.isBlank())
				? categoryRepository.findAll(pageable)
				: categoryRepository.findByNameContainingIgnoreCase(search.trim(), pageable);
		return PageResponse.from(page, CategoryMapper::toResponse);
	}

	@Transactional(readOnly = true)
	public CategoryResponse get(Long id) {
		return CategoryMapper.toResponse(requireCategory(id));
	}

	@Transactional
	public CategoryResponse create(CategoryRequest request) {
		String name = request.name().trim();
		if (categoryRepository.existsByNameIgnoreCase(name)) {
			throw duplicate(name);
		}

		Category category = new Category(name, normalizeDescription(request.description()));
		return CategoryMapper.toResponse(categoryRepository.saveAndFlush(category));
	}

	@Transactional
	public CategoryResponse update(Long id, CategoryRequest request) {
		Category category = requireCategory(id);
		String name = request.name().trim();
		if (categoryRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
			throw duplicate(name);
		}

		category.setName(name);
		category.setDescription(normalizeDescription(request.description()));
		// Flush so @PreUpdate runs and the response carries the new updatedAt.
		return CategoryMapper.toResponse(categoryRepository.saveAndFlush(category));
	}

	@Transactional
	public void delete(Long id) {
		categoryRepository.delete(requireCategory(id));
	}

	private Category requireCategory(Long id) {
		return categoryRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Category " + id + " was not found"));
	}

	private static DuplicateResourceException duplicate(String name) {
		return new DuplicateResourceException("A category named \"" + name + "\" already exists");
	}

	private static String normalizeDescription(String description) {
		if (description == null) {
			return null;
		}
		String trimmed = description.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
