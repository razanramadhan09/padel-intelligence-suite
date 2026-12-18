# Padel Intelligence Suite - FastAPI + ML + YOLOv8 Backend
# Build from monorepo root: docker build -f backend-api/Dockerfile -t padel-backend .
# Compatible with local Docker Compose and Hugging Face Spaces (port 7860).

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONPATH=/app/backend-api:/app \
    MPLCONFIGDIR=/tmp/padel_mpl_cache \
    YOLO_CONFIG_DIR=/tmp/padel_yolo_cfg \
    PORT=7860

WORKDIR /app

# Install Linux system libraries required by OpenCV, Matplotlib, and XGBoost
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    libgomp1 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install CPU-only PyTorch first to keep the container image lean
COPY requirements.txt /app/requirements.txt
RUN pip install --upgrade pip \
    && pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install -r /app/requirements.txt

# Copy monorepo Python modules and database schema
COPY backend-api/ /app/backend-api/
COPY ml-models/ /app/ml-models/
COPY cv-engine/ /app/cv-engine/
COPY data-pipeline/ /app/data-pipeline/
COPY database/ /app/database/

# Ensure runtime directories exist and grant permissions to non-root user (HF Spaces UID 1000)
RUN useradd -m -u 1000 appuser \
    && mkdir -p /app/database /app/ml-models/artifacts /app/cv-engine/outputs /tmp/padel_mpl_cache /tmp/padel_yolo_cfg \
    && chown -R appuser:appuser /app /tmp/padel_mpl_cache /tmp/padel_yolo_cfg

USER appuser

EXPOSE 7860

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:7860/health || exit 1

CMD ["uvicorn", "main:app", "--app-dir", "backend-api", "--host", "0.0.0.0", "--port", "7860"]
