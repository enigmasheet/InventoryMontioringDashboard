package com.imd.inventory.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.imd.inventory.report.ReportNotReadyException;
import com.imd.inventory.report.ReportQueueFullException;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

class ApiExceptionHandlerTest {

	private final ApiExceptionHandler handler = new ApiExceptionHandler();

	@Test
	void mapsReportNotReadyToConflictProblem() {
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/reports/7/download");

		ResponseEntity<ProblemDetail> response = handler.handleReportNotReady(
				new ReportNotReadyException("Report 7 is still queued. Try again shortly."), request);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().getTitle()).isEqualTo("Report not ready");
		assertThat(response.getBody().getDetail()).isEqualTo("Report 7 is still queued. Try again shortly.");
		assertThat(response.getBody().getInstance()).hasToString("/api/reports/7/download");
		assertThat(response.getBody().getProperties()).containsKey("timestamp");
	}

	@Test
	void mapsReportQueueFullToTooManyRequestsProblem() {
		MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/reports");

		ResponseEntity<ProblemDetail> response = handler.handleReportQueueFull(
				new ReportQueueFullException(), request);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().getTitle()).isEqualTo("Too many reports queued");
		assertThat(response.getBody().getDetail()).isEqualTo("The report queue is full. Try again shortly.");
		assertThat(response.getBody().getInstance()).hasToString("/api/reports");
	}

	@Test
	void mapsUnknownResourceToNotFoundProblem() {
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/does-not-exist");

		ResponseEntity<ProblemDetail> response = handler.handleNoResource(
				new NoResourceFoundException(HttpMethod.GET, "/api/does-not-exist", "No static resource"), request);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().getTitle()).isEqualTo("Not found");
		assertThat(response.getBody().getInstance()).hasToString("/api/does-not-exist");
	}

	@Test
	void mapsUnsupportedMethodToMethodNotAllowedWithAllowHeader() {
		MockHttpServletRequest request = new MockHttpServletRequest("DELETE", "/api/auth/login");

		ResponseEntity<ProblemDetail> response = handler.handleMethodNotAllowed(
				new HttpRequestMethodNotSupportedException("DELETE", java.util.List.of("POST")), request);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.METHOD_NOT_ALLOWED);
		assertThat(response.getHeaders().getAllow()).containsExactly(HttpMethod.POST);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().getTitle()).isEqualTo("Method not allowed");
		assertThat(response.getBody().getDetail()).isEqualTo("HTTP DELETE is not supported for this endpoint");
	}

	@Test
	void mapsUnsupportedMediaTypeToUnsupportedMediaTypeProblem() {
		MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/reports");

		ResponseEntity<ProblemDetail> response = handler.handleUnsupportedMediaType(
				new HttpMediaTypeNotSupportedException("text/plain"), request);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().getTitle()).isEqualTo("Unsupported media type");
		assertThat(response.getBody().getDetail()).isEqualTo("Content type is not supported for this endpoint");
	}
}
