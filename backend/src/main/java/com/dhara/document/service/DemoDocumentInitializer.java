package com.dhara.document.service;

import com.dhara.document.service.DocumentService.Sample;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

@Component
@org.springframework.core.annotation.Order(90)
@Profile("dev")
@ConditionalOnProperty(name = "dhara.documents.provision-demo", havingValue = "true", matchIfMissing = true)
public class DemoDocumentInitializer implements ApplicationRunner {
    private final DocumentService documents;

    public DemoDocumentInitializer(DocumentService documents) {
        this.documents = documents;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        var catalog = new ClassPathResource("demo-documents/catalog.tsv");
        try (var reader = new BufferedReader(new InputStreamReader(catalog.getInputStream(), StandardCharsets.UTF_8))) {
            var samples = reader.lines().filter(line -> !line.isBlank()).map(line -> {
                String[] fields = line.split("\\t", 3);
                String filename = fields[1].toLowerCase(Locale.ROOT) + ".pdf";
                return new Sample(fields[0], fields[1], fields[2], new ClassPathResource("demo-documents/" + filename));
            }).toList();
            documents.provision("DHARA-MP-2026-000001", samples);
        }
    }
}
