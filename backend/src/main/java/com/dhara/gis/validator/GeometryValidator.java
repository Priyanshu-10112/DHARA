package com.dhara.gis.validator;

import com.dhara.common.exception.InvalidRequestException;
import java.util.List;
import org.locationtech.jts.geom.*;
import org.locationtech.jts.operation.valid.IsValidOp;

public final class GeometryValidator {
    public static final int MAX_VERTICES = 20_000;
    public static final GeometryFactory WGS84 = new GeometryFactory(new PrecisionModel(), 4326);
    private int vertices;

    public Coordinate coordinate(double longitude, double latitude) {
        if (!Double.isFinite(longitude) || !Double.isFinite(latitude)
                || longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
            throw new InvalidRequestException("Use valid WGS84 longitude and latitude coordinates.");
        }
        if (++vertices > MAX_VERTICES) throw new InvalidRequestException("Geometry exceeds the vertex limit.");
        return new Coordinate(longitude, latitude);
    }

    public LinearRing ring(List<Coordinate> coordinates) {
        if (coordinates.size() < 4 || !coordinates.getFirst().equals2D(coordinates.getLast())) {
            throw new InvalidRequestException("Polygon rings must be closed and contain at least four positions.");
        }
        return WGS84.createLinearRing(coordinates.toArray(Coordinate[]::new));
    }

    public MultiPolygon polygons(List<Polygon> polygons) {
        if (polygons.isEmpty() || polygons.size() > 500) {
            throw new InvalidRequestException("Provide between one and 500 polygons.");
        }
        var geometry = WGS84.createMultiPolygon(polygons.toArray(Polygon[]::new));
        if (geometry.isEmpty() || !new IsValidOp(geometry).isValid() || geometry.getArea() <= 0
                || geometry.getEnvelopeInternal().getWidth() >= 180) {
            throw new InvalidRequestException("Geometry is empty, invalid or crosses the antimeridian.");
        }
        return geometry;
    }
}
