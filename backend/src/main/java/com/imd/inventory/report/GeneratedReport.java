package com.imd.inventory.report;

/** The generated CSV file and the number of data rows it contains (header excluded). */
public record GeneratedReport(String fileName, String content, int rowCount) {
}
