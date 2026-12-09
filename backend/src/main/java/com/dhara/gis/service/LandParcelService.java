package com.dhara.gis.service;

import com.dhara.common.exception.*;
import com.dhara.gis.dto.GisDto.*;
import com.dhara.gis.parser.GeoJsonParser;
import com.dhara.gis.repository.GisRepository;
import com.dhara.user.context.DemoUserContext;
import com.dhara.user.dto.JurisdictionResponse;
import com.dhara.user.service.JurisdictionService;
import java.math.BigDecimal;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class LandParcelService {
    private final GisRepository gis;
    private final JurisdictionService jurisdictions;
    private final DemoUserContext users;

    public LandParcelService(GisRepository gis, JurisdictionService jurisdictions, DemoUserContext users) {
        this.gis = gis;
        this.jurisdictions = jurisdictions;
        this.users = users;
    }

    public Feature<Parcel> get(long id) {
        return gis.parcel(id).orElseThrow(() -> new ResourceNotFoundException("Land parcel not found."));
    }

    public List<Feature<Parcel>> list(Long jurisdiction, String bbox, String khasra, String ulpin, long after, int limit) {
        return gis.parcels(jurisdiction, bounds(bbox), clean(khasra), clean(ulpin), after, limit);
    }

    public List<Owner> owners(long id) {
        get(id);
        return gis.owners(id);
    }

    @Transactional
    public Parcel create(CreateParcel request) {
        users.requireUser();
        String wkt = GeoJsonParser.parse(request.geometry()).toText();
        BigDecimal share = request.owners().stream().map(CreateOwner::ownershipShare).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (share.compareTo(BigDecimal.valueOf(100)) != 0) {
            throw new InvalidRequestException("Ownership shares must add up to 100 percent.");
        }
        var location = location(request.jurisdictionId());
        var data = new CreateParcel(request.jurisdictionId(), clean(request.khasraNumber()), request.ulpin(),
                request.landUseType(), request.recordedAreaHectares(), request.geometry(), request.owners());
        if (gis.preview(wkt).area().squareMetres().signum() <= 0) {
            throw new InvalidRequestException("The parcel is too small to measure.");
        }
        try {
            long id = gis.insertParcel(data, location, wkt);
            for (var owner : request.owners()) {
                String ownership = request.owners().size() > 1 ? "JOINT" : owner.ownerType() == OwnerType.GOVERNMENT
                        ? "GOVERNMENT" : "SOLE";
                gis.insertOwnership(id, location.get("VILLAGE"), owner, ownership);
            }
            return get(id).properties();
        } catch (DuplicateKeyException exception) {
            throw new BusinessRuleException("The Khasra already exists in that jurisdiction or the synthetic ULPIN is in use.");
        }
    }

    private Map<String,String> location(long id) {
        Map<Long,JurisdictionResponse> byId = jurisdictions.list().stream()
                .collect(Collectors.toMap(JurisdictionResponse::id, Function.identity()));
        Map<String,String> result = new HashMap<>();
        Set<Long> visited = new HashSet<>();
        for (var node = byId.get(id); node != null && visited.add(node.id()); node = byId.get(node.parentId())) {
            result.put(node.type().name(), node.name());
        }
        if (!result.keySet().containsAll(Set.of("VILLAGE", "TEHSIL", "DISTRICT", "STATE"))) {
            throw new InvalidRequestException("Select a village jurisdiction linked to a tehsil, district and state.");
        }
        return result;
    }

    private double[] bounds(String value) {
        if (value == null || value.isBlank()) return new double[]{-180,-90,180,90};
        try {
            double[] b = Arrays.stream(value.split(",", -1)).mapToDouble(Double::parseDouble).toArray();
            if (b.length == 4 && Arrays.stream(b).allMatch(Double::isFinite) && b[0] >= -180 && b[2] <= 180
                    && b[1] >= -90 && b[3] <= 90 && b[0] < b[2] && b[1] < b[3]) return b;
        } catch (NumberFormatException ignored) {
            // Return the same input guidance for malformed values.
        }
        throw new InvalidRequestException("Use a bounding box in west,south,east,north order.");
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.strip().toUpperCase(Locale.ROOT);
    }
}
