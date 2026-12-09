package com.dhara.notice.service;

import com.dhara.common.exception.DependencyUnavailableException;
import com.dhara.document.storage.FileStorageService;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class NoticePdfService {
    static final String DISCLAIMER = "DHARA DEMONSTRATION NOTICE — NOT AN OFFICIAL GOVERNMENT PUBLICATION";
    private final FileStorageService storage;

    public NoticePdfService(FileStorageService storage) {
        this.storage = storage;
    }

    String save(long application, long notice, int version, String title, String snapshot, String content, String state) {
        return store(application,notice,version,"notice.pdf",generate(title,snapshot,content,version,state));
    }

    public String store(long application,long entity,int version,String filename,byte[] bytes) {
        String key = "%d/%d/v%d-%s.pdf".formatted(application,entity,version,UUID.randomUUID());
        var file=storage.validate(filename,new ByteArrayInputStream(bytes));
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int status) {
                if (status != STATUS_ROLLED_BACK) return;
                try {
                    storage.remove(key);
                } catch (RuntimeException exception) {
                    LoggerFactory.getLogger(NoticePdfService.class).error("Could not remove a rolled-back notice file.",exception);
                }
            }
        });
        storage.store(key,file);
        return key;
    }

    Resource load(String key) {
        return storage.load(key);
    }

    byte[] generate(String title, String snapshot, String content, int version, String state) {
        return render(title,snapshot,content,version,state,DISCLAIMER);
    }

    public byte[] render(String title,String snapshot,String content,int version,String state,String disclaimer) {
        try (var document = new PDDocument(); var output = new ByteArrayOutputStream()) {
            var bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            var font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            document.getDocumentInformation().setTitle(title);
            String text = title + "\n\nDocument version " + version + " | " + state + "\n\n" + snapshot + "\n\n" + content;
            var lines = new java.util.ArrayList<String>();
            for (String paragraph : text.split("\\R",-1)) {
                String safe = printable(paragraph,font);
                StringBuilder line = new StringBuilder();
                for (String word : safe.split(" +")) {
                    for (String chunk : word.split("(?<=\\G.{48})")) {
                        String candidate = line.isEmpty() ? chunk : line + " " + chunk;
                        if (font.getStringWidth(candidate) > 49_000 && !line.isEmpty()) {
                            lines.add(line.toString());
                            line.setLength(0);
                        }
                        if (!line.isEmpty()) line.append(' ');
                        line.append(chunk);
                    }
                }
                lines.add(line.toString());
            }
            for (int offset=0; offset<lines.size(); offset+=43) {
                var page = new PDPage(PDRectangle.A4);
                document.addPage(page);
                try (var stream = new PDPageContentStream(document,page)) {
                    stream.beginText();
                    stream.newLineAtOffset(42,795);
                    stream.setFont(bold,15);
                    stream.showText("DHARA • Digital Hub for Acquisition, Rehabilitation & Administration");
                    stream.newLineAtOffset(0,-24);
                    stream.setFont(bold,9);
                    stream.showText(disclaimer);
                    stream.newLineAtOffset(0,-25);
                    stream.setFont(font,10);
                    for (String line : lines.subList(offset,Math.min(offset+43,lines.size()))) {
                        stream.showText(line);
                        stream.newLineAtOffset(0,-16);
                    }
                    stream.endText();
                }
            }
            document.save(output);
            return output.toByteArray();
        } catch (IOException | IllegalArgumentException exception) {
            throw new DependencyUnavailableException("The demonstration PDF could not be generated.",exception);
        }
    }

    private String printable(String paragraph, PDType1Font font) {
        StringBuilder safe = new StringBuilder();
        paragraph.codePoints().forEach(code -> {
            String character = Character.isWhitespace(code) ? " " : Character.toString(code);
            try {
                font.encode(character);
                safe.append(character);
            } catch (IOException | IllegalArgumentException exception) {
                safe.append('?');
            }
        });
        return safe.toString();
    }
}
