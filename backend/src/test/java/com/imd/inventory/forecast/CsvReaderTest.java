package com.imd.inventory.forecast;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;

class CsvReaderTest {

	@Test
	void parsesQuotedFieldsEscapedQuotesCommasAndEmbeddedNewlines() {
		String csv = "sku,name,note\r\nA1,\"Cola, 330 ml\",\"say \"\"hi\"\"\"\r\nA2,Water,\"line1\nline2\"\r\n";

		List<CsvReader.CsvRow> rows = CsvReader.parse(csv);

		assertThat(rows).hasSize(3);
		assertThat(rows.get(0).lineNumber()).isEqualTo(1);
		assertThat(rows.get(0).cells()).containsExactly("sku", "name", "note");
		assertThat(rows.get(1).lineNumber()).isEqualTo(2);
		assertThat(rows.get(1).cells()).containsExactly("A1", "Cola, 330 ml", "say \"hi\"");
		assertThat(rows.get(2).lineNumber()).isEqualTo(3);
		assertThat(rows.get(2).cells()).containsExactly("A2", "Water", "line1\nline2");
	}

	@Test
	void stripsUtf8BomSkipsBlankLinesAndKeepsTrailingEmptyCells() {
		String csv = "\uFEFFa,b,c\n\n1,2,\n\n3,4,5";

		List<CsvReader.CsvRow> rows = CsvReader.parse(csv);

		assertThat(rows).hasSize(3);
		assertThat(rows.get(0).cells()).containsExactly("a", "b", "c");
		assertThat(rows.get(1).cells()).containsExactly("1", "2", "");
		assertThat(rows.get(2).cells()).containsExactly("3", "4", "5");
	}

	@Test
	void parsesCellWithOnlyCommasAsEmptyCells() {
		List<CsvReader.CsvRow> rows = CsvReader.parse("a,b,c\n,,\n");

		assertThat(rows).hasSize(2);
		assertThat(rows.get(1).cells()).containsExactly("", "", "");
	}

	@Test
	void returnsEmptyListForNullOrEmptyInput() {
		assertThat(CsvReader.parse(null)).isEmpty();
		assertThat(CsvReader.parse("")).isEmpty();
	}

	@Test
	void reportsUnterminatedQuoteWithStartingLine() {
		assertThatThrownBy(() -> CsvReader.parse("a,b\n1,\"open"))
				.isInstanceOf(CsvReader.CsvFormatException.class)
				.hasMessage("Unterminated quoted field")
				.satisfies(ex -> assertThat(((CsvReader.CsvFormatException) ex).getLineNumber()).isEqualTo(2));
	}
}
