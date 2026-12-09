package com.dhara.document.storage;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.common.exception.ResourceNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.PathResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.util.unit.DataSize;

@Service
public class LocalFileStorageService implements FileStorageService {
    private final Path root;
    private final int maxBytes;

    public LocalFileStorageService(@Value("${dhara.documents.storage-path}") String root,
                                   @Value("${dhara.documents.max-file-size}") DataSize limit) {
        this.root = Path.of(root).toAbsolutePath().normalize();
        this.maxBytes = Math.toIntExact(limit.toBytes());
        if (maxBytes < 1 || maxBytes == Integer.MAX_VALUE) throw new IllegalArgumentException("Invalid document size limit.");
    }

    @Override
    public ValidatedFile validate(String suppliedName, InputStream content) {
        String filename = suppliedName == null ? "" : suppliedName.replace('\\', '/');
        filename = filename.substring(filename.lastIndexOf('/') + 1);
        if (filename.isBlank() || filename.length() > 180 || filename.chars().anyMatch(Character::isISOControl)) {
            throw new InvalidRequestException("Provide a valid filename of at most 180 characters.");
        }
        try (content) {
            byte[] bytes = content.readNBytes(maxBytes + 1);
            if (bytes.length == 0) throw new InvalidRequestException("The document is empty.");
            if (bytes.length > maxBytes) throw new UploadTooLargeException();
            var format = FileValidator.validate(filename, bytes);
            String checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            return new ValidatedFile(filename, format.contentType, format.extension, bytes, checksum);
        } catch (NoSuchAlgorithmException | IOException exception) {
            throw new IllegalStateException("Document content could not be read.", exception);
        }
    }

    @Override
    public void store(String key, ValidatedFile file) {
        Path target = resolve(key);
        Path temp = null;
        try {
            Files.createDirectories(root);
            // The root and all relative directories must resolve within the configured storage directory.
            Path canonicalRoot = root.toRealPath();
            for (Path location = target.getParent(); !location.equals(root); location = location.getParent()) {
                if (Files.isSymbolicLink(location)) throw new InvalidRequestException("Invalid document storage path.");
            }
            Files.createDirectories(target.getParent());
            if (!target.getParent().toRealPath().startsWith(canonicalRoot)
                    || Files.exists(target, LinkOption.NOFOLLOW_LINKS)) {
                throw new InvalidRequestException("Invalid or occupied document storage path.");
            }
            temp = Files.createTempFile(target.getParent(), ".upload-", ".tmp");
            Files.write(temp, file.bytes());
            Files.move(temp, target, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException exception) {
            throw new IllegalStateException("Document storage write failed.", exception);
        } finally {
            if (temp != null) {
                try { Files.deleteIfExists(temp); } catch (IOException ignored) { /* rollback also preserves existing files */ }
            }
        }
    }

    @Override
    public Resource load(String key) {
        Path path = resolve(key);
        if (!exists(key)) throw new ResourceNotFoundException("The stored document file is missing.");
        return new PathResource(path);
    }

    @Override
    public boolean exists(String key) {
        Path path = resolve(key);
        if (!Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) return false;
        try {
            return path.toRealPath().startsWith(root.toRealPath());
        } catch (IOException exception) {
            return false;
        }
    }

    @Override
    public void remove(String key) {
        Path path = resolve(key);
        try {
            if (exists(key)) Files.delete(path);
        } catch (IOException exception) {
            throw new IllegalStateException("Document storage cleanup failed.", exception);
        }
    }

    private Path resolve(String key) {
        if (key == null || !key.matches("[1-9][0-9]*/[1-9][0-9]*/v[1-9][0-9]*-[0-9a-f-]{36}\\.(pdf|png|jpg)")) {
            throw new InvalidRequestException("Invalid document storage key.");
        }
        Path path = root.resolve(key).normalize();
        if (!path.startsWith(root)) throw new InvalidRequestException("Invalid document storage path.");
        return path;
    }
}
