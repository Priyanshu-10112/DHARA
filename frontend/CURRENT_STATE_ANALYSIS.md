# DHARA — Current State Analysis
> **Date:** 2026-09-05  
> **Purpose:** Complete snapshot of every page, route, component, data flow, and identified inconsistency. Read this, then decide what to fix/build.

---

## 1. Route Map (App.jsx)

| Route | Component | Lazy? | Status |
|---|---|---|---|
| `/` | Home | No | ✅ Working |
| `/about` | About | No | ✅ Working |
| `/help` | Help | No | ✅ Working |
| `/contact` | Contact | No | ✅ Working |
| `/login` | Login | No | ✅ Working |
| `/register` | Register | No | ⚠️ Non-functional (form does nothing) |
| `/map` | MapView | Yes | ✅ Working |
| `/apply` | ApplyAcquisition | Yes | ✅ Working |
| `/track` | TrackList | No | ✅ Working |
| `/track/:id` | TrackApplication | Yes | ✅ Working (but back link broken) |
| `/officer/cases/:id` | CaseDetail | Yes | ✅ Working (but back link broken) |
| `/dashboard/lrb` | LRBDashboard | Yes | ✅ Working |
| `/dashboard/lao` | LAODashboard | Yes | ✅ Working |
| `/dashboard/district` | DistrictDashboard | Yes | ✅ Working |
| `/dashboard/state` | StateDashboard | Yes | ✅ Working |
| `/dashboard/central` | CentralDashboard | Yes | ✅ Working |
| `/dashboard/rr` | RRDashboard | Yes | ✅ Working |
| `/dashboard/pia` | PIADashboard | Yes | ✅ Working |
| `/dashboard/policy` | PolicyDashboard | Yes | ✅ Working |
| `*` | NotFound | No | ✅ Working |

### Missing Routes (Navbar links to these, but they don't exist)
| Dead Link | Where Referenced | Impact |
|---|---|---|
| `/dashboard` | Navbar (line 85, 179), Footer (line 9) | Citizen dashboard link — 404 |
| `/officer` | Navbar (line 89, 184) | Officer panel link — 404 |
| `/admin` | Navbar (line 92, 187) | Admin panel link — 404 |

### Orphan Pages (code exists, no route)
| File | Purpose | Notes |
|---|---|---|
| `src/pages/Citizen/Dashboard.jsx` | Citizen dashboard (my applications, stats) | Never imported in App.jsx |
| `src/pages/Officer/OfficerDashboard.jsx` | Officer case queue (filter by stage) | Never imported in App.jsx |
| `src/pages/Admin/AdminDashboard.jsx` | Admin analytics (charts, KPIs) | Never imported in App.jsx |

---

## 2. Auth Flow

### Login (src/pages/Auth/Login.jsx)
- **8 stakeholder roles** shown in 4×2 grid: LRB, LAO, District, State, Central, R&R Auth, PIA, Policy
- Default selected: `'lrb'` (Arjun Mehta)
- `handleLogin`: finds MOCK_USERS by role → `localStorage.setItem('user', JSON.stringify(mock))` → `navigate(ROLE_DASHBOARD[role])` → `window.location.reload()`
- No credentials, no password, no validation — pure role picker

### Logout (Navbar.jsx line 118)
- **CRITICAL BUG**: Logout button is `<Link to="/login">` — does NOT clear `localStorage`
- Result: Refreshing the page or navigating to `/login` keeps the old user data in localStorage
- This is why "Priya Sharma" (or whoever last logged in) persists across page reloads

### Registration (src/pages/Auth/Register.jsx)
- Form fields: Full Name, Phone/Email, Password, Role (dropdown)
- **Non-functional**: `handleSubmit` just does `navigate('/login')` — form data is never captured
- Role dropdown options are **inconsistent** with Login: shows "PIA, Affected Person, LAO, Collector" instead of the 8-role system

### User State Propagation
- `Layout()` in App.jsx reads `JSON.parse(localStorage.getItem('user') || '{}')` on every render
- Passes `user` to `<Navbar user={user} />`
- Navbar checks `user?.role` for conditional nav links

---

## 3. Role System Mismatch

### What exists (mock/users.js)
8 roles: `lrb`, `lao`, `district`, `state`, `central`, `rr`, `pia`, `policy`

### What Navbar checks for
```js
user?.role === 'citizen'   // → Apply, Dashboard links  → DEAD: no user has this role
user?.role === 'officer'   // → Officer Panel link       → DEAD: no user has this role
user?.role === 'admin'     // → Admin Panel link         → DEAD: no user has this role
```
**Result:** The conditional nav links (Apply, Dashboard, Officer Panel, Admin Panel) never appear for any logged-in user.

### What applicationService.js checks for
```js
if (user.role === 'citizen') { return _apps.filter(a => a.phone === user.phone); }
return _apps; // officer/admin sees all
```
**Result:** No user is ever `'citizen'`, so `getMyApplications()` always returns ALL applications.

