# DHARA — Frontend

React + Vite + Tailwind frontend for **DHARA: Digital Hub for Acquisition, Rehabilitation & Administration** (LARR Act 2013).

## Tech Stack
- React 19, Vite 8, Tailwind CSS v4
- React Router v7, Axios, Recharts, MapLibre GL
- Government of India design system (navy/saffron/green, tricolor accents, Emblem of India)

## Run locally

From the repository root, run the following commands.

```bash
cd frontend
npm ci
npm run dev
```

Use `npm test` for stakeholder workflow and page-render regressions, `npm run lint` for static checks and `npm run build` for a production build.

## Stakeholder workspaces

| Workspace | Access and work |
|---|---|
| Land Requiring Body (LRB) | Submit proposals, reply to queries on its submissions and record the acquisition deposit. |
| Project Implementing Agency (PIA) | Submit requirements, track its projects and acknowledge possession after district confirmation. |
| Land Acquisition Officer (LAO) | Process assigned cases, request clarification and submit geotagged field evidence. |
| District Collector | Assign a case to a local LAO, review inspections and R&R submissions, and confirm possession prerequisites. |
| Rehabilitation & Resettlement (R&R) | Maintain the state’s family register, submit schemes for district review, record decisions and track delivery. |
| State Government | Monitor districts within its state, assign follow-up instructions and act on instructions from the Centre. |
| Central Ministry | Monitor national progress and assign follow-up instructions. |
| Policy Maker | Review trends and export case reports. |

`/login` selects a demo role and office. `/dashboard` opens that role’s workspace. Public routes include `/track`, `/map`, `/reports`, `/notifications` and `/register` (citizen services). A grievance receipt can be searched from `/track`.

## Demo data and API integration

The default demo stores case records in localStorage and attachments in IndexedDB. Tabs on the same origin and browser profile share updates. Each tab has its own demo sign-in, so separate tabs can act as different offices. Parcel fixtures and illustrative compensation figures use sample data.

`VITE_USE_MOCK=false` switches case and attachment requests to `VITE_API_BASE_URL` (default `http://localhost:8080/api`). It requires an external API. The repository includes the frontend role selector and browser workflow. Production identity, server-side authorization, durable file storage and cross-device case sharing require backend integration.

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
