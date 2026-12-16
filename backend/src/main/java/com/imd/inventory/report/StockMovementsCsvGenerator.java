package com.imd.inventory.report;

import java.util.List;

import com.imd.inventory.stock.StockTransaction;
import com.imd.inventory.stock.StockTransactionRepository;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stock movement history in chronological ledger order. Adjustment quantities
 * are signed deltas; stock-in and stock-out quantities are positive amounts.
 */
@Component
public class StockMovementsCsvGenerator implements ReportCsvGenerator {

	private final StockTransactionRepository stockTransactionRepository;

	public StockMovementsCsvGenerator(StockTransactionRepository stockTransactionRepository) {
		this.stockTransactionRepository = stockTransactionRepository;
	}

	@Override
	public ReportType type() {
		return ReportType.STOCK_MOVEMENTS;
	}

	@Override
	@Transactional(readOnly = true)
	public GeneratedReport generate() {
		List<StockTransaction> transactions = stockTransactionRepository.findAllForReport();
		CsvWriter csv = new CsvWriter().header("Transaction ID", "Created At (UTC)", "Type", "SKU", "Product Name",
				"Quantity", "Previous On Hand", "New On Hand", "Note", "Performed By");
		for (StockTransaction transaction : transactions) {
			csv.row(Long.toString(transaction.getId()), transaction.getCreatedAt().toString(),
					transaction.getType().name(), transaction.getProduct().getSku(),
					transaction.getProduct().getName(), Integer.toString(transaction.getQuantity()),
					Integer.toString(transaction.getPreviousQuantity()),
					Integer.toString(transaction.getNewQuantity()),
					transaction.getNote() != null ? transaction.getNote() : "",
					transaction.getPerformedBy() != null ? transaction.getPerformedBy().getUsername() : "");
		}
		return new GeneratedReport(ReportFileNames.create("stock-movements"), csv.content(), csv.rowCount());
	}
}
