package com.dhara.gis.parser;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.gis.validator.GeometryValidator;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import org.locationtech.jts.geom.*;
import org.w3c.dom.Element;
import org.xml.sax.SAXException;
import org.xml.sax.helpers.DefaultHandler;

import static com.dhara.gis.validator.GeometryValidator.WGS84;

final class KmlParser {
    private KmlParser() {
    }

    static MultiPolygon parse(byte[] bytes) {
        try {
            var factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(true);
            factory.setXIncludeAware(false);
            factory.setExpandEntityReferences(false);
            factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
            factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            factory.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
            var builder = factory.newDocumentBuilder();
            builder.setErrorHandler(new DefaultHandler());
            var xml = builder.parse(new ByteArrayInputStream(bytes));
            if (!"kml".equals(xml.getDocumentElement().getLocalName())) throw new InvalidRequestException("The file is not KML.");
            for (String prohibited : List.of("NetworkLink", "LineString", "Point", "Model", "Track")) {
                if (xml.getElementsByTagNameNS("*", prohibited).getLength() > 0) {
                    throw new InvalidRequestException("KML must contain polygons only and cannot include network links.");
                }
            }
            var validator = new GeometryValidator();
            var polygons = new ArrayList<Polygon>();
            var nodes = xml.getElementsByTagNameNS("*", "Polygon");
            if (nodes.getLength() > 500) throw new InvalidRequestException("KML exceeds the polygon limit.");
            for (int i = 0; i < nodes.getLength(); i++) {
                var polygon = (Element) nodes.item(i);
                var outer = polygon.getElementsByTagNameNS("*", "outerBoundaryIs");
                if (outer.getLength() != 1) throw new InvalidRequestException("A KML polygon needs one exterior ring.");
                var inner = polygon.getElementsByTagNameNS("*", "innerBoundaryIs");
                var holes = new LinearRing[inner.getLength()];
                for (int j = 0; j < inner.getLength(); j++) holes[j] = ring((Element) inner.item(j), validator);
                polygons.add(WGS84.createPolygon(ring((Element) outer.item(0), validator), holes));
            }
            return validator.polygons(polygons);
        } catch (IOException | SAXException | NumberFormatException exception) {
            throw new InvalidRequestException("KML is invalid or contains unsupported XML.");
        } catch (ParserConfigurationException exception) {
            throw new IllegalStateException("Secure KML parsing is unavailable.", exception);
        }
    }

    private static LinearRing ring(Element boundary, GeometryValidator validator) {
        var rings = boundary.getElementsByTagNameNS("*", "LinearRing");
        var nodes = boundary.getElementsByTagNameNS("*", "coordinates");
        if (rings.getLength() != 1 || nodes.getLength() != 1) {
            throw new InvalidRequestException("A KML boundary requires a LinearRing with coordinates.");
        }
        var positions = new ArrayList<Coordinate>();
        for (String token : nodes.item(0).getTextContent().strip().split("\\s+")) {
            String[] parts = token.split(",", -1);
            if (parts.length < 2 || parts.length > 3 || (parts.length == 3 && !Double.isFinite(Double.parseDouble(parts[2])))) {
                throw new InvalidRequestException("Invalid KML position.");
            }
            positions.add(validator.coordinate(Double.parseDouble(parts[0]), Double.parseDouble(parts[1])));
        }
        return validator.ring(positions);
    }
}
