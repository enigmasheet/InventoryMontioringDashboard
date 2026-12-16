package com.imd.inventory.notification;

import java.util.List;

import com.imd.inventory.product.Product;
import com.imd.inventory.product.ProductRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

/**
 * Evaluates alerts for every product at or below its minimum stock level.
 * Each product is handled in its own transaction; the partial unique index on
 * unread low-stock notifications is the final guard against duplicate alerts.
 */
@Service
public class StockMonitorService {

	private static final Logger log = LoggerFactory.getLogger(StockMonitorService.class);

	private final ProductRepository productRepository;

	private final AlertNotificationWriter notificationWriter;

	public StockMonitorService(ProductRepository productRepository,
			AlertNotificationWriter notificationWriter) {
		this.productRepository = productRepository;
		this.notificationWriter = notificationWriter;
	}

	public MonitorRunResult run() {
		List<Product> lowStockProducts = productRepository.findLowStockProducts();
		int created = 0;
		int skipped = 0;
		for (Product product : lowStockProducts) {
			try {
				if (notificationWriter.evaluateAndCreate(product.getId())) {
					created++;
				}
				else {
					skipped++;
				}
			}
			catch (DataIntegrityViolationException duplicate) {
				// Another instance inserted the same unread alert concurrently.
				skipped++;
				log.debug("Skipped duplicate stock alert for product {}", product.getId());
			}
		}
		MonitorRunResult result = new MonitorRunResult(lowStockProducts.size(), created, skipped);
		if (created > 0) {
			log.info("Stock monitor evaluated {} low-stock products and created {} notifications",
					result.evaluated(), created);
		}
		else {
			log.debug("Stock monitor evaluated {} low-stock products; no new notifications", result.evaluated());
		}
		return result;
	}
}
