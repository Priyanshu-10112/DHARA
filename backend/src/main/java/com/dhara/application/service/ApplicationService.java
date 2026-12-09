package com.dhara.application.service;

import com.dhara.application.dto.*;
import com.dhara.application.entity.Application;
import com.dhara.application.entity.ApplicationDetails;
import com.dhara.application.entity.ApplicationHistory.Action;
import com.dhara.application.entity.ApplicationStatus;
import com.dhara.application.repository.ApplicationRepository;
import com.dhara.common.exception.BusinessRuleException;
import com.dhara.common.exception.InvalidRequestException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.user.context.DemoUserContext;
import com.dhara.user.dto.JurisdictionResponse;
import com.dhara.user.entity.Jurisdiction;
import com.dhara.user.entity.Jurisdiction.Type;
import com.dhara.user.entity.User;
import com.dhara.user.repository.JurisdictionRepository;
import com.dhara.user.repository.UserRepository;
import com.dhara.user.service.JurisdictionService;
import com.dhara.user.dto.UserResponse;
import com.dhara.workflow.entity.WorkflowInstance;
import com.dhara.workflow.entity.WorkflowStageRecord;
import com.dhara.workflow.entity.WorkflowTypes.StageStatus;
import com.dhara.workflow.entity.WorkflowTypes.Status;
import jakarta.persistence.criteria.JoinType;
import com.dhara.workflow.repository.WorkflowInstanceRepository;
import com.dhara.workflow.service.WorkflowInitializationService;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ApplicationService {
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "id", "id", "updatedAt", "updatedAt", "createdAt", "createdAt", "submittedAt", "submittedAt",
            "caseNumber", "caseNumber", "projectName", "details.projectName");
    private final ApplicationRepository applications;
    private final UserRepository users;
    private final JurisdictionRepository jurisdictions;
    private final JurisdictionService hierarchy;
    private final DemoUserContext demoUser;
    private final ApplicationHistoryService history;
    private final CaseNumberService caseNumbers;
    private final WorkflowInitializationService workflowInitialization;
    private final WorkflowInstanceRepository workflows;

    public ApplicationService(ApplicationRepository applications, UserRepository users,
                              JurisdictionRepository jurisdictions, JurisdictionService hierarchy,
                              DemoUserContext demoUser, ApplicationHistoryService history, CaseNumberService caseNumbers,
                              WorkflowInitializationService workflowInitialization, WorkflowInstanceRepository workflows) {
        this.applications = applications;
        this.users = users;
        this.jurisdictions = jurisdictions;
        this.hierarchy = hierarchy;
        this.demoUser = demoUser;
        this.history = history;
        this.caseNumbers = caseNumbers;
        this.workflowInitialization = workflowInitialization;
        this.workflows = workflows;
    }

    @Transactional
    public ApplicationResponse create(ApplicationRequest request, boolean directSubmit) {
        var actor = actor();
        var location = jurisdiction(request);
        var path = path(location, locations());
        validateArea(request.details());
        var now = Instant.now();
        if (directSubmit) validateSubmission(request.details(), path);
        var application = applications.save(new Application(actor, location, request.details(), now));
        history.append(application, actor, Action.CREATED, null, now);
        if (directSubmit) submit(application, actor, path);
        applications.flush();
        return response(application, path);
    }

    @Transactional
    public ApplicationResponse update(long id, ApplicationRequest request) {
        User actor = actor();
        Application application = find(Long.toString(id));
        requireDraft(application);
        if (request.version() == null) throw new InvalidRequestException("Provide the current draft version.");
        if (request.version() != application.getVersion()) {
            throw new BusinessRuleException("This draft has changed. Reload it before editing.");
        }
        Jurisdiction location = jurisdiction(request);
        validateArea(request.details());
        Instant now = Instant.now();
        application.revise(location, request.details(), now);
        history.append(application, actor, Action.UPDATED, ApplicationStatus.DRAFT, now);
        applications.flush();
        return response(application, path(location, locations()));
    }

    @Transactional
    public ApplicationResponse submit(long id) {
        User actor = actor();
        Application application = applications.findForSubmission(id).orElseThrow(ApplicationService::notFound);
        requireDraft(application);
        var path = path(application.getJurisdiction(), locations());
        validateSubmission(application.getDetails(), path);
        submit(application, actor, path);
        applications.flush();
        return response(application, path);
    }

    private void submit(Application application, User actor, List<JurisdictionResponse> path) {
        String stateCode = path.stream().filter(location -> location.type() == Type.STATE)
                .findFirst().orElseThrow().code();
        Instant now = Instant.now();
        application.submit(caseNumbers.next(stateCode, now), now);
        history.append(application, actor, Action.SUBMITTED, ApplicationStatus.DRAFT, now);
        workflowInitialization.initialize(application.getId(), actor, now);
    }

    public ApplicationResponse get(String identifier) {
        Application application = find(identifier);
        return response(application, path(application.getJurisdiction(), locations()));
    }

    public List<ApplicationHistoryResponse> history(String identifier) {
        return history.list(find(identifier).getId());
    }

    public ApplicationPage list(ApplicationFilter filter, boolean mine) {
        Long applicantId = mine ? Long.valueOf(demoUser.requireUser().id()) : filter.applicantId();
        return list(filter, applicantId, null);
    }

    public ApplicationPage assignedToMe(ApplicationFilter filter) {
        return list(filter, filter.applicantId(), demoUser.requireUser());
    }

    private ApplicationPage list(ApplicationFilter filter, Long applicantId, UserResponse assignee) {
        if (applicantId != null && !users.existsById(applicantId)) {
            throw new InvalidRequestException("Applicant ID does not exist.");
        }
        Map<Long, JurisdictionResponse> locations = locations();
        List<Long> scope = null;
        if (filter.jurisdictionId() != null) {
            if (!locations.containsKey(filter.jurisdictionId())) {
                throw new InvalidRequestException("Jurisdiction ID does not exist.");
            }
            scope = locations.values().stream()
                    .filter(location -> path(location.id(), locations).stream()
                            .anyMatch(ancestor -> filter.jurisdictionId().equals(ancestor.id())))
                    .map(JurisdictionResponse::id).toList();
        }
        var specification = specification(filter, applicantId, scope);
        if (assignee != null) specification = specification.and(assignedTo(assignee));
        var page = applications.findAll(specification, page(filter));
        var workflowByApplication = workflows.findByApplicationIdIn(page.stream().map(Application::getId).toList())
                .stream().collect(Collectors.toMap(workflow -> workflow.getApplication().getId(), Function.identity()));
        return ApplicationPage.from(page.map(application -> ApplicationResponse.from(application,
                path(application.getJurisdiction(), locations), workflowByApplication.get(application.getId()))));
    }

    public long resolveId(String identifier) {
        return find(identifier).getId();
    }

    private ApplicationResponse response(Application application, List<JurisdictionResponse> path) {
        WorkflowInstance workflow = workflows.findByApplicationId(application.getId()).orElse(null);
        return ApplicationResponse.from(application, path, workflow);
    }

    private Application find(String identifier) {
        if (identifier.matches("DHARA-[A-Z0-9-]+-[0-9]{4}-[0-9]{6,}")) {
            return applications.findByCaseNumber(identifier).orElseThrow(ApplicationService::notFound);
        }
        long id;
        try {
            id = Long.parseLong(identifier);
        } catch (NumberFormatException exception) {
            throw new InvalidRequestException("Provide an application ID or case reference.");
        }
        if (id < 1) throw new InvalidRequestException("Application ID must be positive.");
        return applications.findById(id).orElseThrow(ApplicationService::notFound);
    }

    private User actor() {
        return users.getReferenceById(demoUser.requireUser().id());
    }

    private Jurisdiction jurisdiction(ApplicationRequest request) {
        if (request.jurisdictionId() == null) return null;
        return jurisdictions.findById(request.jurisdictionId())
                .orElseThrow(() -> new InvalidRequestException("Jurisdiction ID does not exist."));
    }

    private Map<Long, JurisdictionResponse> locations() {
        return hierarchy.list().stream().collect(Collectors.toMap(JurisdictionResponse::id, Function.identity()));
    }

    private List<JurisdictionResponse> path(Jurisdiction location, Map<Long, JurisdictionResponse> locations) {
        return location == null ? List.of() : path(location.getId(), locations);
    }

    private List<JurisdictionResponse> path(long id, Map<Long, JurisdictionResponse> locations) {
        List<JurisdictionResponse> ancestors = new ArrayList<>();
        Set<Long> visited = new HashSet<>();
        for (var node = locations.get(id); node != null && visited.add(node.id()); node = locations.get(node.parentId())) {
            ancestors.add(node);
        }
        return ancestors.reversed();
    }

    private void validateArea(ApplicationDetails details) {
        if (details != null && (details.proposedLandArea() == null) != (details.areaUnit() == null)) {
            throw new InvalidRequestException("Provide the land area and its unit together.");
        }
    }

    private void validateSubmission(ApplicationDetails details, List<JurisdictionResponse> path) {
        if (details == null || blank(details.projectName()) || details.projectType() == null
                || blank(details.khasraNo()) || blank(details.piaName()) || blank(details.piaContact())
                || path.stream().noneMatch(location -> location.type() == Type.DISTRICT)
                || path.stream().noneMatch(location -> location.type() == Type.STATE)) {
            throw new InvalidRequestException(
                    "Submission requires the project name and type, state, district, khasra reference, PIA name and PIA contact.");
        }
    }

    private boolean blank(String value) {
        return value == null || value.isBlank();
    }

    private void requireDraft(Application application) {
        if (application.getStatus() != ApplicationStatus.DRAFT) {
            throw new BusinessRuleException("This application has already been submitted.");
        }
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Application not found.");
    }

    private PageRequest page(ApplicationFilter filter) {
        String[] parts = (filter.sort() == null ? "updatedAt,desc" : filter.sort()).split(",", -1);
        if (!SORT_FIELDS.containsKey(parts[0]) || parts.length > 2
                || (parts.length == 2 && !Set.of("asc", "desc").contains(parts[1]))) {
            throw new InvalidRequestException("Provide an allowed sort field with optional asc or desc.");
        }
        Sort.Direction direction = parts.length == 2 ? Sort.Direction.fromString(parts[1]) : Sort.Direction.ASC;
        return PageRequest.of(filter.page() == null ? 0 : filter.page(), filter.size() == null ? 20 : filter.size(),
                Sort.by(direction, SORT_FIELDS.get(parts[0])).and(Sort.by(Sort.Direction.DESC, "id")));
    }

    private Specification<Application> assignedTo(UserResponse assignee) {
        return (application, query, builder) -> {
            var exists = query.subquery(Long.class);
            var record = exists.from(WorkflowStageRecord.class);
            var workflow = record.join("workflowInstance");
            var stage = record.join("stage");
            var assigned = record.join("assignedUser", JoinType.LEFT);
            // A named active assignee takes precedence over the team's role queue.
            var teamFallback = builder.and(builder.or(builder.isNull(assigned.get("id")),
                    builder.isFalse(assigned.get("active"))),
                    builder.equal(stage.get("responsibleRoleCode"), assignee.role()));
            exists.select(record.get("id")).where(
                    builder.equal(workflow.get("application").get("id"), application.get("id")),
                    builder.equal(workflow.get("status"), Status.ACTIVE),
                    builder.equal(record.get("status"), StageStatus.ACTIVE),
                    builder.equal(stage.get("id"), workflow.get("currentStage").get("id")),
                    builder.or(builder.equal(assigned.get("id"), assignee.id()), teamFallback));
            return builder.exists(exists);
        };
    }

    private Specification<Application> specification(ApplicationFilter filter, Long applicantId, List<Long> locations) {
        return (root, query, builder) -> {
            var predicates = new ArrayList<jakarta.persistence.criteria.Predicate>();
            if (applicantId != null) predicates.add(builder.equal(root.get("applicant").get("id"), applicantId));
            if (locations != null) predicates.add(root.get("jurisdiction").get("id").in(locations));
            if (filter.status() != null) predicates.add(builder.equal(root.get("status"), filter.status()));
            if (filter.projectType() != null) {
                predicates.add(builder.equal(root.get("details").get("projectType"), filter.projectType()));
            }
            if (!blank(filter.search())) {
                String term = "%" + filter.search().strip().toLowerCase(Locale.ROOT)
                        .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                predicates.add(builder.or(
                        builder.like(builder.lower(root.get("caseNumber")), term, '\\'),
                        builder.like(builder.lower(root.get("details").get("projectName")), term, '\\'),
                        builder.like(builder.lower(root.get("details").get("khasraNo")), term, '\\'),
                        builder.like(builder.lower(root.get("details").get("village")), term, '\\')));
            }
            return builder.and(predicates.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
    }
}
