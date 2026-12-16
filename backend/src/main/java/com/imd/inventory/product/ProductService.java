package com.imd.inventory.product;

import java.util.Locale;

import com.imd.inventory.category.Category;
import com.imd.inventory.category.CategoryRepository;
import com.imd.inventory.common.web.DuplicateResourceException;
import com.imd.inventory.common.web.PageResponse;
import com.imd.inventory.common.web.ResourceNotFoundException;
import com.imd.inventory.common.web.VersionConflictException;
import com.imd.inventory.supplier.Supplier;
import com.imd.inventory.supplier.SupplierRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductService {

	private final ProductRepository productRepository;

	private final CategoryRepository categoryRepository;

	private final SupplierRepository supplierRepository;

	public ProductService(ProductRepository productRepository, CategoryRepository categoryRepository,
			SupplierRepository supplierRepository) {
		this.productRepository = productRepository;
		this.categoryRepository = categoryRepository;
		this.supplierRepository = supplierRepository;
	}

	@Transactional(readOnly = true)
	public PageResponse<ProductResponse> list(String search, Long categoryId, Long supplierId, Pageable pageable) {
		String normalizedSearch = normalize(search);
		String pattern = normalizedSearch == null
				? "%"
				: "%" + normalizedSearch.toLowerCase(Locale.ROOT) + "%";
		Page<Product> page = productRepository.search(pattern, categoryId, supplierId, pageable);
		return PageResponse.from(page, ProductMapper::toResponse);
	}

	@Transactional(readOnly = true)
	public ProductResponse get(Long id) {
		return ProductMapper.toResponse(requireProduct(id));
	}

	@Transactional
	public ProductResponse create(ProductCreateRequest request) {
		String sku = request.sku().trim();
		if (productRepository.existsBySkuIgnoreCase(sku)) {
			throw duplicateSku(sku);
		}

		Category category = requireCategory(request.categoryId());
		Supplier supplier = request.supplierId() == null ? null : requireSupplier(request.supplierId());
		Product product = new Product(sku, request.name().trim(), normalize(request.description()), category, supplier,
				request.unitPrice(), 0, request.minimumStockLevel());
		// Flush so database constraints and @PrePersist run before the response is mapped.
		return ProductMapper.toResponse(productRepository.saveAndFlush(product));
	}

	@Transactional
	public ProductResponse update(Long id, ProductUpdateRequest request) {
		Product product = requireProduct(id);
		if (product.getVersion() != request.version()) {
			throw versionConflict();
		}

		String sku = request.sku().trim();
		if (productRepository.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
			throw duplicateSku(sku);
		}

		Category category = requireCategory(request.categoryId());
		Supplier supplier = request.supplierId() == null ? null : requireSupplier(request.supplierId());
		product.setSku(sku);
		product.setName(request.name().trim());
		product.setDescription(normalize(request.description()));
		product.setCategory(category);
		product.setSupplier(supplier);
		product.setUnitPrice(request.unitPrice());
		product.setMinimumStockLevel(request.minimumStockLevel());
		// Never change quantityOnHand here: stock movements own that field.
		return ProductMapper.toResponse(productRepository.saveAndFlush(product));
	}

	@Transactional
	public void delete(Long id) {
		Product product = requireProduct(id);
		productRepository.delete(product);
		productRepository.flush();
	}

	private Product requireProduct(Long id) {
		return productRepository.findDetailedById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Product " + id + " was not found"));
	}

	private Category requireCategory(Long id) {
		return categoryRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Category " + id + " was not found"));
	}

	private Supplier requireSupplier(Long id) {
		return supplierRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Supplier " + id + " was not found"));
	}

	private static DuplicateResourceException duplicateSku(String sku) {
		return new DuplicateResourceException("A product with SKU \"" + sku + "\" already exists");
	}

	private static VersionConflictException versionConflict() {
		return new VersionConflictException("This product was modified by another request. Refresh and try again.");
	}

	private static String normalize(String value) {
		if (value == null) {
			return null;
		}
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
