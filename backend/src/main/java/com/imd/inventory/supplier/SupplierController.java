package com.imd.inventory.supplier;

import java.net.URI;

import com.imd.inventory.common.web.PageResponse;

import jakarta.validation.Valid;

import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/suppliers")
public class SupplierController {

	private final SupplierService supplierService;

	public SupplierController(SupplierService supplierService) {
		this.supplierService = supplierService;
	}

	@GetMapping
	public PageResponse<SupplierResponse> list(@RequestParam(required = false) String search,
			@PageableDefault(size = 20, sort = "name") Pageable pageable) {
		return supplierService.list(search, pageable);
	}

	@GetMapping("/{id}")
	public SupplierResponse get(@PathVariable Long id) {
		return supplierService.get(id);
	}

	@PostMapping
	public ResponseEntity<SupplierResponse> create(@Valid @RequestBody SupplierRequest request) {
		SupplierResponse created = supplierService.create(request);
		return ResponseEntity.created(URI.create("/api/suppliers/" + created.id())).body(created);
	}

	@PutMapping("/{id}")
	public SupplierResponse update(@PathVariable Long id, @Valid @RequestBody SupplierRequest request) {
		return supplierService.update(id, request);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		supplierService.delete(id);
	}
}
