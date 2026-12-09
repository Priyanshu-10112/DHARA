package com.dhara.gis;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.document.storage.UploadTooLargeException;
import com.dhara.gis.parser.GeoJsonParser;
import com.dhara.gis.parser.GisImportParser;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.zip.*;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.*;

class GisParserTest {
    private final ObjectMapper json = new ObjectMapper();
    private final GisImportParser importer = new GisImportParser(json);
    private static final String KML = """
            <kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><MultiGeometry>
            <Polygon><outerBoundaryIs><LinearRing><coordinates>
            75.7,22.8 75.71,22.8 75.71,22.81 75.7,22.81 75.7,22.8
            </coordinates></LinearRing></outerBoundaryIs></Polygon>
            <Polygon><outerBoundaryIs><LinearRing><coordinates>
            75.73,22.8 75.74,22.8 75.74,22.81 75.73,22.81 75.73,22.8
            </coordinates></LinearRing></outerBoundaryIs></Polygon>
            </MultiGeometry></Placemark></Document></kml>
            """;
    private static final String RECTANGLE = """
            {"type":"Polygon","coordinates":[[[75.7,22.8],[75.71,22.8],[75.71,22.81],[75.7,22.81],[75.7,22.8]]]}
            """;

    @Test
    void readsWgs84GeoJsonKmlAndKmz() throws Exception {
        assertThat(GeoJsonParser.parse(json.readTree(RECTANGLE)).getSRID()).isEqualTo(4326);
        assertThat(importer.parse("two.kml", input(KML)).geometry().getNumGeometries()).isEqualTo(2);
        var result = importer.parse("two.kmz", new ByteArrayInputStream(archive("folder/doc.kml", KML.getBytes(StandardCharsets.UTF_8), 0)));
        assertThat(result.sourceType()).isEqualTo("KMZ");
        assertThat(result.checksum()).matches("[0-9a-f]{64}");
        assertThat(result.geometry().getNumGeometries()).isEqualTo(2);
        assertThat(importer.parse("demo.geojson", input(RECTANGLE)).geometry().isValid()).isTrue();
    }

    @Test
    void rejectsInvalidGeometryCrsAndUnsafeXml() throws Exception {
        assertThatThrownBy(() -> GeoJsonParser.parse(json.readTree(RECTANGLE.replace("75.7,22.8", "181,22.8"))))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("longitude");
        assertThatThrownBy(() -> GeoJsonParser.parse(json.readTree(RECTANGLE.replace("[75.7,22.81],[75.7,22.8]", "[75.7,22.81],[75.701,22.8]"))))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("closed");
        assertThatThrownBy(() -> GeoJsonParser.parse(json.readTree(RECTANGLE.replace("\"type\"", "\"crs\":{},\"type\""))))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("CRS");
        assertThatThrownBy(() -> GeoJsonParser.parse(json.readTree("""
                {"type":"Polygon","coordinates":[[[75.7,22.8],[75.71,22.81],[75.71,22.8],[75.7,22.81],[75.7,22.8]]]}
                """))).isInstanceOf(InvalidRequestException.class).hasMessageContaining("invalid");
        assertThatThrownBy(() -> importer.parse("bad.kml", input("<!DOCTYPE kml><kml/>")))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("unsupported XML");
        assertThatThrownBy(() -> importer.parse("bad.kml", input("<kml><NetworkLink/></kml>")))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("network links");
    }

    @Test
    void archiveValidationRejectsTraversalAndExpansionLimits() throws Exception {
        assertThatThrownBy(() -> importer.parse("unsafe.kmz", new ByteArrayInputStream(archive("../doc.kml", KML.getBytes(),0))))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("unsafe archive path");
        assertThatThrownBy(() -> importer.parse("expanded.kmz", new ByteArrayInputStream(archive("doc.kml", KML.getBytes(), 12*1024*1024))))
                .isInstanceOf(UploadTooLargeException.class);
        byte[] valid = archive("doc.kml", KML.getBytes(),0);
        assertThatThrownBy(() -> importer.parse("truncated.kmz", new ByteArrayInputStream(java.util.Arrays.copyOf(valid, valid.length - 22))))
                .isInstanceOf(InvalidRequestException.class).hasMessageContaining("Malformed");
    }

    private ByteArrayInputStream input(String value) {
        return new ByteArrayInputStream(value.getBytes(StandardCharsets.UTF_8));
    }

    private byte[] archive(String name, byte[] contents, int padding) throws IOException {
        var bytes = new ByteArrayOutputStream();
        try (var zip = new ZipOutputStream(bytes)) {
            zip.putNextEntry(new ZipEntry(name));
            zip.write(contents);
            zip.closeEntry();
            if (padding > 0) {
                zip.putNextEntry(new ZipEntry("extra-content.bin"));
                for (int i = 0; i < padding / 1024; i++) zip.write(new byte[1024]);
                zip.closeEntry();
            }
        }
        return bytes.toByteArray();
    }
}
