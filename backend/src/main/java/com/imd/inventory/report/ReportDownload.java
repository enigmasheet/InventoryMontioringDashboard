package com.imd.inventory.report;

/** A completed report's file name and CSV content ready for download. */
public record ReportDownload(String fileName, String content) {
}
