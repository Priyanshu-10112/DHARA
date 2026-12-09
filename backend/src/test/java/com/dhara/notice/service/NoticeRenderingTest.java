package com.dhara.notice.service;

import com.dhara.common.exception.InvalidRequestException;
import java.time.*;
import java.util.Map;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class NoticeRenderingTest {
    @Test
    void templatesTreatReplacementsAsTextAndRejectUnresolvedTokens() {
        var renderer=new NoticeGenerationService();
        assertThat(renderer.render("Case {{reference}}",Map.of("reference","Demo $1 \\ corridor"))).isEqualTo("Case Demo $1 \\ corridor");
        assertThatThrownBy(() -> renderer.render("{{missing}}",Map.of())).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> renderer.render("{{unclosed",Map.of())).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void usesKolkataMidnightAndCategorySpecificDateValidation() {
        var dates=new NoticeDeadlineService(Clock.fixed(Instant.parse("2026-12-09T20:30:00Z"),ZoneOffset.UTC));
        var tomorrow=LocalDate.of(2026,12,10);
        assertThat(dates.resolve(null,null,null,30,false).deadline()).isEqualTo(tomorrow.plusDays(30));
        assertThat(dates.resolve(null,null,null,null,false).deadline()).isNull();
        assertThatThrownBy(() -> dates.resolve(tomorrow.minusDays(1),null,null,30,false)).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> dates.resolve(null,null,tomorrow,30,true)).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void generatesExtractablePdfWithDisclaimerOnEveryPage() throws Exception {
        byte[] bytes=new NoticePdfService(null).generate("Notice title","Case DHARA-MP-2026-000001",
                "Paragraph for the fictional notice.\n".repeat(90),2,"Published simulation");
        try(var document=Loader.loadPDF(bytes)) {
            assertThat(document.getNumberOfPages()).isGreaterThan(1);
            String content=new PDFTextStripper().getText(document);
            assertThat(content).contains(NoticePdfService.DISCLAIMER,"Document version 2","DHARA-MP-2026-000001","Published simulation");
            assertThat(content.split("NOT AN OFFICIAL GOVERNMENT PUBLICATION",-1)).hasSize(document.getNumberOfPages()+1);
        }
    }
}
