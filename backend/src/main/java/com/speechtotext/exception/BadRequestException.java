package com.speechtotext.exception;

/**
 * Thrown for invalid client input that bean validation cannot express
 * (for example an unsupported sort field). Mapped to HTTP 400.
 */
public class BadRequestException extends RuntimeException {

    public BadRequestException(String message) {
        super(message);
    }
}
