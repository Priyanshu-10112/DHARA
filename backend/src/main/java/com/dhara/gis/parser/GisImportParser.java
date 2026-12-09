package com.dhara.gis.parser;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.document.storage.UploadTooLargeException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.zip.ZipInputStream;
import org.locationtech.jts.geom.MultiPolygon;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

@Component
public class GisImportParser {
    private static final int MAX_FILE = 4 * 1024 * 1024;
    private static final int MAX_EXPANDED = 12 * 1024 * 1024;
    private final ObjectMapper mapper;

    public GisImportParser(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public Parsed parse(MultipartFile file) {
        try (var stream = file.getInputStream()) {
            return parse(file.getOriginalFilename(), stream);
        } catch (IOException exception) {
            throw new InvalidRequestException("Could not read the geometry file.");
        }
    }

    public Parsed parse(String name, InputStream stream) {
        if (name == null || name.isBlank() || name.length() > 180 || name.contains("/") || name.contains("\\")
                || name.chars().anyMatch(Character::isISOControl)) throw new InvalidRequestException("Provide a valid geometry filename.");
        try (stream) {
            byte[] bytes = stream.readNBytes(MAX_FILE + 1);
            if (bytes.length > MAX_FILE) throw new UploadTooLargeException();
            if (bytes.length == 0) throw new InvalidRequestException("The geometry file is empty.");
            String lower = name.toLowerCase(Locale.ROOT);
            String type;
            MultiPolygon geometry;
            if (lower.endsWith(".kml")) {
                type = "KML";
                geometry = KmlParser.parse(bytes);
            } else if (lower.endsWith(".kmz")) {
                type = "KMZ";
                geometry = KmlParser.parse(unzip(bytes));
            } else if (lower.endsWith(".geojson") || lower.endsWith(".json")) {
                type = "GEOJSON";
                geometry = GeoJsonParser.parse(mapper.reader().with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS).readTree(bytes));
            } else {
                throw new InvalidRequestException("Supported geometry files are KML, KMZ and GeoJSON.");
            }
            String checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            return new Parsed(geometry, type, name, checksum);
        } catch (IOException exception) {
            throw new InvalidRequestException("The supplied geometry file or archive is invalid.");
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable.", exception);
        }
    }

    private byte[] unzip(byte[] bytes) throws IOException {
        int expectedEntries = centralDirectoryEntries(bytes);
        try (var zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            byte[] kml = null;
            int entries = 0;
            int expanded = 0;
            byte[] buffer = new byte[8192];
            for (var entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                if (++entries > 32) throw new InvalidRequestException("KMZ exceeds the archive entry limit.");
                String name = entry.getName();
                String stripped = name.endsWith("/") ? name.substring(0, name.length() - 1) : name;
                if (stripped.isBlank() || name.contains("\\") || name.contains(":")
                        || java.util.Arrays.stream(stripped.split("/", -1))
                                .anyMatch(part -> part.isBlank() || part.equals(".") || part.equals(".."))) {
                    throw new InvalidRequestException("KMZ contains an unsafe archive path.");
                }
                boolean kmlEntry = !entry.isDirectory() && name.toLowerCase(Locale.ROOT).endsWith(".kml");
                if (kmlEntry && kml != null) throw new InvalidRequestException("KMZ must contain exactly one KML file.");
                var out = kmlEntry ? new java.io.ByteArrayOutputStream() : null;
                for (int count = zip.read(buffer); count != -1; count = zip.read(buffer)) {
                    expanded += count;
                    if (expanded > MAX_EXPANDED || (out != null && out.size() + count > MAX_FILE)) {
                        throw new UploadTooLargeException();
                    }
                    if (out != null) out.write(buffer, 0, count);
                }
                if (out != null) kml = out.toByteArray();
            }
            if (kml == null || entries != expectedEntries) throw new InvalidRequestException("Malformed KMZ or missing KML file.");
            return kml;
        }
    }

    private int centralDirectoryEntries(byte[] bytes) {
        for (int i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
            if (bytes[i] == 0x50 && bytes[i+1] == 0x4b && bytes[i+2] == 0x05 && bytes[i+3] == 0x06
                    && i + 22 + little16(bytes, i + 20) == bytes.length
                    && little16(bytes, i + 4) == 0 && little16(bytes, i + 6) == 0
                    && little16(bytes, i + 8) == little16(bytes, i + 10)) {
                int entries = little16(bytes, i + 10);
                long size = little32(bytes, i + 12);
                long offset = little32(bytes, i + 16);
                if (entries >= 1 && entries <= 32 && size >= 46 && offset + size == i
                        && offset <= i - 46 && little32(bytes, (int) offset) == 0x02014b50L) return entries;
            }
        }
        throw new InvalidRequestException("Malformed or unsupported KMZ archive.");
    }

    private long little32(byte[] data, int index) {
        return little16(data, index) + ((long) little16(data, index + 2) << 16);
    }

    private int little16(byte[] data, int index) {
        return Byte.toUnsignedInt(data[index]) + 256 * Byte.toUnsignedInt(data[index + 1]);
    }

    public record Parsed(MultiPolygon geometry, String sourceType, String filename, String checksum) {
    }
}
