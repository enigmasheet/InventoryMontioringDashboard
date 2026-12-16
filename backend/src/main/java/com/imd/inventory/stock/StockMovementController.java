package com.imd.inventory.stock;

import java.net.URI;
import java.security.Principal;

import com.imd.inventory.common.web.PageResponse;

import jakarta.validation.Valid;

import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stock-movements")
public class StockMovementController {

	private final StockMovementService stockMovementService;

	public StockMovementController(StockMovementService stockMovementService) {
		this.stockMovementService = stockMovementService;
	}

	@GetMapping
	public PageResponse<StockMovementResponse> list(@RequestParam(required = false) Long productId,
			@RequestParam(required = false) StockTransactionType type,
			@PageableDefault(size = 20) Pageable pageable) {
		return stockMovementService.list(productId, type, pageable);
	}

	@PostMapping
	public ResponseEntity<StockMovementResponse> record(@Valid @RequestBody StockMovementRequest request,
			Principal principal) {
		StockMovementResponse created = stockMovementService.record(request, principal.getName());
		return ResponseEntity.created(URI.create("/api/stock-movements/" + created.id())).body(created);
	}
}
