package com.dhara.gis.dto;

import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;

public final class GisDto {
    private GisDto() {
    }

    public enum Status { PENDING_VERIFICATION, VERIFIED, REJECTED }
    public enum LandUse { AGRICULTURAL, RESIDENTIAL, GOVERNMENT, OTHER }
    public enum OwnerType { INDIVIDUAL, GOVERNMENT }

    public record Area(BigDecimal squareMetres, BigDecimal hectares, BigDecimal acres) {
        public static Area of(BigDecimal squareMetres) {
            return new Area(squareMetres.setScale(4, RoundingMode.HALF_UP),
                    squareMetres.divide(BigDecimal.valueOf(10000), 6, RoundingMode.HALF_UP),
                    squareMetres.divide(new BigDecimal("4046.8564224"), 6, RoundingMode.HALF_UP));
        }
    }

    public record Parcel(long id, long jurisdictionId, String khasraNumber, String ulpin, String village, String tehsil,
                         String district, String state, LandUse landUseType, BigDecimal recordedAreaHectares,
                         Area calculatedArea, String sourceType, Status verificationStatus,
                         Area affectedArea, BigDecimal affectedPercentage, String acquisitionType) {
    }

    public record Owner(long id, String name, String village, OwnerType ownerType, BigDecimal ownershipShare,
                        String ownershipType) {
    }

    public record Boundary(long id, long applicationId, String name, int version, Area calculatedArea,
                           String sourceType, String sourceFileReference, String sourceSha256, Status status,
                           long createdBy, Instant createdAt) {
    }

    public record Summary(BigDecimal proposedArea, String proposedUnit, Boundary boundary, int affectedParcelCount,
                          int fullParcelCount, int partialParcelCount, Area summedAffectedArea,
                          Area uniqueAffectedArea, int parcelOverlapCount, int applicationOverlapCount) {
    }

    public record Overlap(String type, long firstId, long secondId, Area area, JsonNode geometry) {
    }

    public record Verification(long id, long boundaryId, int version, long actorId, String actorName, Status status,
                               String remarks, Instant verifiedAt) {
    }

    public record BoundaryRequest(@NotBlank @Size(max = 150) String name, @Positive Integer expectedVersion,
            @NotNull @Schema(description = "WGS84 GeoJSON Polygon, MultiPolygon, Feature or FeatureCollection. Longitude first.",
                    example = """
                        {"type":"Polygon","coordinates":[[[75.56,22.85],[75.57,22.85],[75.57,22.86],[75.56,22.86],[75.56,22.85]]]}
                        """) JsonNode geometry) {
    }

    public record Review(@NotNull @Positive Integer expectedVersion, @Size(max = 1000) String remarks) {
    }

    public record ImportPreview(String sourceType, String filename, String sha256, Area calculatedArea,
                                FeatureCollection preview) {
    }

    public record CreateParcel(@Positive long jurisdictionId, @NotBlank @Pattern(regexp = "[0-9A-Za-z/.-]{1,64}") String khasraNumber,
                               @NotBlank @Pattern(regexp = "DEMO-[A-Z0-9-]{3,59}") String ulpin,
                               @NotNull LandUse landUseType, @NotNull @Positive @Digits(integer = 10, fraction = 6) BigDecimal recordedAreaHectares,
                               @NotNull JsonNode geometry, @NotEmpty @Size(max = 20) List<@NotNull @Valid CreateOwner> owners) {
    }

    public record CreateOwner(@NotBlank @Size(max = 150) String fullName, @NotNull OwnerType ownerType,
                              @NotNull @Positive @DecimalMax("100") @Digits(integer = 3, fraction = 4) BigDecimal ownershipShare) {
    }

    public record Feature<T>(String type, JsonNode geometry, T properties) {
        public Feature(JsonNode geometry, T properties) {
            this("Feature", geometry, properties);
        }
    }

    public record FeatureCollection(String type, List<? extends Feature<?>> features) {
        public FeatureCollection(List<? extends Feature<?>> features) {
            this("FeatureCollection", features);
        }
    }
}
