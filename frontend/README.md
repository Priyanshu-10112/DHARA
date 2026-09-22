# DHARA — Frontend

React + Vite + Tailwind frontend for **DHARA: Digital Hub for Acquisition, Rehabilitation & Administration** (LARR Act 2013).

## Tech Stack
- React 19, Vite 8, Tailwind CSS v4
- React Router v7, Axios, Recharts, MapLibre GL
- Government of India design system (navy/saffron/green, tricolor accents, Emblem of India)

## Pages / Routes

| Route | Page | Role |
|---|---|---|
| `/` | Home | Public |
| `/map` | GIS Parcel Map | Public |
| `/apply` | Submit Acquisition Proposal | PIA / Citizen |
| `/dashboard` | My Applications | Citizen |
| `/track` | Track Acquisition Status | Public |
| `/track/:id` | Track Single Acquisition | Public |
| `/officer` | Officer Dashboard | LAO / Collector |
| `/officer/cases/:id` | Case Detail | LAO / Collector |
| `/admin` | Admin National Dashboard | National Admin |
| `/login` | Login | Public |
| `/register` | Register | Public |

## Quick Start

```bash
cd frontend
npm install
npm run dev    # → http://localhost:5173
```

## Environment

Copy `.env.example` → `.env` and set:

| Variable | Default | Description |
|---|---|---|
| `VITE_USE_MOCK` | `true` | Toggle mock / real backend |
| `VITE_API_BASE_URL` | `http://localhost:8080/api` | Backend API |
| `VITE_APP_NAME` | `DHARA` | Brand name |

## Development

```bash
npm run dev      # dev server (Vite)
npm run build    # production build
npm run preview  # preview production build
npm run lint     # oxlint
```

## Mock Data

When `VITE_USE_MOCK=true`, all API calls resolve to seeded in-memory data in `src/mock/`. Toggle to `false` to connect to a real backend.

## GIS / Maps

Uses [MapLibre GL](https://maplibre.org/) with free token-less basemaps:
- **Light:** OpenFreeMap Positron
- **Detailed:** OpenFreeMap Bright
- **Satellite:** Esri World Imagery

Parcel polygons are GeoJSON FeatureCollections with khasra, owner, ULPIN, and status metadata.

## Project Structure

```
frontend/src/
├── components/      # reusable UI (layout, map, charts, stage, ui)
├── pages/           # route-level components
├── services/        # API layer (mock + real)
├── mock/            # seeded demo data
├── config/          # env.js, images.js
├── assets/          # images
├── App.jsx          # routes
└── main.jsx         # entry
```

## Notes

- **11-stage workflow** per LARR Act 2013: project initiation → possession & execution
- **9 stakeholders:** Central Ministry, State Govt, Collector, LAO, FVO, Affected Persons, PIA, Courts, Finance Authority
- Backend planned: Java + Spring Boot, PostgreSQL + PostGIS
- Mobile / field app planned: React Native
