package com.dhara.document.storage;

import java.io.InputStream;
import org.springframework.core.io.Resource;

public interface FileStorageService {
    record ValidatedFile(String filename, String contentType, String extension, byte[] bytes, String checksum) {
    }

    ValidatedFile validate(String filename, InputStream content);
    void store(String key, ValidatedFile file);
    Resource load(String key);
    boolean exists(String key);
    void remove(String key);
}
