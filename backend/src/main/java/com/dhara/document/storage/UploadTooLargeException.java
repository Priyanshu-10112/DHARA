package com.dhara.document.storage;

public class UploadTooLargeException extends RuntimeException {
    public UploadTooLargeException() {
        super("The document exceeds the configured file size limit.");
    }
}
