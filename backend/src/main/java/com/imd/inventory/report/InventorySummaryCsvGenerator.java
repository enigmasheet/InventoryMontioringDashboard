package com.imd.inventory.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Inventory snapshot: one row per product with its current quantity, minimum
 * level, stock value, and derived stock status.
 */
@Component
public class InventorySummaryCsvGenerator implements ReportCsvGenerator {

	private final ProductRepository productRepository;

	public InventorySummaryCsvGenerator(ProductRepository productRepository) {
		this.productRepository = productRepository;
	}

	@Override
	public ReportType type() {
		return ReportType.INVENTORY_SUMMARY;
	}

	@Override
	@Transactional(readOnly = true)
	public GeneratedReport generate() {
		List<Product> products = productRepository.findAllForInventorySummary();
		CsvWriter csv = new CsvWriter().header("SKU", "Name", "Category", "Supplier", "Unit Price",
				"Quantity On Hand", "Minimum Stock Level", "Units Value", "Stock Status", "Updated At (UTC)");
		for (Product product : products) {
			int quantity = product.getQuantityOnHand();
			int minimum = product.getMinimumStockLevel();
			String status = quantity == 0 ? "OUT_OF_STOCK" : quantity <= minimum ? "LOW_STOCK" : "IN_STOCK";
			BigDecimal unitsValue = product.getUnitPrice().multiply(BigDecimal.valueOf(quantity))
					.setScale(2, RoundingMode.HALF_UP);
			csv.row(product.getSku(), product.getName(), product.getCategory().getName(),
					product.getSupplier() != null ? product.getSupplier().getName() : "",
					product.getUnitPrice().toPlainString(), Integer.toString(quantity),
					Integer.toString(minimum), unitsValue.toPlainString(), status,
					product.getUpdatedAt().toString());
		}
		return new GeneratedReport(ReportFileNames.create("inventory-summary"), csv.content(), csv.rowCount());
	}
}
