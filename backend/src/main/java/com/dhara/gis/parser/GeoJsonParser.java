package com.dhara.gis.parser;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.gis.validator.GeometryValidator;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.List;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.LinearRing;
import org.locationtech.jts.geom.MultiPolygon;
import org.locationtech.jts.geom.Polygon;

import static com.dhara.gis.validator.GeometryValidator.WGS84;

public final class GeoJsonParser {
    private GeoJsonParser() {
    }

    public static MultiPolygon parse(JsonNode root) {
        if (root == null || !root.isObject()) throw new InvalidRequestException("Provide a GeoJSON polygon or feature collection.");
        var validator = new GeometryValidator();
        var polygons = new ArrayList<Polygon>();
        crs(root);
        if ("FeatureCollection".equals(root.path("type").asText())) {
            for (var entry : array(root.path("features"))) {
                if (polygons.size() >= 500) throw new InvalidRequestException("Geometry exceeds the polygon limit.");
                feature(entry, validator, polygons);
            }
        } else if ("Feature".equals(root.path("type").asText())) {
            feature(root, validator, polygons);
        } else {
            geometry(root, validator, polygons);
        }
        return validator.polygons(polygons);
    }

    private static void feature(JsonNode node, GeometryValidator validator, List<Polygon> out) {
        crs(node);
        if (!"Feature".equals(node.path("type").asText())) throw new InvalidRequestException("Invalid GeoJSON feature.");
        geometry(node.path("geometry"), validator, out);
    }

    private static void geometry(JsonNode node, GeometryValidator validator, List<Polygon> out) {
        crs(node);
        switch (node.path("type").asText()) {
            case "Polygon" -> out.add(polygon(node.path("coordinates"), validator));
            case "MultiPolygon" -> {
                for (var shape : array(node.path("coordinates"))) {
                    if (out.size() >= 500) throw new InvalidRequestException("Geometry exceeds the polygon limit.");
                    out.add(polygon(shape, validator));
                }
            }
            default -> throw new InvalidRequestException("Only Polygon and MultiPolygon geometry is supported.");
        }
    }

    private static Polygon polygon(JsonNode rings, GeometryValidator validator) {
        var parsed = new ArrayList<LinearRing>();
        for (var ring : array(rings)) {
            var coordinates = new ArrayList<Coordinate>();
            for (var point : array(ring)) {
                if (!point.isArray() || point.size() < 2 || point.size() > 3
                        || !point.get(0).isNumber() || !point.get(1).isNumber()
                        || (point.size() == 3 && (!point.get(2).isNumber() || !Double.isFinite(point.get(2).asDouble())))) {
                    throw new InvalidRequestException("Invalid GeoJSON position.");
                }
                coordinates.add(validator.coordinate(point.get(0).doubleValue(), point.get(1).doubleValue()));
            }
            parsed.add(validator.ring(coordinates));
        }
        if (parsed.isEmpty()) throw new InvalidRequestException("A polygon needs an exterior ring.");
        return WGS84.createPolygon(parsed.getFirst(), parsed.subList(1, parsed.size()).toArray(LinearRing[]::new));
    }

    private static Iterable<JsonNode> array(JsonNode node) {
        if (!node.isArray()) throw new InvalidRequestException("Invalid GeoJSON coordinate or feature array.");
        return node;
    }

    private static void crs(JsonNode node) {
        if (node.has("crs")) throw new InvalidRequestException("Use standard WGS84 GeoJSON without a custom CRS.");
    }
}
