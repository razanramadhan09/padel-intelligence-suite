# Padel Intelligence Suite

Modular analytics, machine learning, and computer vision platform built for Premier Padel and FIP competition telemetry. The project pairs a Python data/ML/CV backend (FastAPI, Scikit-Learn, XGBoost, Ultralytics YOLOv8, OpenCV) with a Next.js App Router frontend designed around a monochrome Precision Sports Telemetry interface.

---

## System Architecture

```mermaid
flowchart LR
    API["Padel API (padelapi.org)\nor Deterministic Mock Seed"] --> INGEST["data-pipeline/ingest.py"]
    INGEST --> DB[("database/padel.db\nSQLite / PostgreSQL DDL")]

    DB --> CLUST["ml-models/clustering.py\nStandardScaler + KMeans"]
    DB --> PRED["ml-models/predictor.py\nXGBClassifier"]
    CLUST --> ART["ml-models/artifacts/\n*.joblib + *.json"]
    PRED --> ART

    VIDEO["Uploaded Rally Video\n(.mp4 / .mov / .avi)"] --> CV["cv-engine/analyzer.py\nYOLOv8n + OpenCV Homography"]
    CV --> PNG["cv-engine/outputs/\n2D Court Heatmap PNG"]

    DB --> FASTAPI["backend-api/main.py\nFastAPI REST Gateway (:7860)"]
    ART --> FASTAPI
    CV --> FASTAPI
    PNG --> FASTAPI

    FASTAPI <--> WEB["frontend-web/\nNext.js + Tailwind + Recharts (:3000)"]
```

---

## Core Modules

### 1. Tactical Dashboard (`/`)
- Tracks official FIP ranking snapshots and chronological points trajectories across the tour ladder.
- Filters match history by court condition (`all`, `indoor`, `outdoor`) and season.
- Computes pair-vs-pair Head-to-Head aggregates (`winners`, `unforced_errors`, `smashes`, `break_points_saved`, net win %, and Winner-to-Error Ratio).
- **Endpoints:** `GET /health`, `GET /players`, `GET /matches`, `GET /pairs`, `GET /head-to-head`.

### 2. Player Style Clustering & Racket Recommender (`/racket-estimator`)
- Aggregates per-player match telemetry from `database/padel.db`, normalizes features with `StandardScaler`, and fits a 3-cluster `KMeans` model:
  - **Aggressive Finisher** -> Diamond head, High balance (`270-280 mm`), `365-375 g`
  - **Tactical Playmaker** -> Teardrop head, Medium balance (`260-268 mm`), `360-370 g`
  - **Defensive Wall** -> Round head, Low balance (`250-258 mm`), `350-365 g`
- Supports lookup by Premier Padel pro idol, playstyle preset, or live custom telemetry with optional skill calibration and arm-comfort mass adjustments.
- **Endpoints:** `GET /players/{player_id}/playstyle`, `POST /recommend-racket`.

### 3. Matchup & Duo Synergy Predictor (`/matchup-simulator`)
- Engineers padel-specific pair features: average FIP points differential, combined Winner-to-Error Ratio, court-type smoothed win rate, overhead smash output, net dominance, and duo synergy score (handedness complementarity, court-side fit, archetype pairing, and shared match history).
- Trains a symmetric `XGBClassifier` with match-grouped validation (`GroupShuffleSplit`) to prevent mirrored-pair leakage and surfaces the top 3 global XGBoost deciding factors alongside historical head-to-head context.
- **Endpoint:** `POST /predict-matchup`.

### 4. Video Rally & Court Heatmap Analyzer (`/rally-analyzer`)
- Runs lightweight CPU `YOLOv8n` (`class=0` person, `class=32` sports ball) plus OpenCV frame processing on short rally videos (`.mp4`, `.mov`, `.avi`).
- Projects player foot positions from 4 perspective court corners onto a standard `20m x 10m` FIP padel court using `cv2.getPerspectiveTransform` and `cv2.perspectiveTransform`.
- Renders a dark-theme 2D court density heatmap PNG (`#09090B` canvas, `#0284C7` court lines, `#A3E635` hotspots) served over FastAPI `StaticFiles` (`/static/heatmaps/`) and reports Net Zone vs Baseline Zone occupancy percentages.
- **Endpoint:** `POST /analyze-rally`.

---

## Monorepo Structure

