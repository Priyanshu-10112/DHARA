package com.dhara.gis.repository;

import com.dhara.gis.dto.GisDto.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.sql.*;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class GisRepository {
    private static final String PARCEL_COLUMNS = """
            p.*, a.affected_area_m2, a.affected_percentage, a.acquisition_type,
            CASE WHEN a.id IS NULL THEN p.verification_status ELSE b.status END AS survey_status,
            ST_AsGeoJSON(p.geometry, 9) AS geojson
            """;
    private static final String PUBLIC_PARCELS = """
            WITH RECURSIVE scope AS (
                SELECT id FROM dhara.jurisdictions WHERE id=:jurisdiction
                UNION ALL
                SELECT child.id FROM dhara.jurisdictions child JOIN scope parent ON parent.id=child.parent_id
            )
            SELECT
            """ + PARCEL_COLUMNS + """
            FROM dhara.land_parcels p
            LEFT JOIN dhara.application_land_parcels a ON false
            LEFT JOIN dhara.acquisition_boundaries b ON false
            WHERE (:jurisdiction::bigint IS NULL OR p.jurisdiction_id IN (SELECT id FROM scope))
              AND p.geometry && ST_MakeEnvelope(:west,:south,:east,:north,4326)
              AND ST_Intersects(p.geometry, ST_MakeEnvelope(:west,:south,:east,:north,4326))
              AND (:khasra::text IS NULL OR p.khasra_number=:khasra)
              AND (:ulpin::text IS NULL OR p.ulpin=:ulpin)
              AND p.id>:after
            ORDER BY p.id LIMIT :limit
            """;
    private static final String CASE_PARCELS = """
            SELECT
            """ + PARCEL_COLUMNS + """
            FROM dhara.acquisition_boundaries b
            JOIN dhara.land_parcels p ON p.geometry && CASE WHEN :nearby
                THEN ST_Expand(b.geometry,0.006) ELSE b.geometry END
            LEFT JOIN dhara.application_land_parcels a ON a.acquisition_boundary_id=b.id AND a.parcel_id=p.id
            WHERE b.id=:boundary AND (:nearby OR a.id IS NOT NULL)
            ORDER BY a.id IS NULL, p.id LIMIT 1000
            """;
    private static final String OVERLAPS = """
            WITH target AS (SELECT id, application_id, geometry FROM dhara.acquisition_boundaries WHERE id=:boundary),
            shapes AS (
                SELECT 'PARCEL' AS type, a.parcel_id AS first_id, b.parcel_id AS second_id,
                       ST_Multi(ST_CollectionExtract(ST_Intersection(a.intersection_geometry,b.intersection_geometry),3)) AS shape
                FROM target t JOIN dhara.application_land_parcels a ON a.acquisition_boundary_id=t.id
                JOIN dhara.application_land_parcels b ON b.acquisition_boundary_id=t.id AND b.parcel_id>a.parcel_id
                     AND a.intersection_geometry && b.intersection_geometry
                     AND ST_Intersects(a.intersection_geometry,b.intersection_geometry)
                UNION ALL
                SELECT 'APPLICATION', t.application_id, b.application_id,
                       ST_Multi(ST_CollectionExtract(ST_Intersection(t.geometry,b.geometry),3))
                FROM target t JOIN dhara.acquisition_boundaries b ON b.active AND b.application_id<>t.application_id
                     AND b.geometry && t.geometry AND ST_Intersects(t.geometry,b.geometry)
            )
            SELECT type, first_id, second_id, ST_Area(shape::geography) AS area, ST_AsGeoJSON(shape,9) AS geojson
            FROM shapes WHERE ST_Area(shape::geography)>0.01
            ORDER BY type,first_id,second_id LIMIT 500
            """;
    private final JdbcClient jdbc;
    private final ObjectMapper json;

    public GisRepository(JdbcClient jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public Optional<Feature<Parcel>> parcel(long id) {
        return jdbc.sql("SELECT " + PARCEL_COLUMNS + """
                FROM dhara.land_parcels p
                LEFT JOIN dhara.application_land_parcels a ON false
                LEFT JOIN dhara.acquisition_boundaries b ON false WHERE p.id=:id
                """).param("id", id).query(this::mapParcel).optional();
    }

    public List<Feature<Parcel>> parcels(Long jurisdiction, double[] bbox, String khasra, String ulpin, long after, int limit) {
        return jdbc.sql(PUBLIC_PARCELS).param("jurisdiction", jurisdiction, Types.BIGINT)
                .param("west", bbox[0]).param("south", bbox[1]).param("east", bbox[2]).param("north", bbox[3])
                .param("khasra", khasra, Types.VARCHAR).param("ulpin", ulpin, Types.VARCHAR)
                .param("after", after).param("limit", limit).query(this::mapParcel).list();
    }

    public List<Feature<Parcel>> affected(long boundaryId, boolean nearby) {
        return jdbc.sql(CASE_PARCELS).param("boundary", boundaryId).param("nearby", nearby).query(this::mapParcel).list();
    }

    public List<Owner> owners(long id) {
        return jdbc.sql("""
                SELECT o.id,o.full_name,o.village_name,o.owner_type,x.ownership_share,x.ownership_type
                FROM dhara.parcel_ownerships x JOIN dhara.land_owners o ON o.id=x.land_owner_id
                WHERE x.parcel_id=:id ORDER BY x.id
                """).param("id", id).query((r,n) -> new Owner(r.getLong("id"), r.getString("full_name"),
                r.getString("village_name"), OwnerType.valueOf(r.getString("owner_type")),
                r.getBigDecimal("ownership_share"), r.getString("ownership_type"))).list();
    }

    public long insertParcel(CreateParcel request, Map<String,String> location, String wkt) {
        return jdbc.sql("""
                WITH shape AS (SELECT ST_GeomFromText(:wkt,4326) AS geom)
                INSERT INTO dhara.land_parcels(jurisdiction_id,khasra_number,ulpin,village_name,tehsil_name,
                    district_name,state_name,land_use_type,recorded_area_hectares,calculated_area_m2,geometry,source_type)
                SELECT :jurisdiction,:khasra,:ulpin,:village,:tehsil,:district,:state,:use,:recorded,
                    ST_Area(geom::geography),geom,'DEMO_ENTRY' FROM shape RETURNING id
                """).param("wkt", wkt).param("jurisdiction", request.jurisdictionId()).param("khasra", request.khasraNumber())
                .param("ulpin", request.ulpin()).param("village", location.get("VILLAGE")).param("tehsil", location.get("TEHSIL"))
                .param("district", location.get("DISTRICT")).param("state", location.get("STATE"))
                .param("use", request.landUseType().name()).param("recorded", request.recordedAreaHectares())
                .query(Long.class).single();
    }

    public void insertOwnership(long parcelId, String village, CreateOwner owner, String ownershipType) {
        jdbc.sql("""
                WITH person AS (
                    INSERT INTO dhara.land_owners(full_name,village_name,owner_type)
                    VALUES (:name,:village,:type) RETURNING id
                )
                INSERT INTO dhara.parcel_ownerships(parcel_id,land_owner_id,ownership_share,ownership_type)
                SELECT :parcel,id,:share,:ownership FROM person
                """).param("name", owner.fullName()).param("village", village).param("type", owner.ownerType().name())
                .param("parcel", parcelId).param("share", owner.ownershipShare()).param("ownership", ownershipType).update();
    }

    public Optional<Feature<Boundary>> activeBoundary(long applicationId) {
        return jdbc.sql("""
                SELECT b.*, ST_AsGeoJSON(geometry,9) AS geojson FROM dhara.acquisition_boundaries b
                WHERE application_id=:id AND active
                """).param("id", applicationId).query(this::boundary).optional();
    }

    public long insertBoundary(long applicationId, String name, int version, long actor, String wkt,
                               String source, String filename, String checksum) {
        return jdbc.sql("""
                WITH shape AS (SELECT ST_GeomFromText(:wkt,4326) AS geom)
                INSERT INTO dhara.acquisition_boundaries(application_id,name,geometry,calculated_area_m2,
                    source_type,source_file_reference,source_sha256,created_by,version)
                SELECT :app,:name,geom,ST_Area(geom::geography),:source,:filename,:checksum,:actor,:version
                FROM shape RETURNING id
                """).param("wkt", wkt).param("app", applicationId).param("name", name).param("source", source)
                .param("filename", filename, Types.VARCHAR).param("checksum", checksum, Types.VARCHAR)
                .param("actor", actor).param("version", version).query(Long.class).single();
    }

    public void deactivateBoundary(long id) {
        jdbc.sql("UPDATE dhara.acquisition_boundaries SET active=false,updated_at=now() WHERE id=:id").param("id", id).update();
    }

    public FetchArea preview(String wkt) {
        return jdbc.sql("""
                SELECT ST_AsGeoJSON(geom,9) AS geojson, ST_Area(geom::geography) AS area
                FROM (SELECT ST_GeomFromText(:wkt,4326) AS geom) shape
                """).param("wkt", wkt).query((row,index) -> new FetchArea(json(row.getString("geojson")),
                Area.of(row.getBigDecimal("area")))).single();
    }

    public int candidateCount(long id) {
        return jdbc.sql("""
                SELECT count(*) FROM (
                    SELECT 1 FROM dhara.acquisition_boundaries b JOIN dhara.land_parcels p ON p.geometry && b.geometry
                    WHERE b.id=:id LIMIT 501
                ) AS candidates
                """).param("id", id).query(Integer.class).single();
    }

    public int recalculate(long id) {
        jdbc.sql("DELETE FROM dhara.application_land_parcels WHERE acquisition_boundary_id=:id").param("id", id).update();
        return jdbc.sql("SELECT dhara.calculate_affected_parcels(:id)").param("id", id).query(Integer.class).single();
    }

    public SpatialTotals totals(long boundaryId) {
        return jdbc.sql("""
                SELECT count(*) AS affected, count(*) FILTER (WHERE acquisition_type='FULL') AS full_parcels,
                       COALESCE(sum(affected_area_m2),0) AS summed,
                       COALESCE(ST_Area(ST_UnaryUnion(ST_Collect(intersection_geometry))::geography),0) AS unique_area
                FROM dhara.application_land_parcels WHERE acquisition_boundary_id=:id
                """).param("id", boundaryId).query((r,n) -> new SpatialTotals(r.getInt("affected"),r.getInt("full_parcels"),
                Area.of(r.getBigDecimal("summed")),Area.of(r.getBigDecimal("unique_area")))).single();
    }

    public List<Overlap> overlaps(long boundaryId) {
        return jdbc.sql(OVERLAPS).param("boundary", boundaryId).query((r,n) -> new Overlap(r.getString("type"),
                r.getLong("first_id"),r.getLong("second_id"),Area.of(r.getBigDecimal("area")),
                json(r.getString("geojson")))).list();
    }

    public boolean hasAffectedParcels(long boundaryId) {
        return jdbc.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.application_land_parcels WHERE acquisition_boundary_id=:id)
                """).param("id", boundaryId).query(Boolean.class).single();
    }

    public boolean missingOwnership(long boundaryId) {
        return jdbc.sql("""
                SELECT EXISTS(
                    SELECT 1 FROM dhara.application_land_parcels a
                    WHERE acquisition_boundary_id=:id AND NOT EXISTS (
                        SELECT 1 FROM dhara.parcel_ownerships o WHERE o.parcel_id=a.parcel_id
                        HAVING sum(o.ownership_share)=100
                    )
                )
                """).param("id", boundaryId).query(Boolean.class).single();
    }

    public void decide(Boundary boundary, Status status, long actor, String remarks) {
        jdbc.sql("UPDATE dhara.acquisition_boundaries SET status=:status,updated_at=now() WHERE id=:id")
                .param("status", status.name()).param("id", boundary.id()).update();
        jdbc.sql("""
                INSERT INTO dhara.gis_verifications(application_id,acquisition_boundary_id,verified_by,
                    previous_status,new_status,remarks,boundary_version)
                VALUES (:app,:id,:actor,'PENDING_VERIFICATION',:status,:remarks,:version)
                """).param("app", boundary.applicationId()).param("id", boundary.id()).param("actor", actor)
                .param("status", status.name()).param("remarks", remarks, Types.VARCHAR)
                .param("version", boundary.version()).update();
    }

    public List<Verification> history(long id) {
        return jdbc.sql("""
                SELECT h.*,u.full_name FROM dhara.gis_verifications h JOIN dhara.users u ON u.id=h.verified_by
                WHERE application_id=:id ORDER BY h.id DESC
                """).param("id", id).query((r,n) -> new Verification(r.getLong("id"),r.getLong("acquisition_boundary_id"),
                r.getInt("boundary_version"),r.getLong("verified_by"),r.getString("full_name"),Status.valueOf(r.getString("new_status")),
                r.getString("remarks"),r.getTimestamp("verified_at").toInstant())).list();
    }

    private Feature<Parcel> mapParcel(ResultSet r, int row) throws SQLException {
        BigDecimal affected = r.getBigDecimal("affected_area_m2");
        return new Feature<>(json(r.getString("geojson")), new Parcel(r.getLong("id"),r.getLong("jurisdiction_id"),
                r.getString("khasra_number"),r.getString("ulpin"),r.getString("village_name"),r.getString("tehsil_name"),
                r.getString("district_name"),r.getString("state_name"),LandUse.valueOf(r.getString("land_use_type")),
                r.getBigDecimal("recorded_area_hectares"),Area.of(r.getBigDecimal("calculated_area_m2")),r.getString("source_type"),
                Status.valueOf(r.getString("survey_status")),affected == null ? null : Area.of(affected),
                r.getBigDecimal("affected_percentage"),r.getString("acquisition_type")));
    }

    private Feature<Boundary> boundary(ResultSet r, int row) throws SQLException {
        return new Feature<>(json(r.getString("geojson")),new Boundary(r.getLong("id"),r.getLong("application_id"),
                r.getString("name"),r.getInt("version"),Area.of(r.getBigDecimal("calculated_area_m2")),r.getString("source_type"),
                r.getString("source_file_reference"),r.getString("source_sha256"),Status.valueOf(r.getString("status")),
                r.getLong("created_by"),r.getTimestamp("created_at").toInstant()));
    }

    private JsonNode json(String value) {
        try {
            return json.readTree(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Stored spatial data is invalid.", exception);
        }
    }

    public record SpatialTotals(int affected, int full, Area summed, Area unique) {
    }

    public record FetchArea(JsonNode geometry, Area area) {
    }
}
