"""Synthetic 2-second padel rally clip generator and end-to-end verification for cv-engine/analyzer.py."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np

CV_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(CV_DIR))

from analyzer import analyze_rally_video, default_court_corners


def generate_synthetic_rally_video(
    output_path: Path,
    width: int = 640,
    height: int = 360,
    fps: float = 20.0,
    duration_seconds: float = 2.0,
) -> Path:
    """Create a 2-second broadcast-perspective padel rally MP4 with 4 moving players and ball."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(output_path), fourcc, fps, (width, height))
    if not writer.isOpened():
        raise RuntimeError(f"Could not initialize VideoWriter at {output_path}")

    corners = default_court_corners(width, height)
    dst_court = np.array([[0.0, 0.0], [10.0, 0.0], [10.0, 20.0], [0.0, 20.0]], dtype=np.float32)
    inv_h = cv2.getPerspectiveTransform(dst_court, corners)

    def court_to_px(x_m: float, y_m: float) -> tuple[int, int]:
        pt = np.array([[[x_m, y_m]]], dtype=np.float32)
        px = cv2.perspectiveTransform(pt, inv_h)[0, 0]
        return int(round(px[0])), int(round(px[1]))

    total_frames = int(round(fps * duration_seconds))
    try:
        for idx in range(total_frames):
            t = idx / max(1, total_frames - 1)
            frame = np.full((height, width, 3), (18, 18, 22), dtype=np.uint8)

            # Draw blue court carpet polygon
            poly = corners.astype(np.int32).reshape((-1, 1, 2))
            cv2.fillPoly(frame, [poly], (155, 95, 25))
            cv2.polylines(frame, [poly], True, (240, 240, 240), 2)

            # Net line & service lines
            cv2.line(frame, court_to_px(0, 10), court_to_px(10, 10), (250, 250, 250), 2)
            cv2.line(frame, court_to_px(0, 3.05), court_to_px(10, 3.05), (210, 225, 240), 1)
            cv2.line(frame, court_to_px(0, 16.95), court_to_px(10, 16.95), (210, 225, 240), 1)
            cv2.line(frame, court_to_px(5, 3.05), court_to_px(5, 16.95), (210, 225, 240), 1)

            # 4 moving players: 2 holding the Net Zone, 2 defending in Baseline Zone
            players_court = [
                (2.8 + 0.9 * math.sin(t * 2 * math.pi), 12.2 + 0.7 * math.cos(t * 2 * math.pi)),  # Near-left Net
                (7.2 - 0.8 * math.sin(t * 2 * math.pi), 12.6 + 0.6 * math.sin(t * 2 * math.pi)),  # Near-right Net
                (2.5 + 1.0 * math.cos(t * 2 * math.pi), 2.4 + 0.9 * math.sin(t * 2 * math.pi)),   # Far-left Baseline
                (7.4 - 0.9 * math.cos(t * 2 * math.pi), 3.1 + 1.1 * math.cos(t * 2 * math.pi)),   # Far-right Baseline
            ]
            for p_idx, (xm, ym) in enumerate(players_court):
                fx, fy = court_to_px(xm, ym)
                scale = 0.65 + (ym / 20.0) * 0.75
                bw = int(round(16 * scale))
                bh = int(round(44 * scale))
                color = (230, 230, 235) if p_idx < 2 else (65, 210, 145)
                cv2.rectangle(frame, (fx - bw // 2, fy - bh), (fx + bw // 2, fy), color, -1)
                cv2.circle(frame, (fx, fy - bh - int(5 * scale)), int(6 * scale), (200, 185, 175), -1)

            # Optic-yellow padel ball rallying across the net
            bx_m = 5.0 + 3.0 * math.sin(t * 3 * math.pi)
            by_m = 2.5 + 15.0 * abs(math.sin(t * 2 * math.pi))
            bx, by = court_to_px(bx_m, by_m)
            cv2.circle(frame, (bx, max(12, by - 14)), 5, (40, 245, 230), -1)

            writer.write(frame)
    finally:
        writer.release()

    return output_path


def main() -> int:
    sample_video = CV_DIR / "outputs" / "sample_rally.mp4"
    generate_synthetic_rally_video(sample_video)
    result = analyze_rally_video(video_path=sample_video, output_dir=CV_DIR / "outputs", sample_fps=6.0)

    heatmap_file = Path(result.heatmap_path)
    assert heatmap_file.exists() and heatmap_file.stat().st_size > 1024, "Heatmap PNG missing or empty"
    img = cv2.imread(str(heatmap_file))
    assert img is not None and img.shape[0] > 400 and img.shape[1] > 400, "Invalid heatmap PNG dimensions"
    assert result.frames_processed >= 8, f"Too few frames processed: {result.frames_processed}"
    assert result.player_detections > 0, "Expected >0 mapped player detections"
    assert abs((result.net_zone_pct + result.baseline_zone_pct) - 100.0) < 0.05

    print("[OK] Synthetic rally analysis verified:")
    print(json.dumps(result.to_dict(), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