### What AdminDashboard checks for
```js
MOCK_USERS.filter(u => u.role === 'officer').length  // → always 0
```
**Result:** "Active Officers" count is always 0.

---

## 4. Navigation Dead Links

### Navbar dead links
| Link Text | `to=` | Destination | Problem |
|---|---|---|---|
| Dashboard (citizen) | `/dashboard` | 404 | No such route |
| Officer Panel | `/officer` | 404 | No such route |
| Admin Panel | `/admin` | 404 | No such route |

### Footer dead links
| Link Text | `to=` | Problem |
|---|---|---|
| Dashboard | `/dashboard` | No such route |
| Checklist (SRS) | `/docs/DEV_CHECKLIST.md` | File doesn't exist in public/ |
| Contact Us (in Support) | `#` | Placeholder |

### Broken back-navigation links inside pages
| Page | Link | `to=` | Problem |
|---|---|---|---|
| TrackApplication.jsx | "← Back to Dashboard" | `/dashboard` | No such route |
| CaseDetail.jsx | "← Back to Officer Panel" | `/officer` | No such route |

---

## 5. Styling Inconsistencies

### Custom theme (defined in index.css)
- Navy: `#0B2545` → `text-navy`, `bg-navy`
- Saffron: `#FF9933` → `text-saffron`, `bg-saffron`
- Green: `#138808` → `text-green`, `bg-green`
- Custom utilities: `btn-gov-primary`, `btn-gov-saffron`, `btn-gov-outline`, `card-gov`, `glass`, `gradient-navy`

### brand-* classes (semantic tokens in index.css)
- `brand-500`/`brand-600` both map to `#0B2545` (same as navy)
- `brand-700` maps to `#13315C` (same as navy-light)
- So `brand-*` works visually but is inconsistent naming

### Files using `brand-*` instead of theme tokens
| File | Classes Used |
|---|---|
| ApplyAcquisition.jsx | `brand-600`, `brand-50`, `brand-700`, `brand-100`, `brand-200` |
| TrackApplication.jsx | `brand-600`, `brand-500` |
| TrackList.jsx | `brand-600`, `brand-500` |
| CaseDetail.jsx | `brand-600` |
| Stepper.jsx | `brand-100`, `brand-500`, `brand-700`, `brand-200` |
| NotFound.jsx | `brand-600`, `brand-700` |

### Files using correct theme tokens
| File | Classes Used |
|---|---|
| Home.jsx | `navy`, `saffron`, `green`, `btn-gov-*`, `card-gov` |
| About.jsx | `navy`, `saffron`, `green`, `btn-gov-*`, `card-gov` |
| Help.jsx | `navy`, `saffron`, `green`, `btn-gov-*`, `card-gov` |
| Contact.jsx | `navy`, `saffron`, `green`, `btn-gov-*`, `card-gov` |
| Login.jsx | `navy`, `saffron`, `btn-gov-*` |
| All 8 dashboards | Mostly correct (`navy`, `saffron`, `green`) |

---

## 6. Data Architecture

### Mock Users (mock/users.js)
8 users, one per role. Fields: id, name, role, fullRole, org, phone, email, state, district.

### Mock Applications (mock/applications.js)
6 demo projects across MP (3), KA (1), MH (1), RJ (1).
Fields: id, state, district, tehsil, village, khasraNo, khataNo, applicantName, fatherName, aadhaar, phone, email, projectName, projectType, landAreaAcres, previousOwner, currentStage, stageIndex, appliedAt, updatedAt, assignedOfficer.
All `assignedOfficer: 'user-officer-1'` — doesn't match any mock user ID.

### Mock Stages (mock/stages.js)
11 stages from LARR Act 2013: project_initiation → possession_execution.
Fields: index, key, label, description, owner, deadlineHours.

### Application Service (services/applicationService.js)
- `USE_MOCK` flag (default true, controlled by `VITE_USE_MOCK` env)
- In-memory `_apps` array initialized from MOCK_APPLICATIONS
- Functions: getMyApplications, getApplication, createApplication, advanceApplication, rejectApplication
- **Bug**: getMyApplications filters by `user.role === 'citizen'` — always returns all apps since no user is 'citizen'

### Geographic Data (mock/states.js)
- `STATES`: 31 states/UTs with code, name, center [lng,lat]
- `DISTRICTS`: 197 cities across all 31 states (4-8 per state)
- `INDIA_BOUNDS`: [[68.7, 7.0], [97.4, 37.0]]

### Parcel Data
- **Bhopal seeded block** (mock/parcels.js): 20 parcels in a 4×5 grid at [77.43, 23.21]
- **Factory generator** (mock/parcelFactory.js): Deterministic PRNG generates ~20 parcels for any city
- `getParcelsForLocation(MP, BPL)` → returns seeded Bhopal data; all others → generated

---

## 7. Component Details

### Layout (App.jsx)
- Reads user from localStorage on every render
- Wraps all routes: `<Navbar user={user} />` + `<Outlet />` + `<Footer />`

