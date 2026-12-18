"""Rally & Court Heatmap Analyzer (YOLOv8n + OpenCV Perspective Homography).

Detects players (`class=0`) and ball (`class=32`) from short padel match videos,
projects floor positions onto a standard 2D FIP padel court (`20m x 10m`) using
`cv2.getPerspectiveTransform` and `cv2.perspectiveTransform`, renders a dark-theme
Precision Telemetry heatmap PNG, and computes Net vs Baseline zone telemetry.
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
import tempfile
import uuid
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

# Ensure matplotlib and ultralytics always have writable config directories.
if not os.environ.get("MPLCONFIGDIR"):
    os.environ["MPLCONFIGDIR"] = str(Path(tempfile.gettempdir()) / "padel_mpl_cache")
if not os.environ.get("YOLO_CONFIG_DIR"):
    os.environ["YOLO_CONFIG_DIR"] = str(Path(tempfile.gettempdir()) / "padel_yolo_cfg")

import cv2
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
import numpy as np

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
LOGGER = logging.getLogger("padel_cv_analyzer")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "cv-engine" / "outputs"
DEFAULT_WEIGHTS_PATH = PROJECT_ROOT / "cv-engine" / "yolov8n.pt"

COURT_WIDTH_M = 10.0
COURT_LENGTH_M = 20.0
NET_Y_M = 10.0
SERVICE_LINE_NEAR_M = 16.95
SERVICE_LINE_FAR_M = 3.05

_YOLO_MODEL_CACHE: Dict[str, Any] = {}


@dataclass
class RallyAnalysisResult:
    analysis_id: str
    video_filename: str
    heatmap_path: str
    heatmap_filename: str
    video_width: int
    video_height: int
    video_fps: float
    duration_seconds: float
    total_frames: int
    frames_processed: int
    player_detections: int
    ball_detections: int
    net_zone_pct: float
    baseline_zone_pct: float
    attack_net_pct: float
    transition_zone_pct: float
    deep_baseline_pct: float
    left_side_pct: float
    right_side_pct: float
    avg_players_per_frame: float
    detection_backend: str
    court_dimensions_m: str
    analyzed_at_utc: str

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def _get_yolo_model(weights_path: Path = DEFAULT_WEIGHTS_PATH) -> Optional[Any]:
    """Load and cache lightweight YOLOv8n weights on CPU, or return None if unavailable."""
    forced_backend = os.getenv("PADEL_CV_BACKEND", "").strip().lower()
    if forced_backend in ("opencv", "mog2", "opencv_mog2"):
        LOGGER.info("PADEL_CV_BACKEND=%s requested; using OpenCV MOG2 tracker.", forced_backend)
        return None

    try:
        from ultralytics import YOLO
    except ImportError:
        LOGGER.info(
            "ultralytics is not installed in this environment; falling back to OpenCV MOG2 background subtraction."
        )
        return None

    key = str(weights_path)
    if key in _YOLO_MODEL_CACHE:
        return _YOLO_MODEL_CACHE[key]

    weights_path.parent.mkdir(parents=True, exist_ok=True)
    target = str(weights_path) if weights_path.exists() else "yolov8n.pt"
    LOGGER.info("Loading YOLOv8n model (%s)...", target)
    model = YOLO(target)
    _YOLO_MODEL_CACHE[key] = model
    return model


def default_court_corners(width: int, height: int) -> np.ndarray:
    """Calibrated broadcast TV padel camera corners (TL, TR, BR, BL) in pixel coordinates."""
    return np.array(
        [
            [width * 0.22, height * 0.20],  # Far-left corner (0m, 0m)
            [width * 0.78, height * 0.20],  # Far-right corner (10m, 0m)
            [width * 0.94, height * 0.92],  # Near-right corner (10m, 20m)
            [width * 0.06, height * 0.92],  # Near-left corner (0m, 20m)
        ],
        dtype=np.float32,
    )


def compute_court_homography(
    frame_width: int,
    frame_height: int,
    court_corners: Optional[Sequence[Sequence[float]]] = None,
) -> np.ndarray:
    """Compute 3x3 perspective transform from 4 pixel corners to standard 10m x 20m court."""
    if court_corners is not None and len(court_corners) == 4:
        src = np.array(court_corners, dtype=np.float32)
    else:
        src = default_court_corners(frame_width, frame_height)

    dst = np.array(
        [
            [0.0, 0.0],
            [COURT_WIDTH_M, 0.0],
            [COURT_WIDTH_M, COURT_LENGTH_M],
            [0.0, COURT_LENGTH_M],
        ],
        dtype=np.float32,
    )
    return cv2.getPerspectiveTransform(src, dst)


def project_points_to_court(
    pixel_points: Sequence[Tuple[float, float]],
    homography: np.ndarray,
) -> List[Tuple[float, float]]:
    """Map (x_px, y_px) coordinates to 2D court meters (x_m in [0,10], y_m in [0,20])."""
    if not pixel_points:
        return []

    pts = np.array(pixel_points, dtype=np.float32).reshape(-1, 1, 2)
    transformed = cv2.perspectiveTransform(pts, homography).reshape(-1, 2)

    valid_points: List[Tuple[float, float]] = []
    for x_m, y_m in transformed:
        # Allow a narrow 1.2m out-of-glass margin and clamp cleanly to court perimeter
        if -1.2 <= x_m <= COURT_WIDTH_M + 1.2 and -1.5 <= y_m <= COURT_LENGTH_M + 1.5:
            clamped_x = float(max(0.15, min(COURT_WIDTH_M - 0.15, x_m)))
            clamped_y = float(max(0.15, min(COURT_LENGTH_M - 0.15, y_m)))
            valid_points.append((clamped_x, clamped_y))
    return valid_points


def _detect_ball_hsv(curr_frame: np.ndarray) -> List[Tuple[float, float]]:
    """Detect optic-yellow padel ball centroids via HSV color segmentation."""
    ball_pts: List[Tuple[float, float]] = []
    hsv = cv2.cvtColor(curr_frame, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, np.array([22, 130, 150]), np.array([45, 255, 255]))
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for cnt in contours:
        area = cv2.contourArea(cnt)
        if 8.0 <= area <= 450.0:
            x, y, bw, bh = cv2.boundingRect(cnt)
            ball_pts.append((float(x + bw / 2.0), float(y + bh / 2.0)))
    return ball_pts


def _detect_with_mog2(
    fg_mask: np.ndarray,
    curr_frame: np.ndarray,
) -> Tuple[List[Tuple[float, float]], List[Tuple[float, float]]]:
    """Extract player foot positions and moving ball centroids from a MOG2 foreground mask."""
    player_pts: List[Tuple[float, float]] = []
    ball_pts: List[Tuple[float, float]] = []

    h, w = fg_mask.shape[:2]
    open_kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    close_kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    cleaned = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, open_kernel)
    cleaned = cv2.morphologyEx(cleaned, cv2.MORPH_CLOSE, close_kernel)

    contours, _ = cv2.findContours(cleaned, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_player_area = max(160.0, (w * h) * 0.00045)
    max_player_area = (w * h) * 0.15

    for cnt in contours:
        area = cv2.contourArea(cnt)
        x, y, bw, bh = cv2.boundingRect(cnt)
        if min_player_area <= area <= max_player_area and bh >= bw * 0.65:
            # Bottom-center approximates floor contact point for homography projection
            player_pts.append((float(x + bw / 2.0), float(y + bh)))
        elif 10.0 <= area < min_player_area:
            ball_pts.append((float(x + bw / 2.0), float(y + bh / 2.0)))

    if not ball_pts:
        ball_pts = _detect_ball_hsv(curr_frame)

    return player_pts, ball_pts


def compute_zone_metrics(
    court_player_points: Sequence[Tuple[float, float]],
) -> Dict[str, float]:
    """Compute Net vs Baseline and granular court-zone distribution percentages."""
    total = len(court_player_points)
    if total == 0:
        return {
            "net_zone_pct": 0.0,
            "baseline_zone_pct": 0.0,
            "attack_net_pct": 0.0,
            "transition_zone_pct": 0.0,
            "deep_baseline_pct": 0.0,
            "left_side_pct": 0.0,
            "right_side_pct": 0.0,
        }

    net_half_count = 0
    attack_count = 0
    transition_count = 0
    deep_count = 0
    left_count = 0

    for x_m, y_m in court_player_points:
        dist_from_net = abs(y_m - NET_Y_M)
        if dist_from_net <= 5.0:
            net_half_count += 1
        if dist_from_net <= 4.0:
            attack_count += 1
        elif dist_from_net <= 6.95:
            transition_count += 1
        else:
            deep_count += 1

        if x_m <= COURT_WIDTH_M / 2.0:
            left_count += 1

    net_zone_pct = round((net_half_count / total) * 100.0, 1)
    baseline_zone_pct = round(100.0 - net_zone_pct, 1)
    attack_net_pct = round((attack_count / total) * 100.0, 1)
    transition_zone_pct = round((transition_count / total) * 100.0, 1)
    deep_baseline_pct = round(max(0.0, 100.0 - attack_net_pct - transition_zone_pct), 1)
    left_side_pct = round((left_count / total) * 100.0, 1)
    right_side_pct = round(100.0 - left_side_pct, 1)

    return {
        "net_zone_pct": net_zone_pct,
        "baseline_zone_pct": baseline_zone_pct,
        "attack_net_pct": attack_net_pct,
        "transition_zone_pct": transition_zone_pct,
        "deep_baseline_pct": deep_baseline_pct,
        "left_side_pct": left_side_pct,
        "right_side_pct": right_side_pct,
    }


def render_court_heatmap(
    player_points: Sequence[Tuple[float, float]],
    ball_points: Sequence[Tuple[float, float]],
    zone_metrics: Dict[str, float],
    output_path: Path,
) -> Path:
    """Render a Precision Telemetry dark-theme 2D padel court heatmap PNG."""
    output_path.parent.mkdir(parents=True, exist_ok=True)

    fig, ax = plt.subplots(figsize=(5.4, 8.4), dpi=150)
    fig.patch.set_facecolor("#09090B")
    ax.set_facecolor("#121215")

    # 1. Smoothed 2D player density field
    if player_points:
        xs = np.array([p[0] for p in player_points], dtype=float)
        ys = np.array([p[1] for p in player_points], dtype=float)
        hist, _, _ = np.histogram2d(
            xs,
            ys,
            bins=[50, 100],
            range=[[0.0, COURT_WIDTH_M], [0.0, COURT_LENGTH_M]],
        )
        density = cv2.GaussianBlur(hist.T.astype(np.float32), (0, 0), sigmaX=2.6, sigmaY=2.6)
        max_val = float(np.max(density))
        if max_val > 0:
            norm_density = density / max_val
            # Precision Telemetry colormap: transparent dark -> Court Blue -> Telemetry Volt
            cmap = LinearSegmentedColormap.from_list(
                "padel_telemetry",
                [
                    (0.00, (0.07, 0.07, 0.08, 0.0)),
                    (0.18, (0.01, 0.35, 0.55, 0.45)),
                    (0.48, (0.01, 0.52, 0.78, 0.78)),
                    (0.78, (0.64, 0.90, 0.21, 0.92)),
                    (1.00, (0.95, 0.99, 0.55, 0.98)),
                ],
            )
            ax.imshow(
                norm_density,
                origin="upper",
                extent=[0.0, COURT_WIDTH_M, COURT_LENGTH_M, 0.0],
                cmap=cmap,
                aspect="equal",
                interpolation="bilinear",
                zorder=2,
            )

    # 2. Tactical zone guides (Net Zone <= 5m from net)
    ax.axhspan(5.0, 15.0, color="#0284C7", alpha=0.06, zorder=1)
    ax.axhline(5.0, color="#3F3F46", linestyle="--", linewidth=0.9, zorder=3)
    ax.axhline(15.0, color="#3F3F46", linestyle="--", linewidth=0.9, zorder=3)

    # 3. Official 10m x 20m FIP Padel Court Lines (#0284C7 Court Blue)
    line_color = "#0284C7"
    ax.plot(
        [0.0, COURT_WIDTH_M, COURT_WIDTH_M, 0.0, 0.0],
        [0.0, 0.0, COURT_LENGTH_M, COURT_LENGTH_M, 0.0],
        color=line_color,
        linewidth=2.0,
        zorder=4,
    )
    # Service lines (3.05m from each glass back wall)
    ax.plot([0.0, COURT_WIDTH_M], [SERVICE_LINE_FAR_M, SERVICE_LINE_FAR_M], color=line_color, linewidth=1.4, zorder=4)
    ax.plot([0.0, COURT_WIDTH_M], [SERVICE_LINE_NEAR_M, SERVICE_LINE_NEAR_M], color=line_color, linewidth=1.4, zorder=4)
    # Center service line
    ax.plot([5.0, 5.0], [SERVICE_LINE_FAR_M, SERVICE_LINE_NEAR_M], color=line_color, linewidth=1.4, zorder=4)
    # Net line (10.0m center)
    ax.plot([0.0, COURT_WIDTH_M], [NET_Y_M, NET_Y_M], color="#FAFAFA", linewidth=2.2, zorder=5)

    # 4. Ball detections overlay (subtle crisp markers)
    if ball_points:
        bxs = [p[0] for p in ball_points]
        bys = [p[1] for p in ball_points]
        ax.scatter(
            bxs,
            bys,
            s=14,
            c="#FAFAFA",
            edgecolors="#09090B",
            linewidths=0.6,
            alpha=0.85,
            zorder=6,
            label="Ball Track",
        )

    # 5. Precision annotations (monospace, high-contrast Zinc labels)
    ax.text(
        0.25,
        9.65,
        "NET (10.0m)",
        color="#FAFAFA",
        fontsize=8,
        fontfamily="monospace",
        fontweight="bold",
        va="bottom",
        ha="left",
        zorder=7,
    )
    ax.text(
        9.75,
        1.5,
        "FAR BASELINE",
        color="#A1A1AA",
        fontsize=7.5,
        fontfamily="monospace",
        va="center",
        ha="right",
        zorder=7,
    )
    ax.text(
        9.75,
        18.5,
        "NEAR BASELINE",
        color="#A1A1AA",
        fontsize=7.5,
        fontfamily="monospace",
        va="center",
        ha="right",
        zorder=7,
    )
    ax.text(
        9.75,
        7.4,
        f"NET ZONE {zone_metrics['net_zone_pct']:.1f}%",
        color="#A3E635",
        fontsize=7.5,
        fontfamily="monospace",
        fontweight="bold",
        va="center",
        ha="right",
        zorder=7,
    )

    ax.set_xlim(-0.4, COURT_WIDTH_M + 0.4)
    ax.set_ylim(COURT_LENGTH_M + 0.5, -0.5)
    ax.set_aspect("equal")
    ax.set_xticks([0, 2.5, 5.0, 7.5, 10.0])
    ax.set_yticks([0, 3.05, 10.0, 16.95, 20.0])
    ax.tick_params(colors="#A1A1AA", labelsize=7.5)
    for spine in ax.spines.values():
        spine.set_color("#27272A")
        spine.set_linewidth(1.0)

    ax.set_xlabel("COURT WIDTH (METERS)", color="#A1A1AA", fontsize=8, fontfamily="monospace", labelpad=8)
    ax.set_ylabel("COURT LENGTH (METERS)", color="#A1A1AA", fontsize=8, fontfamily="monospace", labelpad=8)
    ax.set_title(
        f"2D PADEL COURT HEATMAP  |  NET {zone_metrics['net_zone_pct']:.1f}%  /  BASE {zone_metrics['baseline_zone_pct']:.1f}%",
        color="#FAFAFA",
        fontsize=9,
        fontfamily="monospace",
        fontweight="bold",
        pad=12,
    )

    fig.tight_layout(pad=1.2)
    fig.savefig(output_path, facecolor=fig.get_facecolor(), dpi=150)
    plt.close(fig)
    return output_path


def analyze_rally_video(
    video_path: Path,
    output_dir: Path = DEFAULT_OUTPUT_DIR,
    weights_path: Path = DEFAULT_WEIGHTS_PATH,
    court_corners: Optional[Sequence[Sequence[float]]] = None,
    sample_fps: float = 5.0,
    max_frames: int = 120,
    confidence: float = 0.25,
) -> RallyAnalysisResult:
    """Run YOLOv8n detection + homography projection + 2D court heatmap generation on a video."""
    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Could not open video file: {video_path}")

    try:
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 640
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 360
        fps = float(cap.get(cv2.CAP_PROP_FPS)) or 25.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 0
        duration_seconds = round(total_frames / fps, 2) if fps > 0 and total_frames > 0 else 0.0

        stride = max(1, int(round(fps / max(1.0, sample_fps))))
        homography = compute_court_homography(width, height, court_corners=court_corners)
        model = _get_yolo_model(weights_path=weights_path)
        mog2 = cv2.createBackgroundSubtractorMOG2(
            history=40,
            varThreshold=28,
            detectShadows=False,
        )

        yolo_player_px: List[Tuple[float, float]] = []
        yolo_ball_px: List[Tuple[float, float]] = []
        mog2_player_px: List[Tuple[float, float]] = []
        mog2_ball_px: List[Tuple[float, float]] = []

        frames_processed = 0
        frame_index = 0

        while frames_processed < max_frames:
            ret, frame = cap.read()
            if not ret:
                break

            # Feed every frame into MOG2 so background estimation stabilizes smoothly
            fg_mask = mog2.apply(frame)

            if frame_index % stride == 0:
                frame_has_person = False
                if model is not None:
                    results = model.predict(
                        source=frame,
                        classes=[0, 32],
                        conf=confidence,
                        imgsz=640,
                        device="cpu",
                        verbose=False,
                    )
                    for res in results:
                        if res.boxes is None:
                            continue
                        boxes_xyxy = res.boxes.xyxy.cpu().numpy()
                        classes = res.boxes.cls.cpu().numpy().astype(int)
                        for box, cls_id in zip(boxes_xyxy, classes):
                            x1, y1, x2, y2 = box.tolist()
                            if cls_id == 0:
                                frame_has_person = True
                                yolo_player_px.append(((x1 + x2) / 2.0, float(y2)))
                            elif cls_id == 32:
                                yolo_ball_px.append(((x1 + x2) / 2.0, (y1 + y2) / 2.0))

                if not frame_has_person and frame_index > 0:
                    fb_players, fb_balls = _detect_with_mog2(fg_mask, frame)
                    mog2_player_px.extend(fb_players)
                    mog2_ball_px.extend(fb_balls)

                frames_processed += 1

            frame_index += 1

        if total_frames == 0:
            total_frames = frame_index
            duration_seconds = round(total_frames / fps, 2) if fps > 0 else 0.0
    finally:
        cap.release()

    if frames_processed == 0:
        raise ValueError("Video contained 0 readable frames.")

    if model is None:
        detection_backend = "opencv_mog2"
        player_px_all = mog2_player_px
        ball_px_all = mog2_ball_px
    elif yolo_player_px:
        detection_backend = "yolov8n"
        player_px_all = yolo_player_px
        ball_px_all = yolo_ball_px if yolo_ball_px else mog2_ball_px
    else:
        detection_backend = "yolov8n+opencv_mog2"
        player_px_all = mog2_player_px
        ball_px_all = mog2_ball_px

    court_players = project_points_to_court(player_px_all, homography)
    court_balls = project_points_to_court(ball_px_all, homography)
    zone_metrics = compute_zone_metrics(court_players)

    analysis_id = uuid.uuid4().hex[:12]
    heatmap_filename = f"heatmap_{analysis_id}.png"
    heatmap_path = output_dir / heatmap_filename
    render_court_heatmap(
        player_points=court_players,
        ball_points=court_balls,
        zone_metrics=zone_metrics,
        output_path=heatmap_path,
    )

    avg_players = round(len(court_players) / frames_processed, 2) if frames_processed > 0 else 0.0

    result = RallyAnalysisResult(
        analysis_id=analysis_id,
        video_filename=video_path.name,
        heatmap_path=str(heatmap_path),
        heatmap_filename=heatmap_filename,
        video_width=width,
        video_height=height,
        video_fps=round(fps, 2),
        duration_seconds=duration_seconds,
        total_frames=total_frames,
        frames_processed=frames_processed,
        player_detections=len(court_players),
        ball_detections=len(court_balls),
        net_zone_pct=zone_metrics["net_zone_pct"],
        baseline_zone_pct=zone_metrics["baseline_zone_pct"],
        attack_net_pct=zone_metrics["attack_net_pct"],
        transition_zone_pct=zone_metrics["transition_zone_pct"],
        deep_baseline_pct=zone_metrics["deep_baseline_pct"],
        left_side_pct=zone_metrics["left_side_pct"],
        right_side_pct=zone_metrics["right_side_pct"],
        avg_players_per_frame=avg_players,
        detection_backend=detection_backend,
        court_dimensions_m="20m x 10m",
        analyzed_at_utc=datetime.now(timezone.utc).isoformat(),
    )

    LOGGER.info(
        "Analyzed %s (%d frames) -> Net %.1f%% / Baseline %.1f%% | Heatmap: %s",
        video_path.name,
        frames_processed,
        result.net_zone_pct,
        result.baseline_zone_pct,
        heatmap_path,
    )
    return result


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Analyze padel rally video using YOLOv8n + perspective homography.",
    )
    parser.add_argument("video", type=Path, help="Input rally video path (.mp4, .mov, .avi)")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help=f"Directory to store generated heatmap PNG (default: {DEFAULT_OUTPUT_DIR})",
    )
    parser.add_argument(
        "--sample-fps",
        type=float,
        default=5.0,
        help="Target frames per second to sample for CPU inference (default: 5.0)",
    )
    parser.add_argument(
        "--max-frames",
        type=int,
        default=120,
        help="Maximum sampled frames to process (default: 120)",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        res = analyze_rally_video(
            video_path=args.video,
            output_dir=args.output_dir,
            sample_fps=args.sample_fps,
            max_frames=args.max_frames,
        )
        print(json.dumps(res.to_dict(), indent=2))
        return 0
    except Exception as exc:
        LOGGER.exception("Rally analysis failed: %s", exc)
        return 1


if __name__ == "__main__":
    sys.exit(main())