```text
padel-intelligence/
├── data-pipeline/
│   └── ingest.py                # SQLite schema initializer + mock & live Padel API ingestion
├── database/
│   ├── schema.sql               # Relational DDL (players, matches, match_stats, rankings)
│   └── padel.db                 # Local SQLite database (ignored in git)
├── ml-models/
│   ├── clustering.py            # StandardScaler + KMeans(n_clusters=3) + racket mapping
│   ├── predictor.py             # Padel feature engineering + XGBClassifier matchup model
│   └── artifacts/               # Saved *.joblib models and *.json metric summaries
├── cv-engine/
│   ├── analyzer.py              # YOLOv8n + perspective homography + 2D heatmap generator
│   ├── test_analyzer.py         # Synthetic 2-second rally clip generator & CV test runner
│   ├── requirements.txt         # CPU PyTorch + Ultralytics CV requirements
│   └── outputs/                 # Generated heatmap PNGs (ignored in git)
├── backend-api/
│   ├── main.py                  # FastAPI REST API + StaticFiles heatmap mount + CORS
│   ├── database.py              # SQLite connection context manager (PRAGMA foreign_keys=ON)
│   ├── schemas.py               # Pydantic response & request schemas
│   ├── ml_service.py            # mtime-cached joblib loaders & inference logic
│   └── Dockerfile               # python:3.11-slim + OpenCV system libs (port 7860)
├── frontend-web/
│   ├── src/app/                 # Next.js App Router pages (/, /racket-estimator, /matchup-simulator, /rally-analyzer)
│   ├── src/components/          # Precision Telemetry UI shell and module views
│   ├── src/lib/api.ts           # Typed API client supporting NEXT_PUBLIC_API_URL
│   ├── src/types/padel.ts       # Shared TypeScript interfaces mirroring FastAPI schemas
│   └── Dockerfile               # Multi-stage node:22-alpine standalone Next.js image
├── docker-compose.yml           # Local backend (:7860) + frontend (:3000) orchestration
├── requirements.txt             # Root Python dependencies
├── .env.example                 # Environment variable template (never commit .env)
└── PRD.md                       # Product roadmap & verification checklist
```

---

## Database Schema Overview

Defined in `database/schema.sql` with `PRAGMA foreign_keys = ON` and integrity constraints:

| Table | Purpose | Key Constraints & Relations |
| :--- | :--- | :--- |
| `players` | Tour roster metadata (`player_code`, `preferred_side`, `dominant_hand`, `height_cm`, `playstyle_archetype`) | `UNIQUE(player_code)`, side/hand/height checks |
| `matches` | Match outcomes, tournament tier, round, `court_type` (`indoor`/`outdoor`), score, duration | 4 foreign keys to `players(id)` with distinct-player checks |
| `match_stats` | Per-player match telemetry (`winners`, `unforced_errors`, `smashes`, `break_points_saved`, `lob_accuracy_pct`, `defensive_saves`) | `FK(match_id)` cascade, `FK(player_id)`, `UNIQUE(match_id, player_id)` |
| `rankings` | Chronological FIP ranking snapshots (`ranking_date`, `rank_position`, `fip_points`, `points_delta`) | `FK(player_id)` cascade, `UNIQUE(player_id, ranking_date)` |

---

## Local Development Setup

### Prerequisites
- Python `3.11+`
- Node.js `20+` and `npm`

### 1. Configure Environment
```bash
cp .env.example .env
# Optional: fill PADEL_API_KEY in .env to pull live data from padelapi.org
```

### 2. Python Environment, Data Ingestion & Model Training
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Ingest local deterministic mock data (or use --source api with a valid PADEL_API_KEY in .env)
.\.venv\Scripts\python.exe data-pipeline\ingest.py --source mock

# Train ML models (outputs saved to ml-models/artifacts/)
.\.venv\Scripts\python.exe ml-models\clustering.py
.\.venv\Scripts\python.exe ml-models\predictor.py

# Optional: test CV engine with a synthetic 2-second rally clip
.\.venv\Scripts\python.exe cv-engine\test_analyzer.py
```

### 3. Run Backend & Frontend Locally
Terminal 1 (FastAPI on port `7860` or `8000`):
```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend-api --host 127.0.0.1 --port 7860
```

Terminal 2 (Next.js on port `3000`):
```powershell
$env:NEXT_PUBLIC_API_URL="http://127.0.0.1:7860"
npm --prefix frontend-web install
npm --prefix frontend-web run dev
```

Open `http://localhost:3000` in your browser and `http://localhost:7860/docs` for OpenAPI Swagger documentation.

---

## Running with Docker Compose

Make sure `database/padel.db` and `ml-models/artifacts/*.joblib` are generated locally (or mounted via volumes), then start both services:

```bash
cp .env.example .env
docker compose up --build
```

- **Frontend:** `http://localhost:3000`
- **Backend API & Swagger:** `http://localhost:7860` / `http://localhost:7860/docs`
- **Persistent Volumes:** `./database`, `./ml-models/artifacts`, and `./cv-engine/outputs` remain synced with the host filesystem.

---

## Production Deployment (Vercel + Hugging Face Spaces)

### Backend on Hugging Face Spaces (Docker SDK)
1. Create a new Space on Hugging Face with **Docker** SDK (blank template).
2. Push the repository root and point the Space to `backend-api/Dockerfile` (already configured for non-root UID `1000` and port `7860`).
3. Add Space Secrets / Variables:
   - `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
   - `PADEL_API_KEY` (optional, if running live API ingestion)
4. Verify live health at `https://<your-space>.hf.space/health`.

### Frontend on Vercel
1. Import this repository into Vercel and set **Root Directory** to `frontend-web`.
2. Add Environment Variable:
   - `NEXT_PUBLIC_API_URL=https://<your-space>.hf.space`
3. Deploy. Vercel detects Next.js App Router automatically and builds all four module routes.
