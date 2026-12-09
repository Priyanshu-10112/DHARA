package com.dhara.gis.service;

import com.dhara.application.repository.ApplicationRepository;
import com.dhara.application.service.ApplicationService;
import com.dhara.common.exception.*;
import com.dhara.gis.dto.GisDto.*;
import com.dhara.gis.parser.GeoJsonParser;
import com.dhara.gis.parser.GisImportParser;
import com.dhara.gis.repository.GisRepository;
import com.dhara.gis.validator.GisPrerequisiteValidator;
import com.dhara.user.context.DemoUserContext;
import com.dhara.workflow.repository.WorkflowInstanceRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(readOnly = true)
public class SpatialAnalysisService {
    private final GisRepository gis;
    private final ApplicationService applications;
    private final ApplicationRepository applicationRows;
    private final WorkflowInstanceRepository workflows;
    private final DemoUserContext users;
    private final GisImportParser parser;
    private final GisPrerequisiteValidator validator;

    public SpatialAnalysisService(GisRepository gis, ApplicationService applications, ApplicationRepository applicationRows,
                                  WorkflowInstanceRepository workflows, DemoUserContext users,
                                  GisImportParser parser, GisPrerequisiteValidator validator) {
        this.gis = gis;
        this.applications = applications;
        this.applicationRows = applicationRows;
        this.workflows = workflows;
        this.users = users;
        this.parser = parser;
        this.validator = validator;
    }

    public Feature<Boundary> boundary(String application) {
        return current(applications.resolveId(application));
    }

    public List<Feature<Parcel>> affected(String application, boolean nearby) {
        return gis.affected(boundary(application).properties().id(), nearby);
    }

    public List<Overlap> overlaps(String application) {
        return gis.overlaps(boundary(application).properties().id());
    }

    public Summary summary(String application) {
        var app = applications.get(application);
        var boundary = current(app.id()).properties();
        var totals = gis.totals(boundary.id());
        var overlaps = gis.overlaps(boundary.id());
        int parcelOverlaps = (int) overlaps.stream().filter(entry -> entry.type().equals("PARCEL")).count();
        return new Summary(app.details() == null ? null : app.details().proposedLandArea(),
                app.details() == null || app.details().areaUnit() == null ? null : app.details().areaUnit().name(),
                boundary, totals.affected(), totals.full(), totals.affected() - totals.full(), totals.summed(),
                totals.unique(), parcelOverlaps, overlaps.size() - parcelOverlaps);
    }

    public List<Verification> history(String application) {
        return gis.history(applications.resolveId(application));
    }

    public ImportPreview preview(String application, MultipartFile file) {
        applications.resolveId(application);
        users.requireUser();
        var parsed = parser.parse(file);
        var area = gis.preview(parsed.geometry().toText());
        return new ImportPreview(parsed.sourceType(), parsed.filename(), parsed.checksum(), area.area(),
                new FeatureCollection(List.of(new Feature<>(area.geometry(), java.util.Map.of("sourceType", parsed.sourceType())))));
    }

    @Transactional
    public Boundary save(String application, BoundaryRequest request, boolean replace) {
        if (replace != (request.expectedVersion() != null)) {
            throw new InvalidRequestException(replace ? "Provide the current boundary version." : "Omit expectedVersion for a new boundary.");
        }
        return save(application, request.name(), request.expectedVersion(), GeoJsonParser.parse(request.geometry()).toText(),
                "GEOJSON", null, null);
    }

    @Transactional
    public Boundary importFile(String application, String name, Integer version, MultipartFile file) {
        var parsed = parser.parse(file);
        return save(application, name, version, parsed.geometry().toText(), parsed.sourceType(), parsed.filename(), parsed.checksum());
    }

    @Transactional
    public Boundary analyze(String application, Review request) {
        users.requireUser();
        var boundary = current(lockCase(application)).properties();
        expect(boundary, request.expectedVersion());
        if (boundary.status() != Status.PENDING_VERIFICATION) {
            throw new BusinessRuleException("Create a new boundary version to recalculate reviewed evidence.");
        }
        calculate(boundary.id());
        return boundary;
    }

    @Transactional
    public Boundary decide(String application, Review request, Status status) {
        long actor = users.requireUser().id();
        var boundary = current(lockCase(application)).properties();
        expect(boundary, request.expectedVersion());
        if (boundary.status() != Status.PENDING_VERIFICATION) {
            throw new BusinessRuleException("A review already exists for this boundary version.");
        }
        if (status == Status.REJECTED && blank(request.remarks())) throw new InvalidRequestException("Enter rejection remarks.");
        if (status == Status.VERIFIED) {
            var missing = validator.evidence(boundary);
            if (!missing.isEmpty()) throw new BusinessRuleException(String.join(" ", missing));
            if (!gis.overlaps(boundary.id()).isEmpty() && blank(request.remarks())) {
                throw new InvalidRequestException("Enter remarks acknowledging the spatial overlap warnings.");
            }
        }
        gis.decide(boundary, status, actor, request.remarks());
        return current(boundary.applicationId()).properties();
    }

    private Boundary save(String application, String name, Integer version, String wkt,
                          String source, String filename, String checksum) {
        long actor = users.requireUser().id();
        long applicationId = lockCase(application);
        var existing = gis.activeBoundary(applicationId);
        if (existing.isPresent()) {
            var current = existing.get().properties();
            expect(current, version);
            gis.deactivateBoundary(current.id());
        } else if (version != null) {
            throw new BusinessRuleException("No current boundary exists to replace.");
        }
        if (gis.preview(wkt).area().squareMetres().signum() <= 0) {
            throw new InvalidRequestException("The boundary is too small to measure.");
        }
        long id = gis.insertBoundary(applicationId, name.strip(), version == null ? 1 : version + 1, actor, wkt,
                source, filename, checksum);
        calculate(id);
        return current(applicationId).properties();
    }

    private void calculate(long id) {
        if (gis.candidateCount(id) > 500) throw new InvalidRequestException("The boundary spans more than 500 candidate parcels.");
        gis.recalculate(id);
    }

    private long lockCase(String reference) {
        long id = applications.resolveId(reference);
        applicationRows.findForSubmission(id).orElseThrow(() -> new ResourceNotFoundException("Application not found."));
        workflows.findForChange(id);
        return id;
    }

    private Feature<Boundary> current(long id) {
        return gis.activeBoundary(id).orElseThrow(() -> new ResourceNotFoundException("Acquisition boundary not found."));
    }

    private void expect(Boundary boundary, Integer version) {
        if (version == null || boundary.version() != version) {
            throw new BusinessRuleException("This boundary has changed or already exists. Refresh it before submitting.");
        }
    }

    private boolean blank(String input) {
        return input == null || input.isBlank();
    }
}
