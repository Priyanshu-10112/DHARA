package com.dhara.document;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.document.storage.LocalFileStorageService;
import com.dhara.document.storage.UploadTooLargeException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.ClassPathResource;
import org.springframework.util.unit.DataSize;
import static org.assertj.core.api.Assertions.*;

class FileStorageTest {
    @TempDir Path root;

    @Test
    void validatesActualPdfAndDetectsUnsupportedEmptyAndOversizedFiles() throws Exception {
        var storage = new LocalFileStorageService(root.toString(), DataSize.ofKilobytes(4));
        try (var pdf = new ClassPathResource("demo-documents/detailed_project_report.pdf").getInputStream()) {
            var file = storage.validate("report.pdf", pdf);
            assertThat(file.contentType()).isEqualTo("application/pdf");
            assertThat(file.checksum()).isEqualTo(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(file.bytes())));
        }
        assertThatThrownBy(() -> storage.validate("empty.pdf", new ByteArrayInputStream(new byte[0])))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("empty");
        assertThatThrownBy(() -> storage.validate("unsupported.svg", new ByteArrayInputStream("svg".getBytes())))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("formats");
        assertThatThrownBy(() -> storage.validate("invalid.pdf", new ByteArrayInputStream("%PDF-1.4 fake".getBytes())))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("invalid");
        assertThatThrownBy(() -> storage.validate("large.pdf", new ByteArrayInputStream(new byte[4097])))
                .isInstanceOf(UploadTooLargeException.class);
    }

    @Test
    void decodesActualPngAndJpegAndRejectsMismatchedContent() throws Exception {
        var storage = new LocalFileStorageService(root.toString(), DataSize.ofKilobytes(32));
        var image = new BufferedImage(5, 5, BufferedImage.TYPE_INT_RGB);
        for (String format : new String[]{"png", "jpeg"}) {
            var bytes = new ByteArrayOutputStream();
            assertThat(ImageIO.write(image, format, bytes)).isTrue();
            assertThat(storage.validate("evidence." + format, new ByteArrayInputStream(bytes.toByteArray())).contentType())
                    .isEqualTo("image/" + format);
            assertThatThrownBy(() -> storage.validate("spoof.pdf", new ByteArrayInputStream(bytes.toByteArray())))
                    .isInstanceOf(InvalidRequestException.class);
        }
    }

    @Test
    void preventsTraversalAndSymbolicLinksAndReportsMissingFiles() throws Exception {
        var storage = new LocalFileStorageService(root.toString(), DataSize.ofKilobytes(4));
        var file = storage.validate("report.pdf", new ClassPathResource("demo-documents/detailed_project_report.pdf").getInputStream());
        String key = "1/1/v1-00000000-0000-0000-0000-000000000001.pdf";
        assertThatThrownBy(() -> storage.load("../../outside.pdf")).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> storage.load(key)).isInstanceOf(ResourceNotFoundException.class);
        Files.createSymbolicLink(root.resolve("1"), root.getParent());
        assertThatThrownBy(() -> storage.store(key, file)).isInstanceOf(InvalidRequestException.class);
        Files.delete(root.resolve("1"));
        storage.store(key, file);
        assertThat(storage.load(key).getContentAsByteArray()).isEqualTo(file.bytes());
        storage.remove(key);
        assertThat(storage.exists(key)).isFalse();
    }
}
