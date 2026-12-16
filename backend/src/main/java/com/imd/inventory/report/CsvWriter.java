package com.imd.inventory.report;

import java.util.regex.Pattern;

/**
 * Minimal RFC 4180 CSV writer. Rows end with CRLF. Cells that begin with a
 * spreadsheet formula trigger ({@code =}, {@code +}, {@code -}, {@code @}, tab
 * or CR) are prefixed with an apostrophe so exported user text (product names,
 * notes) cannot execute formulas in Excel or LibreOffice. Plain signed numbers
 * such as {@code -3} stay numeric.
 */
public final class CsvWriter {

	private static final Pattern PLAIN_NUMBER = Pattern.compile("-?\\d+(\\.\\d+)?");

	private final StringBuilder content = new StringBuilder();

	private int columnCount = -1;

	private int rowCount;

	public CsvWriter header(String... columns) {
		if (columnCount >= 0) {
			throw new IllegalStateException("CSV header was already written");
		}
		if (columns.length == 0) {
			throw new IllegalArgumentException("CSV header needs at least one column");
		}
		columnCount = columns.length;
		appendRow(columns, false);
		return this;
	}

	/** Appends one data row. The number of cells must match the header. */
	public CsvWriter row(String... cells) {
		if (columnCount < 0) {
			throw new IllegalStateException("Write the CSV header before data rows");
		}
		if (cells.length != columnCount) {
			throw new IllegalArgumentException(
					"Expected " + columnCount + " cells but got " + cells.length);
		}
		appendRow(cells, true);
		rowCount++;
		return this;
	}

	public String content() {
		return content.toString();
	}

	/** Number of data rows written; the header is not counted. */
	public int rowCount() {
		return rowCount;
	}

	private void appendRow(String[] cells, boolean guardFormulas) {
		for (int i = 0; i < cells.length; i++) {
			if (i > 0) {
				content.append(',');
			}
			String value = cells[i] == null ? "" : cells[i];
			if (guardFormulas) {
				value = guardFormula(value);
			}
			content.append(escape(value));
		}
		content.append("\r\n");
	}

	private static String guardFormula(String value) {
		if (value.isEmpty()) {
			return value;
		}
		char first = value.charAt(0);
		boolean trigger = first == '=' || first == '+' || first == '-' || first == '@' || first == '\t'
				|| first == '\r';
		if (trigger && !PLAIN_NUMBER.matcher(value).matches()) {
			return "'" + value;
		}
		return value;
	}

	private static String escape(String value) {
		boolean needsQuotes = value.indexOf(',') >= 0 || value.indexOf('"') >= 0 || value.indexOf('\r') >= 0
				|| value.indexOf('\n') >= 0;
		if (!needsQuotes) {
			return value;
		}
		return '"' + value.replace("\"", "\"\"") + '"';
	}
}
