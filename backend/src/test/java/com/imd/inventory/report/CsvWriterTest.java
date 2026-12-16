package com.imd.inventory.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class CsvWriterTest {

	@Test
	void writesHeaderAndRowsWithCrlfLineEndings() {
		CsvWriter csv = new CsvWriter().header("SKU", "Name").row("BEV-1", "Cola 500 ml").row("BEV-2", "Water 1 L");

		assertThat(csv.content()).isEqualTo("SKU,Name\r\nBEV-1,Cola 500 ml\r\nBEV-2,Water 1 L\r\n");
		assertThat(csv.rowCount()).isEqualTo(2);
	}

	@Test
	void headerOnlyReportHasZeroRows() {
		CsvWriter csv = new CsvWriter().header("SKU", "Name");

		assertThat(csv.content()).isEqualTo("SKU,Name\r\n");
		assertThat(csv.rowCount()).isZero();
	}

	@Test
	void quotesCommasQuotesAndNewlinesPerRfc4180() {
		CsvWriter csv = new CsvWriter().header("Note").row("a, b").row("say \"hi\"").row("line1\nline2")
				.row("carriage\rreturn");

		assertThat(csv.content()).isEqualTo(
				"Note\r\n\"a, b\"\r\n\"say \"\"hi\"\"\"\r\n\"line1\nline2\"\r\n\"carriage\rreturn\"\r\n");
	}

	@Test
	void guardsSpreadsheetFormulaTriggersInDataRows() {
		CsvWriter csv = new CsvWriter().header("Value")
				.row("=SUM(A1:A2)")
				.row("=HYPERLINK(\"http://example.test\",\"click\")")
				.row("+cmd")
				.row("@risk")
				.row("-2+3")
				.row("\tTabbed");

		String[] cells = csv.content().split("\r\n", -1);
		assertThat(cells[1]).isEqualTo("'=SUM(A1:A2)");
		assertThat(cells[2]).isEqualTo("\"'=HYPERLINK(\"\"http://example.test\"\",\"\"click\"\")\"");
		assertThat(cells[3]).isEqualTo("'+cmd");
		assertThat(cells[4]).isEqualTo("'@risk");
		assertThat(cells[5]).isEqualTo("'-2+3");
		assertThat(cells[6]).isEqualTo("'\tTabbed");
	}

	@Test
	void keepsPlainSignedNumbersNumeric() {
		CsvWriter csv = new CsvWriter().header("Qty").row("-3").row("-12.50").row("0");

		String[] cells = csv.content().split("\r\n", -1);
		assertThat(cells[1]).isEqualTo("-3");
		assertThat(cells[2]).isEqualTo("-12.50");
		assertThat(cells[3]).isEqualTo("0");
	}

	@Test
	void doesNotPrefixHeaderNamesAndTreatsNullCellsAsEmpty() {
		CsvWriter csv = new CsvWriter().header("=Header").row((String) null).row("");

		assertThat(csv.content()).isEqualTo("=Header\r\n\r\n\r\n");
		assertThat(csv.rowCount()).isEqualTo(2);
	}

	@Test
	void rejectsRowsBeforeHeaderOrWithWrongColumnCount() {
		CsvWriter withoutHeader = new CsvWriter();
		assertThatThrownBy(() -> withoutHeader.row("a")).isInstanceOf(IllegalStateException.class);

		CsvWriter csv = new CsvWriter().header("A", "B");
		assertThatThrownBy(() -> csv.header("C")).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> csv.row("only-one")).isInstanceOf(IllegalArgumentException.class)
				.hasMessage("Expected 2 cells but got 1");
		assertThatThrownBy(() -> new CsvWriter().header()).isInstanceOf(IllegalArgumentException.class);
	}
}
