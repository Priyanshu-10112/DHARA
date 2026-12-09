# DHARA

**Digital Hub for Acquisition, Rehabilitation & Administration**

End-to-end digital monitoring of land acquisition under the Right to Fair Compensation and Transparency in Land Acquisition, Rehabilitation and Resettlement Act, 2013 (LARR Act).

## Live Demo

🔗 [dhara-2026.vercel.app](https://dhara-2026.vercel.app)

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4 |
| Maps | MapLibre GL (token-free) |
| Charts | Recharts |
| Backend | Java 21, Spring Boot 3.5, Maven, Hibernate Spatial, Flyway, PostgreSQL 17 and PostGIS 3.7 |
| ML (planned) | Python |

## Project Structure

```
DHARA/
├── frontend/   # React + Vite app
├── backend/    # Spring Boot infrastructure and migrations
├── compose.yml # Local PostgreSQL/PostGIS service
├── ML/         # ML models (coming soon)
└── docs/       # Reference documents
```

## Getting Started

```bash
cd frontend
npm install
npm run dev
```

Runs at `http://localhost:5173` with mock data by default.

## Key Features

- 11-stage LARR Act workflow tracking
- Eight stakeholder dashboards for LRB, PIA, LAO, District, R&R, State, Central and Policy. Citizens can track cases and grievances publicly.
- GIS parcel map with khasra-level data
- Grievance management & notifications
- Early warning system for compliance delays

## Backend Phase 1

DHARA is an unauthenticated demonstration prototype intended for synthetic data in a controlled environment. Phase 1 provides the database and API infrastructure. The React frontend continues to use mock data by default.

### Architecture

The backend is a modular monolith under `com.dhara`. Phase 1 creates `config`, `common.dto`, `common.exception`, and `health`. The planned packages are `common.util`, `user`, `application`, `workflow`, `document`, `gis`, `notice`, `grievance`, `compensation`, `fieldwork`, `earlywarning`, `dashboard`, and `contact`. Each feature will own its controllers, services, repositories, entities, DTOs, and enums as needed.

The existing frontend uses `VITE_API_BASE_URL` (default `http://localhost:8080/api`) and Vite's default development port 5173. Its application service expects raw response payloads from `GET /applications/me`, `GET /applications/{id}`, `POST /applications`, and the application-specific `advance`, `reject`, `deposit`, and `gates/{gateKey}/satisfy` POST routes. Phase 1 adds health endpoints with their own response envelope.

### Local development

Install Java 21 and Docker with Compose, or Podman with a Compose provider. For the frontend, use a Node.js version supported by the pinned Vite release and npm. Maven Wrapper downloads Maven 3.9.9 on first use.

From the repository root, run `cp .env.example .env` and set `DB_PASSWORD` to a local development password. Use shell-compatible quoting for values with special characters. Compose reads this file directly. Spring Boot reads exported environment variables, so run the export step below in each shell used to launch the backend or integration tests.

For an IDE launch, set the working directory to the repository root. Spring Boot explicitly imports `.env` from that directory as a Java properties file. Use unquoted `KEY=value` entries for direct imports or supply values through the IDE environment. Environment variables override the imported file, so remove any stale `DB_PASSWORD` or `SPRING_DATASOURCE_PASSWORD` from the run configuration.

| Environment variable | Development default |
|---|---|
| `DB_HOST` | `localhost` |
| `DB_PORT` | `5432`, bound to localhost by Compose |
| `DB_NAME` | `dhara_db` |
| `DB_USERNAME` | `dhara_user` |
| `DB_PASSWORD` | Required |
| `BACKEND_PORT` | `8080` |
| `FRONTEND_ALLOWED_ORIGINS` | `http://localhost:5173`. Separate additional origins with commas. |
| `SPRING_PROFILES_ACTIVE` | Set to `dev` in the example. The dev profile binds the API to loopback. |
| `DOCUMENT_STORAGE_PATH` | `./uploads` relative to the backend working directory. Reserved for document storage. |

Start the database from the root with one of the following commands.

```bash
docker compose up -d db
# Or, after starting the Podman machine if your platform needs one:
podman compose up -d db
```

The pinned image runs on `linux/amd64`. ARM hosts need amd64 emulation supported by their container runtime.

Start the backend from a separate shell at the repository root.

```bash
set -a
. ./.env
set +a
cd backend
./mvnw spring-boot:run
```

Start the frontend in another shell.

```bash
cd frontend
npm ci
npm run dev
```

To target a custom backend port, set `VITE_API_BASE_URL` in `frontend/.env.local` and restart Vite. Keep mock mode enabled for the business screens. To check the connection, open `http://localhost:5173` locally and run the following in its browser console.

```js
await fetch('http://localhost:8080/api/health').then(response => response.json())
```

### API and database verification

| URL | Purpose |
|---|---|
| [`/api/health`](http://localhost:8080/api/health) | Application status |
| [`/api/health/database`](http://localhost:8080/api/health/database) | PostgreSQL connectivity |
| [`/api/health/postgis`](http://localhost:8080/api/health/postgis) | Installed PostGIS library version |
| [`/actuator/health`](http://localhost:8080/actuator/health) | Summary health |
| [`/swagger-ui.html`](http://localhost:8080/swagger-ui.html) | Swagger UI |
| [`/v3/api-docs`](http://localhost:8080/v3/api-docs) | OpenAPI JSON |

Compose creates the configured PostgreSQL role as the development database superuser when initializing an empty volume. That role can create PostGIS. The image commonly installs PostGIS during initialization, and Flyway records the idempotent `V1__enable_postgis.sql` on the first successful application startup. For an externally provisioned database, have the DBA install PostGIS before running migrations if the migration role lacks extension-creation privileges. Flyway keeps migration history in the dedicated `dhara` schema, so extension objects in `public` do not interfere with first-run schema initialization. Hibernate validates the `dhara` schema. Add future schema changes as new versioned migrations and preserve already applied migrations.

With the backend running, verify the extension and Flyway history. Substitute `podman compose` if using Podman.

```bash
docker compose exec db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT PostGIS_Lib_Version();" -c "SELECT version, description, success FROM dhara.flyway_schema_history;"'
```

Run `./mvnw verify` from `backend/` for the build and web tests. With the development database running and its environment exported, run `DHARA_RUN_DB_TESTS=true ./mvnw verify` for full-context tests against PostgreSQL/PostGIS. These tests apply migrations, so point them at a development or test database.

- If the database port is in use, change `DB_PORT` in `.env` and restart both Compose and Spring Boot.
- If credentials are rejected after editing `.env`, check the existing volume. PostgreSQL initialization variables apply only when the volume is empty.
- If Flyway fails at startup, check database health, the migration role and the installed PostGIS extension.
- If a browser request fails CORS, check the Vite terminal for its actual origin and add that exact origin to `FRONTEND_ALLOWED_ORIGINS`.

## Backend Phase 2

DHARA is an unauthenticated prototype for synthetic data in a controlled demonstration environment. All seeded people, email addresses, and affiliations are fictional. References to Indian authorities illustrate the roles and do not imply actual participation. Future DHARA fixtures should follow the same Indian naming and jurisdiction conventions, use reserved `example.com` addresses, and omit personal phone numbers, Aadhaar numbers, PAN numbers, and other sensitive identifiers.

### User module and database

`com.dhara.user` contains controllers, read-only services, repositories, JPA entities, response DTOs, and a request-scoped `DemoUserContext`. The controller sends DTOs in the Phase 1 response envelope. User lists and lookups fetch their role and primary jurisdiction with the user. Jurisdictions use `parentId` to represent ancestry.

Flyway `V2__create_user_management_tables.sql` creates `dhara.roles`, `dhara.jurisdictions`, and `dhara.users`. Each user has one role, an optional primary jurisdiction, and an optional organization label for the existing dashboards. The tables enforce unique role codes, jurisdiction codes, and user emails, and index foreign keys. `V3__seed_demo_users.sql` inserts the stable IDs below, seeds all 16 jurisdiction records, and advances the identity generators. Restart Spring Boot to apply the migrations to the existing database volume.

| ID | Role code | Role | Fictional person | Demonstration affiliation | Primary jurisdiction |
|---:|---|---|---|---|---|
| 1 | `lrb` | Land Requiring Body | Rajesh Kumar Sharma | National Highways Authority of India | Madhya Pradesh |
| 2 | `lao` | Land Acquisition Officer | Priya Mishra | District Collectorate, Indore | Mhow tehsil |
| 3 | `district` | District Administration | Ramesh Patel | District Collectorate, Indore | Indore district |
| 4 | `state` | State Government | Sunita Verma | Madhya Pradesh Revenue Department | Madhya Pradesh |
| 5 | `central` | Central Ministry | Vikram Rathore | Ministry of Rural Development | India |
| 6 | `rr` | Rehabilitation & Resettlement Authority | Neha Gupta | Rehabilitation and Resettlement Authority, Ujjain | Ujjain district |
| 7 | `pia` | Project Implementing Agency | Suresh Choudhary | Bharat Infrastructure Demo Ltd. | Dewas district |
| 8 | `policy` | Policy Maker | Kavita Saxena | Land Resources Policy Unit | No primary jurisdiction |

Each email uses the person's lowercase, dot-separated name at `example.com`. The hierarchy starts with India and Madhya Pradesh, then follows these division, district, tehsil, and synthetic village relationships.

| Division | District | Tehsil | Synthetic village |
|---|---|---|---|
| Indore | Indore | Mhow | Narmada Vihar (Demo) |
| Indore | Dhar | Dhar | Vindhya Niketan (Demo) |
| Ujjain | Ujjain | Ujjain | Shipra Vihar (Demo) |
| Ujjain | Dewas | Sonkatch | Malwa Niketan (Demo) |

### APIs and role switching

| Request | Behavior |
|---|---|
| `GET /api/users` | List active demonstration users |
| `GET /api/users?role=lao` | List active users with the exact role code |
| `GET /api/users/{id}` | Get one active demonstration user |
| `GET /api/users/me` | Resolve the active user specified by `X-Demo-User-Id` |
| `GET /api/roles` | List the eight frontend roles |
| `GET /api/jurisdictions` | List jurisdictions and their parent IDs |
| `GET /api/jurisdictions/{id}` | Get one jurisdiction |

`X-Demo-User-Id` is caller-supplied actor identification for simulation. Only the current-user endpoint requires it. A missing or malformed header returns HTTP 400. An unknown or inactive user returns HTTP 404. Swagger documents the role filter, header, and error responses.

```bash
curl 'http://localhost:8080/api/users?role=lao'
curl -H 'X-Demo-User-Id: 2' http://localhost:8080/api/users/me
curl http://localhost:8080/api/jurisdictions/9
```

Start PostgreSQL, Spring Boot, and Vite as in Phase 1. Open [the existing role picker](http://localhost:5173/login), click a role card, and continue as the displayed person. The frontend confirms the selection through `/api/users/me`, saves the numeric ID and display fields in browser storage, and revalidates the selection on reload. Use the existing navigation control to clear the selection and choose another role. An inactive or unknown saved selection is cleared. With business mocks enabled, the standalone demo can use its synthetic user fixture when the backend is unavailable. Phase 2 used the existing application, workflow, and map mocks. Phase 3 connects the application intake and case views to PostgreSQL.

Run `./mvnw verify` from `backend/` for the fast suite. To include database constraints, seed records, all new APIs, CORS, and Swagger checks, export the development or test database variables from the repository root, then run `DHARA_RUN_DB_TESTS=true ./mvnw verify` from `backend/`. Use PostgreSQL/PostGIS. Run `npm run build` from `frontend/` to verify the frontend build.

## Backend Phase 3

Phase 3 adds persistent application intake and case tracking for the unauthenticated DHARA demonstration. Projects, contacts, and affiliations are fictional. The records do not represent actual acquisition projects.

### Schema and lifecycle

`com.dhara.application` contains controllers, request and response DTOs, JPA entities, repositories, lifecycle and history services, and the case number generator. Flyway `V4__create_application_tables.sql` creates `dhara.applications`, `dhara.application_history`, and `dhara.case_reference_seq`. An application references one Phase 2 applicant and optionally a jurisdiction. Each history entry references its application and the demonstration actor resolved from `X-Demo-User-Id`. `V5__seed_demo_applications.sql` adds Depalpur and Sanwer beneath Indore, seeds the six cases below, and advances the identity and case reference sequences.

New drafts can be incomplete. Submission requires a project name and type, a district within a state, a khasra reference, a PIA name, and a PIA contact, matching the frontend wizard. Land area and unit must be provided together. Costs are in INR. An update requires the current draft version. Submitted records await officer review at `project_initiation`. Draft updates and repeated submission attempts return HTTP 409 once a case is submitted. There is no delete route.

The format is `DHARA-<state>-<year>-<sequence>`. The year uses `dhara.business-time-zone`, which defaults to `Asia/Kolkata`. PostgreSQL issues sequence values, and the case reference column enforces uniqueness. Submission locks the draft row to prevent duplicate case references for one application. JPA versions protect draft updates. Application changes and their history commit together.

### Seeded projects

| ID | Fictional project | Applicant ID | Jurisdiction | Status and reference |
|---:|---|---:|---|---|
| 1 | **Indore Western Bypass Expansion** | 1 | Depalpur, Indore | **SUBMITTED · DHARA-MP-2026-000001** |
| 2 | Dewas Industrial Corridor | 7 | Sonkatch, Dewas | SUBMITTED · DHARA-MP-2026-000002 |
| 3 | Ujjain Railway Connectivity Project | 7 | Ujjain tehsil | SUBMITTED · DHARA-MP-2026-000003 |
| 4 | Dhar Regional Road Expansion | 1 | Dhar tehsil | SUBMITTED · DHARA-MP-2026-000004 |
| 5 | Indore Urban Infrastructure Development | 1 | Indore district | DRAFT |
| 6 | Sanwer Logistics Park | 7 | Sanwer, Indore | DRAFT |

Use application ID **1** for future phases of the primary demonstration. The seeded application has 125 hectares, an estimated cost of ₹850 crore, 48 estimated affected parcels, and 72 estimated affected families. Rajesh Kumar Sharma is the existing demonstration applicant. The NHAI association is fictional. The seeded khasra value is a synthetic application-form reference, with GIS and land records reserved for later phases.

### Application API

| Endpoint | Behavior |
|---|---|
| `POST /api/applications` | Create a draft. Use `?submit=true` for atomic create and submit. |
| `PUT /api/applications/{id}` | Replace draft fields using the current `version`. |
| `POST /api/applications/{id}/submit` | Validate a draft and generate its case reference. |
| `GET /api/applications` | Search and filter application records. |
| `GET /api/applications/my` (also `/me`) | Filter applications to the chosen applicant. |
| `GET /api/applications/{id}` | Fetch application details by numeric ID or case reference. |
| `GET /api/applications/{id}/history` | Fetch chronological creation, update, and submission activity. |

Writes and applicant-specific reads require `X-Demo-User-Id` for demonstration actor identification. The API uses the common envelope. List `data` contains `items`, `page`, `size`, `totalElements`, and `totalPages`. Filters include `status`, `jurisdictionId` (including descendants), `projectType`, `applicantId`, and `search`. Page indexes start at zero. Page sizes are bounded to 100. Supported sort fields are `id`, `updatedAt`, `createdAt`, `submittedAt`, `caseNumber`, and `projectName`.

```bash
curl -H 'X-Demo-User-Id: 1' 'http://localhost:8080/api/applications/my?status=SUBMITTED&search=Bypass&page=0&size=10&sort=id,asc'
curl 'http://localhost:8080/api/applications/DHARA-MP-2026-000001/history'
curl -X POST http://localhost:8080/api/applications \
  -H 'X-Demo-User-Id: 1' -H 'Content-Type: application/json' \
  -d '{"jurisdictionId":9,"details":{"projectName":"Mhow Link Road (Demo)","projectType":"HIGHWAY"}}'
```

### Demonstration and verification

Start the existing Compose database and restart Spring Boot to apply V4 and V5. Start the frontend normally. Choose **LRB / Rajesh Kumar Sharma** in the role picker, open the seeded bypass case from the applicant dashboard or search for **DHARA-MP-2026-000001** on **Track**. The report opens directly. Switch to the officer assigned to the current stage to open the same case from **Assigned Applications**. Refresh either detail page to confirm persistence. The application form is available for separate draft and submission demonstrations. Set `VITE_USE_MOCK_APPLICATIONS=true` in `frontend/.env.local` for the old standalone mock application flow.

To verify the seeded case in PostgreSQL, run:

```bash
docker compose exec db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT id, case_number, status FROM dhara.applications WHERE id=1;" -c "SELECT action, actor_id, created_at FROM dhara.application_history WHERE application_id=1 ORDER BY created_at, id;"'
```

Run `DHARA_RUN_DB_TESTS=true ./mvnw verify` against an **isolated PostgreSQL/PostGIS database**. The tests write and mutate fixture drafts and should never target the existing development database. Run `npm run build` to verify the frontend. Swagger is available at `/swagger-ui.html`.

Phase 4 can use the stable application ID and the `project_initiation` stage key. The persistent report shows application intake and history. Documents, GIS processing, statutory stages, compliance gates, deposits, notices, compensation, and other future records are separate from Phase 3.

## Backend Phase 4

Phase 4 adds persistent orchestration to the same submitted application. It is a fictional demonstration workflow and has no legal validation. The stage ordering, gate placement and acquisition-cost deposit prerequisite came from `frontend/src/mock/stages.js`, `frontend/src/mock/complianceGates.js` and the existing demo services.

### Transition matrix

Approval completes the current stage and activates its immediate successor. The final approval completes the workflow. Rejection is available at any active stage, requires remarks, preserves the Phase 3 application as `SUBMITTED`, and terminates the workflow. Completed and rejected workflows cannot reopen. Stage assignments drive the demonstration work queue and review controls.

| Order | Stage key | Frontend stage | Prerequisite to leave stage |
|---:|---|---|---|
| 1 | `project_initiation` | Project Initiation | Officer approval |
| 2 | `land_identification` | Land Identification & Survey | Officer approval |
| 3 | `sia_public_hearing` | SIA & Public Hearing | `s41_3` when the case is marked as scheduled-area for the demo |
| 4 | `statutory_notifications` | Statutory Notifications | Officer approval |
| 5 | `objections_hearing` | Objections & Hearing | Officer approval |
| 6 | `declaration_measurement` | Declaration & Measurement | Complete any required simulated deposit and clear `s19_2` |
| 7 | `enquiry_valuation` | Enquiry & Valuation | Officer approval |
| 8 | `award_compensation` | Award & Compensation | Officer approval |
| 9 | `payment` | Payment Disbursement | Officer approval |
| 10 | `rr_implementation` | R&R Implementation | Officer approval |
| 11 | `possession_execution` | Possession & Project Execution | Clear `s38` and approve completion |

| Gate | Required stage | Checklist and clearance |
|---|---|---|
| `s19_2` · Declaration Publication | Declaration & Measurement | Simulate R&R scheme publication, gazette publication and publication in two local newspapers. A required simulated acquisition-cost deposit must already be complete. |
| `s38` · Possession After Compensation | Possession & Project Execution | Simulate award issuance, the treasury prerequisite and payment of the balance due. This checklist is separate from the simulated acquisition-cost deposit. |
| `s41_3` · Scheduled Area Consultation | SIA & Public Hearing | For applicable cases, simulate Gram Sabha or Panchayat consultation, recommendation and Fifth Schedule compliance. |

Clearance requires the applicable current stage and an explicit fictional checklist attestation. The case's scheduled-area flag is a demonstration input. It makes no claim about an actual geographic designation. The primary bypass example has that flag off. The seeded Dhar case demonstrates the applicable consultation gate.

The primary case has the original demo corridor's **₹12.5 crore (₹125,000,000)** simulated acquisition-cost requirement. Other cases have zero preset requirement, matching the normal mock submission path. A configured requirement can be recorded in one or more positive INR amounts up to the remaining balance. References are case-insensitive and globally unique. The workflow history retains the amount and reference for every simulated deposit. There is no transfer of funds.

### Migrations and architecture

- `V6__create_workflow_tables.sql` adds the fictional scheduled-area flag and creates stage definitions, workflow instances, per-stage records, gate definitions, per-case gates, deposit balances and append-only workflow history.
- `V7__seed_workflow_definitions.sql` seeds the 11 original stage definitions and three gate definitions.
- `V8__initialize_existing_application_workflows.sql` initializes the existing submitted cases and leaves drafts alone. It reuses case ID **1** and reference **DHARA-MP-2026-000001**. Its first stage is active, the other ten stages are pending, deposit balance is zero, and no gate is cleared.
- `V9__assign_demonstration_workflow_teams.sql` adds selectable team representatives, stage defaults, and fills missing assignments on active and pending records. It preserves existing named assignments and completed records.

The `com.dhara.workflow` feature contains controllers, DTOs, JPA entities, repositories, initialization, transition validation and gate services. New workflow initialization participates in the Phase 3 submission transaction. All mutations lock the workflow row, check its version, and write state and history together. Database uniqueness protects workflow initialization, active stage count and deposit references. Duplicate and stale actions cannot advance the workflow twice. The separate application history remains the intake timeline. Workflow history records execution after intake. Server-resolved demonstration actors appear in both timelines, and the actor header supplies no security guarantee.

### APIs and demo walkthrough

| Endpoint | Behavior |
|---|---|
| `GET /api/workflow/stages` | List ordered stage definitions |
| `GET /api/applications/assigned-to-me` | List active work for the selected demonstration officer or team |
| `GET /api/applications/{id}/workflow` | Get the versioned workflow snapshot and pending prerequisites |
| `GET /api/applications/{id}/workflow/stages` | List per-case stage records |
| `GET /api/applications/{id}/gates` | List per-case compliance gates and checklists |
| `GET /api/applications/{id}/deposits` | Get the simulated deposit requirement and balance |
| `GET /api/applications/{id}/workflow/history` | List workflow audit events |
| `POST /api/applications/{id}/advance` | Approve the current stage and advance or finish |
| `POST /api/applications/{id}/reject` | Reject an active workflow with remarks |
| `POST /api/applications/{id}/deposit` | Record a simulated deposit |
| `POST /api/applications/{id}/gates/{code}/satisfy` | Clear an eligible gate with simulated verification |

Use a numeric application ID or case reference. Each POST requires `X-Demo-User-Id` and the latest workflow `version`. Invalid input returns HTTP 400. Missing resources return HTTP 404. Stale versions, duplicate actions, terminal state and unmet prerequisites return HTTP 409.

```bash
curl http://localhost:8080/api/applications/1/workflow
curl -X POST http://localhost:8080/api/applications/1/advance \
  -H 'X-Demo-User-Id: 2' -H 'Content-Type: application/json' -d '{"version":0}'
# Use the version returned by the latest workflow read for each subsequent action.
curl -X POST http://localhost:8080/api/applications/1/deposit \
  -H 'X-Demo-User-Id: 1' -H 'Content-Type: application/json' \
  -d '{"version":5,"amount":125000000,"referenceNumber":"SIM-IND-001"}'
curl -X POST http://localhost:8080/api/applications/1/gates/s19_2/satisfy \
  -H 'X-Demo-User-Id: 2' -H 'Content-Type: application/json' \
  -d '{"version":6,"demoVerified":true,"remarks":"Fictional declaration checklist confirmed."}'
```

Restart Spring Boot against the existing database to apply V6–V9. Use **LRB / Rajesh Kumar Sharma** to open **Applicant Applications**. Then switch to **PIA / Suresh Choudhary**, open the case via **Assigned Applications → Review Application**, enter remarks, and click **Approve and Advance**. Project Initiation completes and the case moves to **LAO / Amit Singh** in the Survey Team queue. Rajesh still sees the application and the updated stage. Public tracking omits officer actions. The owning LRB user can still record the simulated deposit there.

To reach Declaration & Measurement, advance Land Identification & Survey as **Amit Singh**, SIA & Public Hearing as **R&R / Pooja Joshi**, Statutory Notifications as **District / Ramesh Patel**, and Objections & Hearing as **LAO / Priya Mishra**. At Declaration & Measurement use **Check whether this stage can advance** to see the backend prerequisites. Switch to Rajesh to record the simulated deposit, then return to Priya to confirm the checklist, clear the gate, and advance. Workflow history persists across refreshes and backend restarts.

The other team representatives are **District / Anil Tiwari** for Enquiry & Valuation and **State / Kavita Mehta** for Payment Disbursement. All four new people are fictional and use `example.com` addresses. The queue prefers the current stage's active named assignee. When there is no active named assignee, it uses the existing responsible role code. A stage handover moves the case between queues as part of the same workflow transaction. Where consecutive stages share an assignee, the case stays in that user's queue with the new stage. Applications remain visible to their original applicants. Role and assignment checks control UI presentation. The APIs remain unauthenticated and use the header for actor identification and queue filtering.

Use a separate Compose project and an unused `DB_PORT` for repeatable walkthroughs or tests. Start with a fresh disposable volume for each reset, and direct only the test app at that port. The normal development database retains its workflow history. Run `DHARA_RUN_DB_TESTS=true ./mvnw verify` on the disposable PostgreSQL/PostGIS database and `npm run build` in the frontend. Swagger documents the lifecycle at `/swagger-ui.html`.

Future evidence, GIS, publication, rehabilitation and payment services can replace the simulated checks. Phase 4 does not create those records or implement a real approval or payment system.

## Backend Phase 5

The document module adds local evidence files to the existing acquisition workflow. The **Indore Western Bypass Expansion** sample PDFs are fictional, contain a visible demonstration disclaimer, and use the existing case reference **DHARA-MP-2026-000001**. The platform remains an unauthenticated prototype for synthetic information.

### Storage, schema, and document lifecycle

`com.dhara.document` contains controllers, DTOs, JPA entities, repositories, document and requirement services, and the local `FileStorageService` implementation. Flyway V10 creates `document_types`, `documents`, `document_versions`, `document_verifications`, and `stage_document_requirements`. V11 seeds categories and requirements using the existing workflow stages. PostgreSQL holds metadata, checksums and relative keys. The runtime file layout is `<root>/<application-id>/<document-id>/v<version>-<uuid>.<extension>`.

`DOCUMENT_STORAGE_PATH` defaults to `./uploads`, relative to the backend process. Use the same **absolute path** when alternating between an IDE, Maven and the packaged JAR. Leave it outside the frontend public directory and back it up alongside PostgreSQL. The default limits are 10 MB per file and 11 MB per multipart request. They can be changed through `DOCUMENT_MAX_FILE_SIZE` and `DOCUMENT_MAX_REQUEST_SIZE`. The local adapter accepts static PDF, PNG and JPEG. It checks decoded content against file extensions, rejects active PDF features, limits image dimensions and computes SHA-256. Files are served with explicit MIME types and filenames.

Uploads are staged in a temporary file and atomically moved to a server-generated filename. The document transaction registers rollback cleanup for that file. Existing versions are immutable and a failed update leaves their files in place. The DB and filesystem have separate durability guarantees. A process crash during the narrow pre-commit window can leave an unreferenced file. Reconcile storage with metadata before removing orphaned files. Missing files return HTTP 404 and cannot satisfy a requirement. A future cloud adapter can implement `FileStorageService` with immutable object keys and equivalent recovery without changing the application APIs.

Each upload creates a pending verification decision state. Verification or rejection applies to the expected current version and records the selected actor. Rejection requires remarks. A corrected upload records a new version and starts pending verification again. Earlier files and decisions remain available. Document writes lock the application and its workflow before locking the document, so a concurrent upload or verification cannot race a workflow transition's evidence check.

### Bundled demonstration PDFs

With `SPRING_PROFILES_ACTIVE=dev`, startup loads the bundled PDF catalog for application ID 1. The initializer writes missing samples and metadata automatically, reuses existing records, and restores a missing bundled version only when its checksum matches. Existing decisions, user uploads, and workflow progress are preserved. Set `DHARA_DOCUMENTS_PROVISION_DEMO=false` to turn off provisioning in the dev profile. Other profiles do not provision samples.

| Stage | Bundled evidence |
|---|---|
| Project Initiation | Detailed Project Report, Land Acquisition Proposal, Administrative Approval Sample |
| Land Identification & Survey | Preliminary Land Survey Report, Sample Land Ownership Records, Land Parcel Summary |
| SIA & Public Hearing | Social Impact Assessment Report, Public Hearing Minutes Sample |
| Statutory Notifications | Preliminary Notification Draft |
| Objections & Hearing | Objection Hearing Report Sample |
| Declaration & Measurement | Land Measurement Report Sample, Declaration Publication Evidence Sample |
| Enquiry & Valuation | Land Valuation Report Sample |
| Award & Compensation | Compensation Award Draft |
| Payment Disbursement | Simulated Payment Evidence Sample |
| R&R Implementation | Rehabilitation and Resettlement Plan |
| Possession & Project Execution | Possession Report Draft |

The existing form's ownership documents use the land ownership category, cadastral evidence uses Land Parcel Summary, and PIA authorization, environmental clearance and synthetic identity evidence are optional. Future-stage samples start pending. The checklist is for this simulation and has no statutory validation.

### Workflow requirements

Advancement requires the current versions of mandatory evidence to be verified. Missing files, pending reviews and rejected evidence block the applicable transition. Only requirements for the active transition are evaluated. Possession additionally references earlier Award and Payment evidence, so replacing one of those versions can block possession until it is reverified. The officer can review those referenced documents from the current case page.

Applicable gates require verified evidence and their existing gate conditions. The Section 19(2) simulated deposit, explicit gate attestation, and Not Applicable behaviour are preserved. Verification alone does not clear a gate. Verifying a published-notice sample does not represent actual publication. Previous completed stage and gate audit events are preserved when a newer required version is pending.

### Document API

| Method and path | Purpose |
|---|---|
| `GET /api/document-types` | List active categories |
| `GET /api/applications/{id}/documents` | List documents, optionally filtered by `category`, `stage`, or `status` |
| `GET /api/applications/{id}/documents/requirements` | Read current-stage requirements |
| `POST /api/applications/{id}/documents` | Upload a multipart document |
| `GET /api/documents/{id}` | Read document metadata and current decision |
| `GET /api/documents/{id}/preview` and `/download` | Stream the current file inline or as an attachment |
| `GET /api/documents/{id}/versions` and `/{id}/history` | Read version and verification history |
| `POST /api/documents/{id}/versions` | Upload a multipart replacement using `expectedVersionId` |
| `GET /api/documents/{id}/versions/{versionId}/download` | Download an immutable historical version |
| `POST /api/documents/{id}/verify` and `/reject` | Decide on `expectedVersionId` with optional verification remarks or required rejection remarks |

Writes use `X-Demo-User-Id` for actor identification. Unsupported or invalid content yields HTTP 400, oversized uploads yield 413, missing files yield 404, and stale or duplicate decisions yield 409. Swagger includes the multipart schemas and examples.

```bash
curl 'http://localhost:8080/api/applications/DHARA-MP-2026-000001/documents?stage=project_initiation'
curl -H 'X-Demo-User-Id: 1' -F 'file=@evidence.pdf' \
  -F 'documentTypeCode=DETAILED_PROJECT_REPORT' -F 'workflowStageCode=project_initiation' \
  -F 'title=Fictional supporting report' http://localhost:8080/api/applications/2/documents
# Substitute a document ID and current version ID returned by the API.
curl -H 'X-Demo-User-Id: 7' -H 'Content-Type: application/json' \
  -d '{"expectedVersionId":12,"remarks":"Reviewed fictional evidence."}' http://localhost:8080/api/documents/12/verify
```

### Verify in the UI

1. Start PostgreSQL, restart the backend with the dev profile, and start the React frontend. Select **LRB / Rajesh Kumar Sharma**.
2. Open **Indore Western Bypass Expansion** and scroll to **Documents and Evidence**. Preview **Detailed Project Report** and download **Land Acquisition Proposal**.
3. If Project Initiation is active, switch to **PIA / Suresh Choudhary**. Open the case from **Assigned Applications → Review Application**. If the case has progressed, use the officer assigned to the active stage.
4. Preview and verify one pending required document. Check that the prerequisite list updates and **Check whether this stage can advance** reports the remaining required evidence. Verify the other current-stage documents, complete any applicable gate requirements, and use **Approve and Advance**.
5. Switch to Rajesh and confirm the updated document statuses and stage. Refresh and restart with the same storage path. Previously verified documents and their histories remain available.
6. Use a secondary case for rejection, corrected versions, and invalid-file tests. The main demonstration requires no uploads.

Run `DHARA_RUN_DB_TESTS=true ./mvnw verify` with a disposable PostgreSQL/PostGIS database. The Phase 5 integration tests use a separate temporary storage directory. Run `npm run build` in `frontend/`.

## Phase 6 — GIS and land records

The Spring Boot `com.dhara.gis` module owns parcel records, ownership, boundary versions, spatial analysis and survey decisions. Its controllers publish REST and GeoJSON, services coordinate transactions and workflow checks, and the JDBC repository runs spatial queries directly in the existing PostgreSQL/PostGIS service. No extra container or GIS server is required. Start the same Compose database and restart Spring Boot to apply the migrations.

| Migration | Tables and purpose |
|---|---|
| V12 | `land_parcels` and `land_owners` hold fictional cadastral and owner records. `parcel_ownerships` records sole, joint or government shares. `acquisition_boundaries` holds versioned case geometry. `application_land_parcels` records clipped geometry, area, percentage and full or partial impact per boundary version. `gis_verifications` records survey decisions. |
| V13 | Seeds 84 synthetic parcels around Depalpur and the initial boundary for `DHARA-MP-2026-000001`. Calculates its 48 affected parcels, including 20 full and 28 partial acquisitions. |

All polygon geometry uses `MultiPolygon` with EPSG:4326 and longitude–latitude coordinate order. GiST indexes support parcel geometry, active boundaries and parcel intersections. Khasra numbers are unique within each jurisdiction. Synthetic ULPIN values are globally unique and start with `DEMO-`. Parcel metadata includes its jurisdiction, land use, recorded and calculated areas, verification state and owners. Owners contain fictional names and village references. New parcel ownership shares must total 100%.

PostGIS uses a bounding-box filter followed by `ST_Intersects`, `ST_Intersection` and `ST_Covers` to identify and classify affected parcels. It excludes contacts and slivers of at most 0.01 m² and uses the same tolerance to classify negligible unacquired remnants. Geography casts calculate spheroidal areas in square metres. The API also exposes hectares, affected percentages and parcel overlap warnings. Summed parcel impact can count overlapping land more than once. The unique area uses the union of clipped geometries. The fictional 125-hectare proposal has a calculated boundary and unique affected area of **125.089630 ha**. The geometries, ownership and location labels are synthetic and have no cadastral or statutory standing.

### GIS APIs

| Method | Path or suffix | Purpose |
|---|---|---|
| GET | `/api/land-parcels`, `/geojson`, `/search` | List, display or search by Khasra or synthetic ULPIN. List and GeoJSON support `jurisdictionId`, `bbox`, `afterId` and `limit`. |
| GET | `/api/land-parcels/{id}`, `/{id}/owners` | Read parcel details or ownership. |
| POST | `/api/land-parcels` | Create a validated fictional parcel with ownership. |
| GET | `/api/applications/{id}/gis/boundary`, `/boundary/geojson` | Read active boundary or download its GeoJSON with `download=true`. |
| POST, PUT | `/api/applications/{id}/gis/boundary` | Create or replace a boundary with GeoJSON. |
| GET | `/api/applications/{id}/gis/parcels`, `/parcels/geojson`, `/summary`, `/overlaps`, `/history` | Read parcel impact, map layers, areas, overlaps and decisions. Use `nearby=true` on parcel GeoJSON to include neighbouring parcels. |
| POST | `/api/applications/{id}/gis/analyze` | Recalculate intersections for the active pending boundary version. |
| POST | `/api/applications/{id}/gis/import/preview`, `/import` | Preview and save a multipart KML, KMZ or GeoJSON upload. |
| POST | `/api/applications/{id}/gis/verify`, `/reject` | Decide on the active boundary version using the Survey Team demo actor. |

Swagger is available at `/swagger-ui.html`. GIS writes use the same `X-Demo-User-Id` convention as Workflow and Documents. Boundary replacement and decisions require the expected active version where one exists. Each replacement creates a pending version and preserves earlier geometry, intersection results and review decisions. Rejection requires remarks. Verification requires affected parcels with ownership details and remarks when overlaps exist. The existing Land Identification stage requires both its applicable verified Phase 5 evidence and verified GIS before it can advance.

Uploads accept polygon geometry only. Preview validates and analyzes the file without writes. Saving validates it again, calculates parcel intersections and records the source filename and SHA-256. The importer caps uploads at 4 MiB. KMZ permits up to 32 ZIP entries and 12 MiB of decompressed data, with exactly one KML file. It reads in memory and disables XML external resources and DTD processing. The original import binary is not retained.

```bash
case_url=http://localhost:8080/api/applications/DHARA-MP-2026-000001/gis
curl "$case_url/summary"
curl "$case_url/boundary/geojson"
curl "$case_url/parcels/geojson?nearby=true"
curl 'http://localhost:8080/api/land-parcels/search?khasraNumber=116%2F1'
curl 'http://localhost:8080/api/land-parcels/search?ulpin=DEMO-MP-DEP-0016'
curl -H 'X-Demo-User-Id: 7' -F 'file=@fictional-boundary.kml' \
  'http://localhost:8080/api/applications/2/gis/import/preview'
```

The geometry endpoints return raw `application/geo+json` in this shape. Parcel search returns a FeatureCollection within the normal API response's `data` field.

```json
{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"MultiPolygon","coordinates":[[[[75.56,22.85],[75.57,22.85],[75.57,22.86],[75.56,22.85]]]]},"properties":{"khasraNumber":"116/1","ulpin":"DEMO-MP-DEP-0016"}}]}
```

```sql
SELECT PostGIS_Full_Version();

SELECT version, status, ST_SRID(geometry), calculated_area_m2 / 10000 AS hectares
FROM dhara.acquisition_boundaries WHERE application_id = 1 AND active;

SELECT p.khasra_number, p.ulpin, impact.acquisition_type,
       impact.affected_area_m2 / 10000 AS affected_hectares
FROM dhara.application_land_parcels impact
JOIN dhara.acquisition_boundaries b ON b.id = impact.acquisition_boundary_id
JOIN dhara.land_parcels p ON p.id = impact.parcel_id
WHERE b.application_id = 1 AND b.active
ORDER BY p.khasra_number;
```

### Verify in the UI

1. Start PostgreSQL, Spring Boot and React. Select **LRB / Rajesh Kumar Sharma** and open **Indore Western Bypass Expansion**. In **GIS and Land Records**, open **Open Land Map**.
2. Click a parcel to see its Khasra, synthetic ULPIN, area and ownership. Search for `116/1` or `DEMO-MP-DEP-0016` and check that the map zooms to the parcel. Toggle the boundary, affected parcels and nearby parcels layers. The Land Map uses Leaflet with Esri satellite imagery enabled by default. Turn off Satellite imagery to view the geometry on its own.
3. For the workflow walkthrough, use a fresh disposable environment. Once Land Identification is active, select **LAO / Amit Singh** in the Survey Team assignment and open the case from **Assigned Applications → Review Application**. Verify the required evidence and GIS, check the prerequisites and advance to **SIA & Public Hearing**.
4. Switch to Rajesh, reopen the case, refresh, then restart the backend with the same database and document path. Check the active boundary, decision history and workflow stage. Use a secondary case to test imports, rejection and boundary replacement. No manual creation or upload is needed for the primary map.
5. Run `DHARA_RUN_DB_TESTS=true ./mvnw verify` from `backend/` against disposable PostgreSQL/PostGIS, then `npm run build` from `frontend/`.

The demo map and analysis use bounded feature queries. The public parcel API returns at most 500 per page, and analysis caps candidate sets. Larger datasets would require viewport paging, vector tiles and a batch analysis strategy. Satellite imagery and optional OpenStreetMap tiles need internet access. A future government land records adapter could ingest approved datasets with explicit CRS conversion, source provenance, identifier mapping and reconciliation before records enter the parcel register.

## Phase 7 — Notices and gazettes

The notice register lives in the Spring Boot `com.dhara.notice` module. V14 adds `notice_types`, `notice_templates`, `notices`, `notice_versions`, `notice_publications`, `notice_land_parcels`, `notice_documents` and `notice_activity_logs` in the existing `dhara` schema. V15 installs the category catalog, English template versions, and the jurisdiction context view. A per-case workflow lock serializes notice writes with workflow transitions. Clients submit both the expected content version and the notice revision counter. PostgreSQL also enforces unique references, versions and publication channels.

| Workflow stage | Catalog categories and demonstration references |
|---|---|
| Project Initiation | General public notice |
| SIA & Public Hearing | SIA notification (§4), public hearing announcement (§5) |
| Statutory Notifications | Preliminary acquisition notification (§11), objection submission information (§15) |
| Objections & Hearing | Objection hearing announcement (§15) |
| Declaration & Measurement | R&R scheme summary (§18), acquisition declaration (§19) |
| Enquiry & Valuation | Notice to interested persons (§21) |
| Award & Compensation | Compensation award information (§23), R&R award information (§31) |
| Possession & Project Execution | Possession-related communication (§38) |

Templates use named tokens in plain text. The renderer snapshots application and jurisdiction values, the assigned demonstration officer, affected parcel counts, calculated hectares and Khasra numbers. Unknown or unresolved tokens fail validation. Notice versions link to the active set of affected parcels and to Phase 5 supporting document versions from the applicable stage. Landowner identities stay out of the published PDF and public register.

PDFBox generates paginated PDFs with the demonstration disclaimer on every page. The app writes PDFs through the Phase 5 file storage service, with a rollback callback to remove new files if the transaction rolls back. Filesystem writes and database commits are separate operations. A process crash between them can leave an orphan file. Back up the database and `DOCUMENT_STORAGE_PATH` together. The English template renderer uses PDF standard fonts. Characters outside the supported glyph set appear as question marks in PDFs.

Drafts can be submitted, approved or rejected. Rejection needs remarks, and revising a draft or rejected notice creates an immutable content version. Publishing an approved notice creates separate simulation records for the selected channels and preserves a published PDF with references and dates. A published correction starts a separate draft linked to the original, which stays visible until its approved replacement is published. Withdrawal requires remarks and preserves publication history. The internal channels are `DEMO_GAZETTE`, `DHARA_PUBLIC_PORTAL`, `DEMO_LOCAL_NOTICE_BOARD` and `DEMO_NEWSPAPER_RECORD`. These records have no legal effect and trigger no external publication or messaging.

Publication dates follow the Asia/Kolkata calendar. The effective date may start on or after publication, an applicable objection deadline must follow the effective date or fall on the same day, and an applicable hearing must fall on or after the effective date and deadline. Preliminary and objection submission notices default to a configurable 30-day demonstration period. Deadline statuses update on read, with seven days or fewer treated as due soon. Configurable workflow waiting days default to zero in the seed catalog. The status and expiry of a notice never advance the workflow automatically.

The preliminary notification requires effective gazette, public portal and newspaper simulation records. The Declaration Publication gate (`s19_2`) also requires the relevant declaration and R&R scheme records. The acquisition-cost deposit, Phase 5 document verification and officer's checklist confirmation remain required. Withdrawn or superseded records no longer count as current publication evidence. Completed workflow history is preserved.

With the dev profile enabled, the initializer creates 11 notices for `DHARA-MP-2026-000001` and a general public notice on the secondary Dewas case. Future-stage records remain drafts. If Statutory Notifications is active when first provisioned, the primary preliminary notice starts pending review. The secondary sample can be published at its active Project Initiation stage. Provisioning checks a stable per-case seed key and preserves existing notices, user edits and workflow progress. Use `dhara.notices.provision-demo=false` to disable these samples.

### Notice APIs

| Method | Path | Use |
|---|---|---|
| GET | `/api/notice-types`, `/api/notice-templates` | Read catalog and template versions |
| GET, POST | `/api/applications/{case}/notices` | List or create case notices |
| POST | `/api/applications/{case}/notices/generate` | Render a template and save a draft PDF |
| GET, PUT | `/api/notices/{id}` | Read a notice or submit a revision |
| POST | `/api/notices/{id}/submit-review`, `/approve`, `/reject`, `/publish`, `/withdraw` | Apply lifecycle actions |
| GET | `/api/notices/{id}/publications`, `/versions`, `/history`, `/associations` | Read evidence and history |
| GET | `/api/notices/{id}/preview`, `/download`, `/versions/{version}/download` | Stream current or historical PDF |
| GET | `/api/public/notices`, `/{reference}`, `/{reference}/preview`, `/{reference}/download` | Read currently eligible public notices and PDFs |
| GET | `/api/applications/{case}/notices/deadlines`, `/api/notices/upcoming-deadlines` | Read upcoming scheduled responses and hearings |

The public list supports search by project, case or notice reference, plus category, state, district, publication dates, deadline status and pagination. Writes identify the actor with `X-Demo-User-Id`, which is a simulation convention without authentication. Swagger documents request bodies and filters at `/swagger-ui.html`.

```bash
curl 'http://localhost:8080/api/applications/DHARA-MP-2026-000001/notices'
curl 'http://localhost:8080/api/public/notices?search=DHARA-MP-2026-000002&district=Dewas&page=0&size=10'
curl -H 'X-Demo-User-Id: 3' -H 'Content-Type: application/json' \
  -d '{"typeCode":"PRELIMINARY_ACQUISITION_NOTIFICATION"}' \
  http://localhost:8080/api/applications/DHARA-MP-2026-000001/notices/generate
# Use the current ID, content version and revision from the register.
curl -H 'X-Demo-User-Id: 3' -H 'Content-Type: application/json' \
  -d '{"expectedVersion":1,"revision":2,"channels":["DEMO_GAZETTE","DHARA_PUBLIC_PORTAL","DEMO_NEWSPAPER_RECORD"]}' \
  http://localhost:8080/api/notices/NOTICE_ID/publish
```

### Verify the Phase 7 walkthrough

1. Start the existing PostgreSQL instance, Spring Boot with the dev profile, and React. Select **LRB / Rajesh Kumar Sharma** and open **Indore Western Bypass Expansion → Notices and Gazettes**. Preview and download one pre-created PDF. Open its details to inspect associated parcels and supporting evidence.
2. In a disposable environment with Statutory Notifications active, select **District Administration / Ramesh Patel** and open the case from **Assigned Applications → Review Application**. Open **Preliminary Acquisition Notification → Review notice details**. Submit if it is a draft, approve, then select **Record simulated publication** and confirm the channels. Review the generated reference and deadline.
3. Open **Notifications**, search for the case reference and preview or download the published PDF. Return to the assigned case and verify any remaining Phase 5 document evidence. Use **Approve and Advance** once the workflow checklist is clear.
4. Switch back to the applicant, refresh and reopen the case. Restart Spring Boot with the same database and filesystem path. Confirm that the version, PDF and publication history remain available. Use a secondary case for rejection, corrections and withdrawal.
5. Run `DHARA_RUN_DB_TESTS=true ./mvnw verify` against disposable PostgreSQL/PostGIS and `npm run build` from `frontend/`.

A future official-publication adapter would need authorized gateway access, independent compliance review, official provenance and reconciliation before any external delivery. Phase 7 records use synthetic references and treat the newspaper channel as a single simulation category. The existing manual declaration checklist still records the broader demonstration requirements.

## Phase 8 — Grievances and objections

Spring Boot's `com.dhara.grievance` module owns registration, queues, hearings, responses, decisions, deadlines, escalation and evidence links. V16 creates `grievance_categories`, `grievance_landowner_users`, `grievances`, `grievance_assignments`, `grievance_documents`, `grievance_hearings`, `grievance_responses`, `grievance_resolutions`, `grievance_escalations` and `grievance_activity_logs` in the existing `dhara` schema. V17 adds the Citizen role, five identities linked to existing Phase 6 owners, and the category catalog. PostgreSQL identity sequences generate stable `DHARA-GRV-YYYY-NNNNNN`, `DHARA-OBJ-YYYY-NNNNNN` and `DHARA-HRG-YYYY-NNNNNN` references. A case workflow lock serializes changes with workflow advancement. Each mutation checks the expected grievance version and commits its history in the same transaction.

| Category code | Initial officer role | Default priority |
|---|---|---|
| `LAND_OWNERSHIP_DISPUTE`, `LAND_MEASUREMENT_DISPUTE`, `ACQUISITION_BOUNDARY_OBJECTION` | LAO | High |
| `AGRICULTURAL_ACCESS_CONCERN`, `PROCEDURAL_GRIEVANCE` | LAO | Medium |
| `NOTICE_RELATED_GRIEVANCE` | District | Medium |
| `COMPENSATION_DISPUTE`, `ENVIRONMENTAL_CONCERN` | District | High |
| `REHABILITATION_GRIEVANCE` | R&R | Medium |
| `PAYMENT_GRIEVANCE` | State | High |
| `OTHER` | District | Low |

Formal acquisition objections route to an LAO. Automatic assignment prefers a matching active workflow assignee within the case jurisdiction chain, then the closest eligible officer in that chain. A grievance can remain unassigned when no match exists. Qualified demo officers can manually assign, reassign or escalate to an active reviewer. Escalation transfers the queue assignment and records the previous officer. The database permits one escalation to the same officer per review cycle. Escalation is manual.

Registration creates a **Submitted** record. Officers acknowledge, investigate, request information, schedule or reschedule hearings, record outcomes and issue reasoned decisions. A citizen clarification returns an information request to review. Hearing reschedules preserve the old entry and create a new record. Completion needs a recorded outcome on or after the scheduled India calendar date. Escalation is recorded separately from the status. Reopening needs justification and starts a new review cycle with the previous hearing and decision history intact. Corrective actions are follow-up notes. Resolving a grievance leaves land records, GIS boundaries and compensation values unchanged.

Acknowledgement defaults to two days, initial response to five, seven or ten days depending on category, and resolution to 30 days. Deadlines use Asia/Kolkata and an injectable clock. The earliest outstanding target drives the status, with due soon covering the next two days. `dhara.grievances.acknowledgement-days` and `dhara.grievances.resolution-days` configure the common targets.

### Evidence, parcels and formal objections

- Evidence reuses Phase 5 PDF, PNG and JPEG content validation, limits, checksums and local file storage. A grievance can link the exact version of an application document or upload evidence stored with grievance metadata. Grievance uploads remain separate from workflow evidence requirements. A rollback callback cleans up newly uploaded files. Process interruption between file write and database commit can still leave orphan files. The demonstration fixtures reuse the existing fictional Land Parcel Summary PDF.
- Parcel links store the relevant Phase 6 parcel, owner when matched, boundary version and affected area at filing. The **View Land Parcel** link opens the existing Leaflet and satellite Land Map at that parcel.
- An objection requires an effective Phase 7 public portal notice with a configured objection deadline on the same case. The register snapshots the notice version, deadline and whether the submission was late. Late records are retained for review. Withdrawal or supersession of the notice flags linked open objections while preserving their original references.
- The **Objections & Hearing** stage requires an effective preliminary notice, the end of the configured response window, and a recorded decision plus completed hearing for each applicable formal objection. Recorded complainant withdrawal is the hearing exception. Existing verified hearing-report evidence is still required. General grievances do not block the workflow. Officers still advance the case from the existing workflow panel.

### Demonstration records

The dev initializer runs after Phase 5 and Phase 7. It uses stable per-case seed keys and preserves edits, decisions and workflow progress. Disable it with `dhara.grievances.provision-demo=false`. The five selectable citizens are **Meera Solanki, Harish Parmar, Savitri Pawar, Vijay Rathore and Nirmala Chouhan**. They are the same fictional owner identities from the Depalpur GIS data.

The primary case has ten incidents covering measurement, joint ownership, acquisition boundary, notice clarification, farm access, rehabilitation, valuation, overdue irrigation access, a completed information request, and escalated drainage review. The initial hearing is a general grievance hearing. The boundary concern is a general grievance unless a suitable notice is already effective and the case is within the applicable workflow stage when the fixture is first provisioned. The initial development case has no effective preliminary notice, so its seeded records do not claim any completed formal objection hearings.

### Grievance APIs

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/grievance-categories`, `/api/grievance-officers` | Catalog and officer chooser |
| POST | `/api/grievances` | Register a grievance or formal objection |
| GET | `/api/grievances/{id}`, `/my`, `/assigned-to-me`, `/overdue` | Open a record or query a paginated queue |
| GET | `/api/applications/{case}/grievances`, `/summary`, `/eligible-notices` | Case register, metrics and notice options |
| POST | `/api/grievances/{id}/acknowledge`, `/assign`, `/reassign`, `/start-review`, `/request-information` | Acknowledge, assign or investigate |
| GET, POST | `/api/grievances/{id}/documents`, `/hearings`, `/responses` | List or add evidence, hearings and responses |
| POST | `/api/grievances/{id}/documents/link` | Link an existing application document version |
| GET | `/api/grievances/{id}/documents/{evidence}/preview`, `/download` | Stream evidence from Phase 5 storage |
| POST | `/api/grievance-hearings/{id}/reschedule`, `/complete`, `/cancel` | Record hearing actions |
| POST | `/api/grievances/{id}/resolve`, `/reject`, `/reopen`, `/close`, `/escalate` | Decisions and escalation |
| GET | `/api/grievances/{id}/history`, `/escalations` | Officer audit information |
| GET | `/api/public/grievances/track/{reference}` | Reference, status, submission date and latest update |

Queues support reference/project/title/parcel search, category, type, priority, officer, jurisdiction, case, date range, deadline status, sorting and pagination. Swagger documents the request fields and demonstration actor header at `/swagger-ui.html`.

```bash
curl 'http://localhost:8080/api/applications/DHARA-MP-2026-000001/grievances/summary'
curl -H 'X-Demo-User-Id: 13' 'http://localhost:8080/api/grievances/my?size=10'
# Replace the example with the generated reference in My grievances.
curl 'http://localhost:8080/api/public/grievances/track/DHARA-GRV-2026-000001'
curl -H 'Content-Type: application/json' -H 'X-Demo-User-Id: 13' \
  -d '{"applicationReference":"DHARA-MP-2026-000001","categoryCode":"LAND_MEASUREMENT_DISPUTE","type":"GENERAL_GRIEVANCE","title":"Fictional field measurement","description":"Please review the recorded synthetic area.","requestedResolution":"Provide a written demonstration response."}' \
  http://localhost:8080/api/grievances
```

### Verify in the UI

1. Start the existing PostgreSQL service, Spring Boot with the dev profile and React. Select **Citizen / Meera Solanki** and open **My grievances → Incorrect measurement at the service-road edge**.
2. Inspect the case and Khasra details, choose **View Land Parcel** and **Preview evidence**. Use **Track public status → Track status** to verify the minimum public status. The reference is prefilled from the details page.
3. For the full workflow rehearsal in a disposable environment, select **LAO / Amit Singh**, open **Grievances → Assigned to me**, open the same reference and choose **Start review**. Record an officer response, schedule a demonstration hearing, record its outcome on or after the selected date, and confirm a reasoned resolution.
4. Switch to Meera and verify the hearing, response and decision. Open the case report's **Grievances and Objections** summary, refresh, then restart Spring Boot with the same database and evidence path. Use a secondary case for rejection, reopening, reassignment and escalation tests.
5. For the formal workflow check, use an isolated case at **Objections & Hearing** with a published preliminary notice. Verify the configured window, hearing and decision prerequisites and the existing verified hearing report. Run `DHARA_RUN_DB_TESTS=true ./mvnw verify` against disposable PostgreSQL/PostGIS and `npm run build` in `frontend/`.

This is an unauthenticated demonstration. User selection and the actor header are identity conventions for the simulation. Public tracking has a separate minimal projection, and evidence and staff queues are intended for a private demonstration environment with fictional records. A future deployment with real grievances would require authentic identity and access controls, evidence retention and audit controls, and an approved integration with official grievance systems.

## Phase 9 — Compensation and rehabilitation

The Spring Boot modular monolith contains `com.dhara.compensation` and `com.dhara.rehabilitation` with controller, DTO and service packages. V18 adds valuation rates, versioned calculation rules, land and asset valuations, awards and parcel items, beneficiary allocations, simulated payments, affected families, benefit schemes, entitlements, deliveries, audit history and stored report references. V19 seeds the fictional Madhya Pradesh rate catalog, two configurable demonstration rules and nine rehabilitation schemes. Existing DDL validation and PostgreSQL/PostGIS remain in use.

### Valuation, awards and simulated funds

- Use Phase 6 affected square metres divided by 10,000 for the compensable area. Recorded parcel area and measured whole parcel area remain available independently. The rate lookup uses land use, effective dates and the nearest configured jurisdiction in the parcel's ancestry. New rate rows and rule versions are configured through the catalog, and the existing valuation retains the rate and multiplier it used.
- Calculations use Java `BigDecimal` and PostgreSQL `NUMERIC`. Round base land value, adjusted land, each asset total, solatium and the additional amount to two INR decimals with HALF_UP. Sum the rounded adjusted land, assets, solatium and additional components for the final liability. The default synthetic rural rule applies a 1.5 multiplier, 100% solatium to adjusted land plus recorded assets, and a separate flat 12% of base land value. The standard comparison rule uses a 1.0 multiplier, 50% solatium on adjusted land and 8% additional on adjusted land. Neither rule models a legally prescribed rate or time period.
- Assets include structures, trees, crops, irrigation and wells, with quantity, unit value, optional evidence version and actor. Verifying a valuation also reviews its recorded assets. Corrections create a new valuation row and retain the previous parcels, rates and assets in history.
- An award moves from Draft to Pending review to Approved or Rejected. Submission and approval check the current GIS boundary, reviewed valuations and reconciliation. Award items store calculation and ownership snapshots. The default rule allocates each parcel by verified ownership shares. The comparison rule allocates equal shares. Both require ownership totals of 100%. Allocations use cumulative rounding in stable owner-ID order so the final share absorbs the rounding difference without losing a paisa.
- A formal award replacement keeps the prior award available until the replacement is approved. The replacement credits successful payments for the matching parcel and owner, carries holds forward, and preserves historical payment rows and PDFs. Resolve pending payment attempts before approving the replacement. The system rejects any correction that fails to cover a prior payment.
- Payment initiation reserves the lesser of unreserved beneficiary balance and unreserved acquisition funds, under the case workflow lock. Repeating the same allocation and idempotency key returns the first attempt if amount and method match. Simulation processing records success, failure or cancellation and preserves attempts. Failed payments release the reservation, and a retry creates a separate linked attempt. Approval can raise the prospective deposit target to the approved liability when the previous target would leave a shortfall. It preserves deposits already received and records the target change. The project cost remains separate. Rehabilitation delivery amounts are tracked separately from the acquisition deposit and compensation ledger.
- A linked Phase 8 issue can inform an explicit hold on the relevant allocation. A grievance on another parcel does not stop payment of unrelated allocations. Resolution of a grievance leaves approved amounts intact. Corrections go through revised valuations and awards.

### Rehabilitation, evidence and PDFs

Fictional affected families can be linked to an owner or recorded as tenant, displaced or livelihood-affected households. The catalog includes housing, relocation, transport, subsistence, livelihood, employment, annuity, site allocation and other assistance. Entitlements keep a family eligibility assessment, approved amount or quantity, and the delivery history. Delivery idempotency keys prevent duplicate records, and each delivery must fit within the remaining approved benefit. Approvals and delivery are available during the applicable R&R workflow stage. The existing case document upload panel handles evidence, and the benefit delivery can link an exact version from the same case.

The PDF renderer and Phase 5 file storage generate eight demonstration document types. Awards and successful payment receipts are stored with immutable file keys. Land valuation, asset summary, calculation statement, beneficiary statement, entitlement statement and implementation report are rendered from their corresponding records. Each page carries the financial demonstration disclaimer. Filesystem rollback cleanup removes newly written files when the database transaction rolls back. A process crash can still leave orphan files. Back up PostgreSQL and the document directory together.

### Workflow and demonstration fixtures

Enquiry & Valuation checks verified active GIS, complete ownership, and reviewed valuations and assets. Award & Compensation checks for a reconciled approved award. Payment Disbursement checks the deposit and settled compensation ledger. R&R Implementation checks eligibility assessment, approvals and recorded delivery. The possession gate also checks the actual simulated deposit and disbursement records. Existing document verification, notice, objection, gate confirmation and officer work queue rules remain in use. The workflow action panel remains responsible for advancement.

The development initializer runs after prior fixtures and can be disabled using `dhara.financial.provision-demo=false`. It seeds the primary case's current parcel valuations, draft award, matching allocation previews and the 72-family assessment and benefit plan. It preserves the primary workflow and financial decisions. Separate new training cases begin at pre-positioned fictional milestones and use distinct synthetic Phase 6 parcels.

| Training case | Stage and demonstration actor |
|---|---|
| `DHARA-MP-DEMO-2026-900001` · Depalpur Service Road Valuation | Enquiry & Valuation · District / Anil Tiwari |
| `DHARA-MP-DEMO-2026-900002` · Depalpur Junction Award Review | Award & Compensation · District / Ramesh Patel |
| `DHARA-MP-DEMO-2026-900003` · Depalpur Access Disbursement | Payment Disbursement · State / Kavita Mehta |
| `DHARA-MP-DEMO-2026-900004` · Depalpur Farm Access Rehabilitation | R&R Implementation · R&R Auth / Pooja Joshi |

### Financial APIs

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/valuation-rates`, `/api/compensation-rules` | Read effective catalog data and rule versions |
| GET, POST | `/api/applications/{case}/valuations`, `/valuations/calculate` | Read or calculate current valuations, including formal corrections |
| GET, POST | `/api/valuations/{id}`, `/assets`, `/verify`, `/reject`, `/report`, `/assets/report` | View parcel and asset valuations, apply review decisions and open PDFs |
| POST, GET | `/api/applications/{case}/compensation/calculate`, `/calculation-statement`, `/summary`, `/history`, `/grievances`, `/payments` | Preview calculation, view summaries, audit, grievances and simulated transactions |
| GET, POST | `/api/applications/{case}/awards`, `/awards/generate` | List or generate case awards |
| GET, POST | `/api/awards/{id}`, `/submit-review`, `/approve`, `/reject`, `/revise`, `/preview`, `/download`, `/beneficiaries` | Award lifecycle, PDFs and allocation reconciliation |
| GET, POST | `/api/compensation/beneficiaries/{id}`, `/my`, `/{id}/hold`, `/{id}/release-hold`, `/{id}/statement`, `/{id}/payments` | Beneficiary detail, selected citizen allocations, holds, statements and payment initiation |
| POST, GET | `/api/compensation/payments/{id}/process`, `/retry`, `/receipt` | Record simulation outcomes, retry and retrieve receipts |
| GET, POST | `/api/applications/{case}/affected-families`, `/affected-families/my`, `/api/affected-families/{id}`, `/assess`, `/entitlements` | Household records, assessments and benefit assignment |
| GET, POST | `/api/rehabilitation/schemes`, `/entitlements/{id}/approve`, `/reject`, `/deliveries`, `/statement` | Catalog, approval, delivery and statements |
| GET | `/api/applications/{case}/rehabilitation/summary`, `/report` | Rehabilitation accounting and implementation report |

Writes use the caller-supplied `X-Demo-User-Id` and the current version where applicable. Swagger documents these simulation contracts at `/swagger-ui.html`.

```bash
curl 'http://localhost:8080/api/applications/DHARA-MP-2026-000001/compensation/summary'
curl 'http://localhost:8080/api/applications/DHARA-MP-DEMO-2026-900002/awards'
# Use the beneficiary ID obtained from the active training award.
curl -H 'X-Demo-User-Id: 12' -H 'Content-Type: application/json' \
  -d '{"amount":100.01,"method":"DEMO_TREASURY_TRANSFER","idempotencyKey":"demo-unique-attempt"}' \
  'http://localhost:8080/api/compensation/beneficiaries/BENEFICIARY_ID/payments'
```

### Verify in the UI

1. Select **District / Anil Tiwari**. Open the assigned **Depalpur Service Road Valuation** case, then **Open financial workspace → Valuations**. Open a Khasra, check the affected area, assets and rate, preview the PDF, and verify one pending valuation. The workflow checklist shows the updated count.
2. Select **District / Ramesh Patel** and open **Depalpur Junction Award Review**. In **Awards**, inspect the parcel calculation and the joint ownership rows. Approve the pending award and open its PDF.
3. Select **State / Kavita Mehta** and open **Depalpur Access Disbursement**. On **Payments**, choose **Harish Parmar**, inspect the outstanding allocation, initiate a small simulated payment, process it as successful and download its receipt. For failure and retry tests, use only a disposable environment.
4. Select **Citizen / Harish Parmar** and open **My compensation and rehabilitation** from the citizen dashboard. The approved allocations and receipts for the owner are listed. Related cases link to parcel breakdowns and household entitlements.
5. Select **R&R Auth / Pooja Joshi**, open **Depalpur Farm Access Rehabilitation** and choose **Vijay Rathore → Relocation assistance**. Approve the eligible benefit and record a partial monetary delivery. Optional evidence can be uploaded on the case and linked by its version.
6. Switch to **LRB / Rajesh Kumar Sharma**, open the training case report and inspect **Compensation and Rehabilitation**. Refresh and restart Spring Boot with the same database and document directory. Run the Maven regression suite against isolated PostgreSQL/PostGIS and build the React frontend.

Phase 9 uses synthetic gross awards and a single case-level simulation funding pool, with no actual bank details, banking messages or transfers. The repository has no authentication or access control for real beneficiary data. A future production integration would need verified identity and access controls, authorized treasury or banking connectivity, reconciliation against independently sourced statements, and independent legal review before any live disbursement.
