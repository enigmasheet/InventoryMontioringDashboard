package com.imd.inventory.forecast;

import java.util.ArrayList;
import java.util.List;

/**
 * Small RFC 4180-style CSV reader used for the demand history import. Supports
 * quoted fields, escaped quotes ({@code ""}), embedded commas and newlines,
 * CRLF/LF/CR record endings, blank-line skipping, and an optional UTF-8 BOM.
 */
public final class CsvReader {

	private CsvReader() {
	}

	/** A parsed record with the physical line number (1-based) where it starts. */
	public record CsvRow(int lineNumber, List<String> cells) {
	}

	/** Thrown when the CSV text cannot be tokenized (for example an unclosed quote). */
	public static final class CsvFormatException extends RuntimeException {

		private final int lineNumber;

		public CsvFormatException(int lineNumber, String message) {
			super(message);
			this.lineNumber = lineNumber;
		}

		public int getLineNumber() {
			return lineNumber;
		}
	}

	public static List<CsvRow> parse(String input) {
		List<CsvRow> rows = new ArrayList<>();
		if (input == null || input.isEmpty()) {
			return rows;
		}
		String text = input.charAt(0) == '\uFEFF' ? input.substring(1) : input;
		int length = text.length();
		int index = 0;
		int line = 1;
		int rowStartLine = 1;

		List<String> cells = new ArrayList<>();
		StringBuilder cell = new StringBuilder();
		boolean inQuotes = false;
		boolean rowHasContent = false;

		while (index <= length) {
			if (index == length) {
				if (inQuotes) {
					throw new CsvFormatException(rowStartLine, "Unterminated quoted field");
				}
				if (rowHasContent || cell.length() > 0 || cells.size() > 1) {
					cells.add(cell.toString());
					rows.add(new CsvRow(rowStartLine, List.copyOf(cells)));
				}
				break;
			}

			char current = text.charAt(index);
			if (inQuotes) {
				if (current == '"') {
					if (index + 1 < length && text.charAt(index + 1) == '"') {
						cell.append('"');
						index += 2;
					} else {
						inQuotes = false;
						index++;
					}
				} else {
					if (current == '\n') {
						line++;
					}
					cell.append(current);
					index++;
				}
				continue;
			}

			if (current == '"' && cell.length() == 0) {
				inQuotes = true;
				rowHasContent = true;
				index++;
			} else if (current == ',') {
				cells.add(cell.toString());
				cell.setLength(0);
				rowHasContent = true;
				index++;
			} else if (current == '\r' || current == '\n') {
				if (current == '\r' && index + 1 < length && text.charAt(index + 1) == '\n') {
					index += 2;
				} else {
					index++;
				}
				line++;
				if (rowHasContent || cell.length() > 0 || cells.size() > 1) {
					cells.add(cell.toString());
					rows.add(new CsvRow(rowStartLine, List.copyOf(cells)));
				}
				cells = new ArrayList<>();
				cell.setLength(0);
				rowHasContent = false;
				rowStartLine = line;
			} else {
				cell.append(current);
				rowHasContent = true;
				index++;
			}
		}

		return rows;
	}
}
