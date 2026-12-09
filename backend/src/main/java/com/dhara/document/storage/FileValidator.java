package com.dhara.document.storage;

import com.dhara.common.exception.InvalidRequestException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Locale;
import java.util.Set;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.*;

final class FileValidator {
    private static final Set<String> UNSUPPORTED_PDF_KEYS = Set.of("OpenAction", "AA", "JavaScript",
            "EmbeddedFiles", "AcroForm", "RichMedia", "AF", "XFA", "Annots");
    private static final Set<String> ACTIVE_PDF_ACTIONS = Set.of("JavaScript", "Launch", "URI", "GoToR",
            "GoToE", "SubmitForm", "ImportData", "Rendition");
    private static final long MAX_PIXELS = 20_000_000;

    enum Format {
        PDF("application/pdf", "pdf"), PNG("image/png", "png"), JPEG("image/jpeg", "jpg");

        final String contentType;
        final String extension;

        Format(String contentType, String extension) {
            this.contentType = contentType;
            this.extension = extension;
        }
    }

    private FileValidator() {
    }

    static Format validate(String filename, byte[] bytes) {
        String name = filename.toLowerCase(Locale.ROOT);
        try {
            if (name.endsWith(".pdf")) {
                verifyPdf(bytes);
                return Format.PDF;
            }
            if (name.endsWith(".png")) {
                verifyImage(bytes, Format.PNG);
                return Format.PNG;
            }
            if (name.endsWith(".jpg") || name.endsWith(".jpeg")) {
                verifyImage(bytes, Format.JPEG);
                return Format.JPEG;
            }
        } catch (IOException | IllegalArgumentException exception) {
            throw new InvalidRequestException("The file is invalid or its content does not match its extension.");
        }
        throw new InvalidRequestException("Supported document formats are PDF, PNG and JPEG.");
    }

    private static void verifyPdf(byte[] bytes) throws IOException {
        String start = new String(bytes, 0, Math.min(bytes.length, 8), StandardCharsets.US_ASCII);
        String end = new String(bytes, Math.max(0, bytes.length - 128), Math.min(bytes.length, 128), StandardCharsets.US_ASCII);
        if (!start.startsWith("%PDF-") || !end.stripTrailing().endsWith("%%EOF")) {
            throw new IOException("Invalid PDF signature.");
        }
        try (var document = Loader.loadPDF(bytes)) {
            if (document.isEncrypted() || document.getNumberOfPages() < 1 || document.getNumberOfPages() > 500) {
                throw new IOException("Unsupported PDF structure.");
            }
            var pending = new ArrayDeque<COSBase>();
            var visited = Collections.newSetFromMap(new IdentityHashMap<COSBase, Boolean>());
            pending.add(document.getDocumentCatalog().getCOSObject());
            while (!pending.isEmpty()) {
                var item = pending.removeLast();
                if (!visited.add(item)) continue;
                if (visited.size() > 100_000) throw new IOException("Excessive PDF structure.");
                if (item instanceof COSObject reference && reference.getObject() != null) {
                    pending.add(reference.getObject());
                } else if (item instanceof COSDictionary dictionary) {
                    if (dictionary.keySet().stream().map(COSName::getName).anyMatch(UNSUPPORTED_PDF_KEYS::contains)
                            || ACTIVE_PDF_ACTIONS.contains(dictionary.getNameAsString(COSName.S, ""))) {
                        throw new InvalidRequestException("Upload a static PDF without annotations, forms, actions or attachments.");
                    }
                    pending.addAll(dictionary.getValues());
                } else if (item instanceof COSArray array) {
                    for (COSBase entry : array) if (entry != null) pending.add(entry);
                }
            }
        }
    }

    private static void verifyImage(byte[] bytes, Format format) throws IOException {
        try (var image = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(image);
            if (!readers.hasNext()) throw new IOException("Missing image decoder.");
            var reader = readers.next();
            try {
                if (!reader.getFormatName().equalsIgnoreCase(format.name())) throw new IOException("Format mismatch.");
                reader.setInput(image, true, true);
                if ((long) reader.getWidth(0) * reader.getHeight(0) > MAX_PIXELS || reader.read(0) == null) {
                    throw new IOException("Image exceeds decoder limits.");
                }
            } finally {
                reader.dispose();
            }
        }
    }
}
