package com.dhara.common.exception;

import com.dhara.common.dto.ApiError;
import com.dhara.document.storage.UploadTooLargeException;
import com.dhara.common.dto.ApiError.FieldViolation;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(UploadTooLargeException.class)
    public ResponseEntity<ApiError> uploadTooLarge(UploadTooLargeException exception, HttpServletRequest request) {
        return error(HttpStatus.PAYLOAD_TOO_LARGE, exception.getMessage(), request);
    }

    @ExceptionHandler(InvalidRequestException.class)
    public ResponseEntity<ApiError> invalidRequest(InvalidRequestException exception, HttpServletRequest request) {
        return error(HttpStatus.BAD_REQUEST, exception.getMessage(), request);
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiError> notFound(ResourceNotFoundException exception, HttpServletRequest request) {
        return error(HttpStatus.NOT_FOUND, exception.getMessage(), request);
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<ApiError> optimisticConflict(HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, "This record has changed. Reload it and retry.", request);
    }

    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<ApiError> conflict(BusinessRuleException exception, HttpServletRequest request) {
        return error(HttpStatus.CONFLICT, exception.getMessage(), request);
    }

    @ExceptionHandler(DependencyUnavailableException.class)
    public ResponseEntity<ApiError> unavailable(DependencyUnavailableException exception, HttpServletRequest request) {
        log.warn("Dependency health check failed at {}", request.getRequestURI(), exception);
        return error(HttpStatus.SERVICE_UNAVAILABLE, exception.getMessage(), request);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> unexpected(Exception exception, HttpServletRequest request) {
        log.error("Unhandled request failure at {}", request.getRequestURI(), exception);
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred.", request);
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception exception, Object body,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        String message = "Request could not be processed.";
        List<FieldViolation> violations = List.of();

        if (status.is5xxServerError()) {
            log.error("Unhandled MVC failure", exception);
            message = "An unexpected error occurred.";
        } else if (exception instanceof MethodArgumentNotValidException validation) {
            message = "Request validation failed.";
            violations = validation.getBindingResult().getFieldErrors().stream()
                    .map(field -> new FieldViolation(field.getField(), field.getDefaultMessage()))
                    .toList();
        } else if (exception instanceof HandlerMethodValidationException validation) {
            message = "Request validation failed.";
            violations = validation.getParameterValidationResults().stream()
                    .flatMap(result -> result.getResolvableErrors().stream()
                            .map(error -> new FieldViolation(
                                    Objects.toString(result.getMethodParameter().getParameterName(), "parameter"),
                                    error.getDefaultMessage())))
                    .toList();
        } else if (exception instanceof HttpMessageNotReadableException) {
            message = "The request body is missing or malformed.";
        } else if (status.value() == 413) {
            message = "The upload exceeds the configured file size limit.";
        } else if (status.value() == 400) {
            message = "A required request parameter is missing or invalid.";
        }

        HttpServletRequest servletRequest = ((ServletWebRequest) request).getRequest();
        return super.handleExceptionInternal(exception, body(status, message, servletRequest, violations),
                headers, status, request);
    }

    private ResponseEntity<ApiError> error(HttpStatus status, String message, HttpServletRequest request) {
        return ResponseEntity.status(status).body(body(status, message, request, List.of()));
    }

    private ApiError body(HttpStatusCode status, String message, HttpServletRequest request,
            List<FieldViolation> violations) {
        HttpStatus knownStatus = HttpStatus.resolve(status.value());
        String reason = knownStatus == null ? "HTTP error" : knownStatus.getReasonPhrase();
        return new ApiError(status.value(), reason, message, request.getRequestURI(), Instant.now(), violations);
    }
}
