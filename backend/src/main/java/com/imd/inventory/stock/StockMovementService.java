package com.imd.inventory.stock;

import com.imd.inventory.common.web.BusinessValidationException;
import com.imd.inventory.common.web.PageResponse;
import com.imd.inventory.common.web.ResourceNotFoundException;
import com.imd.inventory.notification.AlertNotificationWriter;
import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;
import com.imd.inventory.user.User;
import com.imd.inventory.user.UserRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StockMovementService {

	private final StockTransactionRepository stockTransactionRepository;

	private final ProductRepository productRepository;

	private final UserRepository userRepository;

	private final AlertNotificationWriter alertNotificationWriter;

	public StockMovementService(StockTransactionRepository stockTransactionRepository,
			ProductRepository productRepository, UserRepository userRepository,
			AlertNotificationWriter alertNotificationWriter) {
		this.stockTransactionRepository = stockTransactionRepository;
		this.productRepository = productRepository;
		this.userRepository = userRepository;
		this.alertNotificationWriter = alertNotificationWriter;
	}

	@Transactional(readOnly = true)
	public PageResponse<StockMovementResponse> list(Long productId, StockTransactionType type, Pageable pageable) {
		Page<StockTransaction> page;
		if (productId != null && type != null) {
			page = stockTransactionRepository.findByProductIdAndTypeOrderByCreatedAtDescIdDesc(productId, type,
					pageable);
		}
		else if (productId != null) {
			page = stockTransactionRepository.findByProductIdOrderByCreatedAtDescIdDesc(productId, pageable);
		}
		else if (type != null) {
			page = stockTransactionRepository.findByTypeOrderByCreatedAtDescIdDesc(type, pageable);
		}
		else {
			page = stockTransactionRepository.findAllByOrderByCreatedAtDescIdDesc(pageable);
		}
		return PageResponse.from(page, StockMovementMapper::toResponse);
	}

	/**
	 * Applies one stock movement in a single transaction. The product row is
	 * locked with {@code SELECT ... FOR UPDATE}, so concurrent movements on the
	 * same product are serialized and each ledger row records the true previous
	 * and new quantity.
	 */
	@Transactional
	public StockMovementResponse record(StockMovementRequest request, String username) {
		Product product = productRepository.findByIdForUpdate(request.productId())
				.orElseThrow(() -> new ResourceNotFoundException(
						"Product " + request.productId() + " was not found"));

		int quantity = request.quantity();
		int previous = product.getQuantityOnHand();
		int newQuantity = calculateNewQuantity(request.type(), quantity, previous);

		User performedBy = userRepository.findByUsername(username).orElse(null);
		product.setQuantityOnHand(newQuantity);
		StockTransaction transaction = stockTransactionRepository.saveAndFlush(new StockTransaction(product,
				request.type(), quantity, previous, newQuantity, normalize(request.note()), performedBy));
		StockMovementResponse response = StockMovementMapper.toResponse(transaction);
		// Reconcile the low-stock alert in the same transaction. The product row
		// is already locked by this transaction, so this cannot race a monitor run,
		// and no second pooled connection is needed while this one is held.
		alertNotificationWriter.sync(product.getId());
		return response;
	}

	private static int calculateNewQuantity(StockTransactionType type, int quantity, int previous) {
		return switch (type) {
			case STOCK_IN -> {
				if (quantity <= 0) {
					throw invalidQuantity("Quantity must be greater than zero for stock in.");
				}
				long next = (long) previous + quantity;
				if (next > Integer.MAX_VALUE) {
					throw invalidQuantity("Stock in quantity is too large for the current stock level.");
				}
				yield (int) next;
			}
			case STOCK_OUT -> {
				if (quantity <= 0) {
					throw invalidQuantity("Quantity must be greater than zero for stock out.");
				}
				if (quantity > previous) {
					throw invalidQuantity("Insufficient stock: only " + previous + " units are available.");
				}
				yield previous - quantity;
			}
			case ADJUSTMENT -> {
				if (quantity == 0) {
					throw invalidQuantity("Adjustment quantity must not be zero.");
				}
				long next = (long) previous + quantity;
				if (next < 0) {
					throw invalidQuantity("Adjustment would reduce stock below zero; current stock is "
							+ previous + ".");
				}
				if (next > Integer.MAX_VALUE) {
					throw invalidQuantity("Adjustment is too large for the current stock level.");
				}
				yield (int) next;
			}
		};
	}

	private static BusinessValidationException invalidQuantity(String message) {
		return new BusinessValidationException("quantity", message);
	}

	private static String normalize(String value) {
		if (value == null) {
			return null;
		}
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
