package com.imd.inventory.common.web;

import java.net.URI;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

import com.imd.inventory.admin.ResetInProgressException;
import com.imd.inventory.auth.InvalidCredentialsException;
import com.imd.inventory.forecast.CsvImportException;
import com.imd.inventory.report.ReportNotReadyException;
import com.imd.inventory.report.ReportQueueFullException;

import jakarta.servlet.http.HttpServletRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class ApiExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

	@ExceptionHandler(InvalidCredentialsException.class)
	public ResponseEntity<ProblemDetail> handleInvalidCredentials(InvalidCredentialsException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.UNAUTHORIZED, "Unauthorized", ex.getMessage(), request);
	}

	@ExceptionHandler(ResourceNotFoundException.class)
	public ResponseEntity<ProblemDetail> handleNotFound(ResourceNotFoundException ex, HttpServletRequest request) {
		return problem(HttpStatus.NOT_FOUND, "Not found", ex.getMessage(), request);
	}

	@ExceptionHandler(DuplicateResourceException.class)
	public ResponseEntity<ProblemDetail> handleDuplicate(DuplicateResourceException ex, HttpServletRequest request) {
		return problem(HttpStatus.CONFLICT, "Conflict", ex.getMessage(), request);
	}

	@ExceptionHandler(VersionConflictException.class)
	public ResponseEntity<ProblemDetail> handleVersionConflict(VersionConflictException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.CONFLICT, "Conflict", ex.getMessage(), request);
	}

	@ExceptionHandler(ReportNotReadyException.class)
	public ResponseEntity<ProblemDetail> handleReportNotReady(ReportNotReadyException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.CONFLICT, "Report not ready", ex.getMessage(), request);
	}

	@ExceptionHandler(ResetInProgressException.class)
	public ResponseEntity<ProblemDetail> handleResetInProgress(ResetInProgressException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.CONFLICT, "Reset unavailable", ex.getMessage(), request);
	}

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<ProblemDetail> handleAccessDenied(AccessDeniedException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.FORBIDDEN, "Forbidden",
				"You do not have permission to perform this action", request);
	}

	@ExceptionHandler(ReportQueueFullException.class)
	public ResponseEntity<ProblemDetail> handleReportQueueFull(ReportQueueFullException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.TOO_MANY_REQUESTS, "Too many reports queued", ex.getMessage(), request);
	}

	@ExceptionHandler(ObjectOptimisticLockingFailureException.class)
	public ResponseEntity<ProblemDetail> handleOptimisticLock(ObjectOptimisticLockingFailureException ex,
			HttpServletRequest request) {
		log.warn("Optimistic lock conflict on {} {}", request.getMethod(), request.getRequestURI());
		return problem(HttpStatus.CONFLICT, "Conflict",
				"This record was modified by another request. Refresh and try again.", request);
	}

	@ExceptionHandler(DataIntegrityViolationException.class)
	public ResponseEntity<ProblemDetail> handleDataIntegrity(DataIntegrityViolationException ex,
			HttpServletRequest request) {
		log.warn("Data integrity violation on {} {}", request.getMethod(), request.getRequestURI(), ex);
		return problem(HttpStatus.CONFLICT, "Conflict", "The request conflicts with existing data", request);
	}

	@ExceptionHandler(BusinessValidationException.class)
	public ResponseEntity<ProblemDetail> handleBusinessValidation(BusinessValidationException ex,
			HttpServletRequest request) {
		ProblemDetail problem = problemBody(HttpStatus.BAD_REQUEST, "Validation failed", ex.getMessage(),
				request);
		problem.setProperty("errors", ex.getErrors());
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(problem);
	}

	@ExceptionHandler(CsvImportException.class)
	public ResponseEntity<ProblemDetail> handleCsvImport(CsvImportException ex, HttpServletRequest request) {
		ProblemDetail problem = problemBody(HttpStatus.BAD_REQUEST, "Validation failed", ex.getMessage(),
				request);
		problem.setProperty("errors", ex.getErrors());
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(problem);
	}

	@ExceptionHandler(MaxUploadSizeExceededException.class)
	public ResponseEntity<ProblemDetail> handleMaxUploadSize(MaxUploadSizeExceededException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.valueOf(413), "File too large",
				"The uploaded CSV exceeds the maximum allowed size", request);
	}

	@ExceptionHandler(MissingServletRequestPartException.class)
	public ResponseEntity<ProblemDetail> handleMissingPart(MissingServletRequestPartException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.BAD_REQUEST, "Malformed request",
				"The request must be multipart/form-data with a 'file' part", request);
	}

	@ExceptionHandler(MultipartException.class)
	public ResponseEntity<ProblemDetail> handleMultipart(MultipartException ex, HttpServletRequest request) {
		return problem(HttpStatus.BAD_REQUEST, "Malformed request",
				"The multipart request could not be read", request);
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<ProblemDetail> handleValidation(MethodArgumentNotValidException ex,
			HttpServletRequest request) {
		ProblemDetail problem = problemBody(HttpStatus.BAD_REQUEST, "Validation failed",
				"One or more fields are invalid", request);
		Map<String, String> errors = new LinkedHashMap<>();
		for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {
			errors.putIfAbsent(fieldError.getField(), fieldError.getDefaultMessage());
		}
		problem.setProperty("errors", errors);
		return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(problem);
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	public ResponseEntity<ProblemDetail> handleUnreadableBody(HttpMessageNotReadableException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.BAD_REQUEST, "Malformed request", "The request body could not be parsed", request);
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	public ResponseEntity<ProblemDetail> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.BAD_REQUEST, "Malformed request",
				"Parameter '" + ex.getName() + "' has an invalid value", request);
	}

	@ExceptionHandler(NoResourceFoundException.class)
	public ResponseEntity<ProblemDetail> handleNoResource(NoResourceFoundException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.NOT_FOUND, "Not found", "The requested resource was not found", request);
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	public ResponseEntity<ProblemDetail> handleMethodNotAllowed(HttpRequestMethodNotSupportedException ex,
			HttpServletRequest request) {
		ProblemDetail problem = problemBody(HttpStatus.METHOD_NOT_ALLOWED, "Method not allowed",
				"HTTP " + request.getMethod() + " is not supported for this endpoint", request);
		HttpHeaders headers = new HttpHeaders();
		if (ex.getSupportedHttpMethods() != null) {
			headers.setAllow(ex.getSupportedHttpMethods());
		}
		return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).headers(headers).body(problem);
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	public ResponseEntity<ProblemDetail> handleUnsupportedMediaType(HttpMediaTypeNotSupportedException ex,
			HttpServletRequest request) {
		return problem(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported media type",
				"Content type is not supported for this endpoint", request);
	}

	private ResponseEntity<ProblemDetail> problem(HttpStatus status, String title, String detail,
			HttpServletRequest request) {
		return ResponseEntity.status(status).body(problemBody(status, title, detail, request));
	}

	private ProblemDetail problemBody(HttpStatus status, String title, String detail, HttpServletRequest request) {
		ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
		problem.setTitle(title);
		problem.setInstance(URI.create(request.getRequestURI()));
		problem.setProperty("timestamp", Instant.now());
		return problem;
	}
}
