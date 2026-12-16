package com.imd.inventory.report;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Low-stock report: products at or below their minimum stock level, with the
 * shortfall and the estimated restock value.
 */
@Component
public class LowStockCsvGenerator implements ReportCsvGenerator {

	private final ProductRepository productRepository;

	public LowStockCsvGenerator(ProductRepository productRepository) {
		this.productRepository = productRepository;
	}

	@Override
	public ReportType type() {
		return ReportType.LOW_STOCK;
	}

	@Override
	@Transactional(readOnly = true)
	public GeneratedReport generate() {
		List<Product> products = productRepository.findLowStockForReport();
		CsvWriter csv = new CsvWriter().header("SKU", "Name", "Category", "Supplier", "Quantity On Hand",
				"Minimum Stock Level", "Shortfall", "Stock Status", "Unit Price", "Restock Value");
		for (Product product : products) {
			int quantity = product.getQuantityOnHand();
			int minimum = product.getMinimumStockLevel();
			int shortfall = Math.max(minimum - quantity, 0);
			String status = quantity == 0 ? "OUT_OF_STOCK" : "LOW_STOCK";
			BigDecimal restockValue = product.getUnitPrice().multiply(BigDecimal.valueOf(shortfall))
					.setScale(2, RoundingMode.HALF_UP);
			csv.row(product.getSku(), product.getName(), product.getCategory().getName(),
					product.getSupplier() != null ? product.getSupplier().getName() : "",
					Integer.toString(quantity), Integer.toString(minimum), Integer.toString(shortfall),
					status, product.getUnitPrice().toPlainString(), restockValue.toPlainString());
		}
		return new GeneratedReport(ReportFileNames.create("low-stock"), csv.content(), csv.rowCount());
	}
}
