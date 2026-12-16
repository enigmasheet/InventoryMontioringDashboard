package com.imd.inventory.report;

import java.nio.charset.StandardCharsets;

import com.imd.inventory.common.web.PageResponse;

import jakarta.validation.Valid;

import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

	private static final MediaType CSV_UTF8 = new MediaType("text", "csv", StandardCharsets.UTF_8);

	private final ReportService reportService;

	public ReportController(ReportService reportService) {
		this.reportService = reportService;
	}

	/** Persists the job and returns 202 immediately; generation happens on a worker thread. */
	@PostMapping
	@ResponseStatus(HttpStatus.ACCEPTED)
	public ReportJobResponse request(@Valid @RequestBody ReportRequest request, Authentication authentication) {
		return reportService.request(request.type(), authentication.getName());
	}

	@GetMapping
	public PageResponse<ReportJobResponse> list(@PageableDefault(size = 10) Pageable pageable) {
		return reportService.list(pageable);
	}

	@GetMapping("/{id}")
	public ReportJobResponse get(@PathVariable Long id) {
		return reportService.get(id);
	}

	@GetMapping("/{id}/download")
	public ResponseEntity<byte[]> download(@PathVariable Long id) {
		ReportDownload download = reportService.download(id);
		byte[] body = download.content().getBytes(StandardCharsets.UTF_8);
		ContentDisposition disposition = ContentDisposition.attachment()
				.filename(download.fileName(), StandardCharsets.UTF_8)
				.build();
		return ResponseEntity.ok()
				.contentType(CSV_UTF8)
				.contentLength(body.length)
				.header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
				.cacheControl(CacheControl.noStore())
				.header("X-Content-Type-Options", "nosniff")
				.body(body);
	}
}
