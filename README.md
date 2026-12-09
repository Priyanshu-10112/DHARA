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
| Backend (planned) | Java + Spring Boot, PostgreSQL + PostGIS |
| ML (planned) | Python |

## Project Structure

```
DHARA/
├── frontend/   # React + Vite app
├── Backend/    # Spring Boot (coming soon)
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
