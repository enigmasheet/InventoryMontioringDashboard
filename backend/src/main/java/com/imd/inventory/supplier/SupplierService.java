package com.imd.inventory.supplier;

import com.imd.inventory.common.web.DuplicateResourceException;
import com.imd.inventory.common.web.PageResponse;
import com.imd.inventory.common.web.ResourceNotFoundException;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SupplierService {

	private final SupplierRepository supplierRepository;

	public SupplierService(SupplierRepository supplierRepository) {
		this.supplierRepository = supplierRepository;
	}

	@Transactional(readOnly = true)
	public PageResponse<SupplierResponse> list(String search, Pageable pageable) {
		Page<Supplier> page = (search == null || search.isBlank())
				? supplierRepository.findAll(pageable)
				: supplierRepository.findByNameContainingIgnoreCase(search.trim(), pageable);
		return PageResponse.from(page, SupplierMapper::toResponse);
	}

	@Transactional(readOnly = true)
	public SupplierResponse get(Long id) {
		return SupplierMapper.toResponse(requireSupplier(id));
	}

	@Transactional
	public SupplierResponse create(SupplierRequest request) {
		String name = request.name().trim();
		if (supplierRepository.existsByNameIgnoreCase(name)) {
			throw duplicate(name);
		}

		Supplier supplier = new Supplier(name, normalize(request.contactName()), normalize(request.email()),
				normalize(request.phone()), normalize(request.address()));
		return SupplierMapper.toResponse(supplierRepository.saveAndFlush(supplier));
	}

	@Transactional
	public SupplierResponse update(Long id, SupplierRequest request) {
		Supplier supplier = requireSupplier(id);
		String name = request.name().trim();
		if (supplierRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
			throw duplicate(name);
		}

		supplier.setName(name);
		supplier.setContactName(normalize(request.contactName()));
		supplier.setEmail(normalize(request.email()));
		supplier.setPhone(normalize(request.phone()));
		supplier.setAddress(normalize(request.address()));
		// Flush so @PreUpdate runs and the response carries the new updatedAt.
		return SupplierMapper.toResponse(supplierRepository.saveAndFlush(supplier));
	}

	@Transactional
	public void delete(Long id) {
		supplierRepository.delete(requireSupplier(id));
	}

	private Supplier requireSupplier(Long id) {
		return supplierRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Supplier " + id + " was not found"));
	}

	private static DuplicateResourceException duplicate(String name) {
		return new DuplicateResourceException("A supplier named \"" + name + "\" already exists");
	}

	private static String normalize(String value) {
		if (value == null) {
			return null;
		}
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