### Navbar (components/layout/Navbar.jsx)
- Sticky top header with utility bar (helpline, language toggle, font size buttons)
- Main header: emblem, APP_NAME, nav links
- Desktop: visible on lg+, shows Home, About, Land Map, Track Status, Help, Contact always; Apply/Dashboard/Officer/Admin conditionally (but conditions use wrong role names)
- Mobile: hamburger menu, same conditional links
- User pill: shows avatar initial + name + role when logged in; logout link (broken — see §2)
- Search bar: expandable overlay, no actual search functionality

### Footer (components/layout/Footer.jsx)
- Tricolor accent strip
- State portals ticker (non-interactive spans)
- 5-column grid: brand + Quick Links + Resources + Government + Support
- Several `#` placeholder links

### ParcelMap (components/map/ParcelMap.jsx)
- MapLibre GL JS v4.7.1
- Three basemaps: Light (OSM), Detailed (HOT), Satellite (Esri)
- Focus prop: `{ level: 'india'|'state'|'city', stateCode?, districtCode? }`
- HTML markers for khasra labels (avoids glyph crash)
- propsRef + focusRef patterns for stale closure prevention
- StrictMode double-mount guard

### MapView (pages/Citizen/MapView.jsx)
- Full-page map with filter UI overlay (India button, State select, City select)
- Basemap switcher (Light/Detailed/Satellite)
- Parcel sidebar with list/detail views
- Selected parcel highlight on map

### ApplyAcquisition (pages/Citizen/ApplyAcquisition.jsx)
- 5-step form with Stepper: Personal → Project → Land → Documents → Review
- State/district cascading dropdowns from STATES/DISTRICTS
- Document upload UI (file inputs, no backend)
- Calls `createApplication()` → navigates to `/track/:id`
- Uses `brand-*` Tailwind classes

### Stepper (components/stage/Stepper.jsx)
- Horizontal step indicator with circles, labels, connectors
- Green for completed, brand-100 for current, slate for future
- Uses `brand-*` classes

---

## 8. Identified Issues Summary

### 🔴 Critical
1. **Logout doesn't clear localStorage** — user persists across page reloads indefinitely
2. **Navbar role checks use wrong role names** — `citizen`/`officer`/`admin` vs actual `lrb`/`lao`/etc. → conditional nav links are dead
3. **3 orphan pages with no routes** — Citizen Dashboard, OfficerDashboard, AdminDashboard exist but are unreachable
4. **3 dead navbar links** — `/dashboard`, `/officer`, `/admin` → all 404

### 🟡 Medium
5. **applicationService.getMyApplications()** filters by `'citizen'` role → always returns all apps
6. **Register page is non-functional** — form does nothing, role dropdown is inconsistent with Login
7. **Broken back-navigation** in TrackApplication (`/dashboard`) and CaseDetail (`/officer`)
8. **AdminDashboard** counts `'officer'` role users → always 0
9. **Footer** links to non-existent `/docs/DEV_CHECKLIST.md`
10. **assignedOfficer** in MOCK_APPLICATIONS is `'user-officer-1'` — doesn't match any mock user ID

### 🟢 Low / Cosmetic
11. **brand-* vs navy/saffron** — 6 files use `brand-*` classes instead of theme tokens (works visually but inconsistent)
12. **Register page** role dropdown options don't match the 8-role system
13. **Footer** has several `#` placeholder links
14. **Navbar search** is a UI shell with no functionality
15. **Font size buttons** (A+/A-) in utility bar are non-functional
16. **Screen reader button** is non-functional
17. **Language toggle** (EN/Hindi) is non-functional

---

## 9. Recommended Fix Order

### Phase 1: Fix Auth & Navigation (fixes the "Priya Sharma" persistence bug + dead links)
1. **Navbar.jsx**: Replace `<Link to="/login">` logout with a button that calls `localStorage.removeItem('user')` + navigates to `/`
2. **Navbar.jsx**: Fix role checks to use actual roles (`lrb`/`lao`/etc. instead of `citizen`/`officer`/`admin`)
3. **App.jsx**: Add missing routes for `/dashboard`, `/officer`, `/admin` — OR remove dead navbar links
4. **Footer.jsx**: Fix dead `/dashboard` link, remove `/docs/DEV_CHECKLIST.md` link

### Phase 2: Fix Data Layer
5. **applicationService.js**: Fix `getMyApplications()` role filter to use actual mock roles
6. **Register.jsx**: Make form functional (capture inputs, add to mock users, or redirect with data)
7. **Mock applications**: Fix `assignedOfficer` to match actual mock user IDs

### Phase 3: Style Consistency
8. Replace all `brand-*` classes with `navy`/`saffron`/`green` theme tokens across ApplyAcquisition, TrackApplication, TrackList, CaseDetail, Stepper, NotFound

### Phase 4: Polish
9. Wire up search, font size, language, screen reader buttons (or remove from UI)
10. Replace Footer `#` links with real routes or remove them
