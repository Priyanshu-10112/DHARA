package com.dhara.gis.validator;

import com.dhara.gis.dto.GisDto.Boundary;
import com.dhara.gis.dto.GisDto.Status;
import com.dhara.gis.repository.GisRepository;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class GisPrerequisiteValidator {
    private final GisRepository gis;

    public GisPrerequisiteValidator(GisRepository gis) {
        this.gis = gis;
    }

    public List<String> pending(long applicationId, String stageCode) {
        if (!"land_identification".equals(stageCode)) return List.of();
        var boundary = gis.activeBoundary(applicationId);
        if (boundary.isEmpty()) return List.of("Create an acquisition boundary before completing the survey.");
        var state = boundary.get().properties();
        var problems = new ArrayList<>(evidence(state));
        if (state.status() != Status.VERIFIED) {
            problems.add("Verify the current acquisition boundary and affected land records.");
        }
        return problems;
    }

    public List<String> evidence(Boundary boundary) {
        if (!gis.hasAffectedParcels(boundary.id())) return List.of("Calculate affected parcels with positive intersection area.");
        if (gis.missingOwnership(boundary.id())) return List.of("Complete ownership records for all affected parcels.");
        return List.of();
    }
}
