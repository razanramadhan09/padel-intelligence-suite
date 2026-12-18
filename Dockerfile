# Padel Intelligence Suite - Lightweight Production Dockerfile (512 MB RAM Tier: Koyeb / Render)
# Uses requirements-prod.txt (no PyTorch/Ultralytics) with OpenCV MOG2 fallback in cv-engine/analyzer.py.

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/app/backend-api:/app \
    MPLCONFIGDIR=/tmp/padel_mpl_cache \
    PADEL_CV_BACKEND=opencv_mog2 \
    PORT=8000

WORKDIR /app

# Install minimal OpenCV / Matplotlib / XGBoost runtime system libraries
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install lightweight Python dependencies (no torch / ultralytics)
COPY requirements-prod.txt /app/requirements-prod.txt
RUN pip install --upgrade pip \
    && pip install -r /app/requirements-prod.txt

# Copy backend, ML, CV, data pipeline, and database schema
COPY backend-api/ /app/backend-api/
COPY ml-models/ /app/ml-models/
COPY cv-engine/ /app/cv-engine/
COPY data-pipeline/ /app/data-pipeline/
COPY database/ /app/database/

# Seed local SQLite DB & train lightweight ML artifacts during build if not present in git
RUN mkdir -p /app/database /app/ml-models/artifacts /app/cv-engine/outputs /tmp/padel_mpl_cache \
    && if [ ! -f /app/database/padel.db ]; then python data-pipeline/ingest.py --source mock; fi \
    && if [ ! -f /app/ml-models/artifacts/playstyle_clustering.joblib ]; then python ml-models/clustering.py; fi \
    && if [ ! -f /app/ml-models/artifacts/matchup_predictor.joblib ]; then python ml-models/predictor.py; fi

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD sh -c 'curl -fsS http://127.0.0.1:${PORT:-8000}/health || exit 1'

CMD ["sh", "-c", "uvicorn backend-api.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
