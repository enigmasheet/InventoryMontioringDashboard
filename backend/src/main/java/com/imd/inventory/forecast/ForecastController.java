package com.imd.inventory.forecast;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/forecast")
public class ForecastController {

	private final ForecastService forecastService;

	public ForecastController(ForecastService forecastService) {
		this.forecastService = forecastService;
	}

	/** Imports or replaces the monthly demand history for every SKU in the CSV. */
	@PostMapping(path = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public ImportSummaryResponse importCsv(@RequestPart("file") MultipartFile file) {
		return forecastService.importCsv(file);
	}

	/**
	 * Computes the next {months} monthly demand forecasts for each SKU with history
	 * and aggregates them into the requested granularity.
	 */
	@GetMapping
	public ForecastResponse forecast(
			@RequestParam(defaultValue = "" + ForecastService.DEFAULT_FORECAST_MONTHS) int months,
			@RequestParam(defaultValue = "MONTHLY") String granularity) {
		return forecastService.forecast(months, granularity);
	}
}
