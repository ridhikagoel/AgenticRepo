"""
Removes the remaining car artifacts (the large shiny blob at the bottom
and background cars) by detecting bright/out-of-place regions in the
road zone and inpainting them. Iterates until the road is clean.
"""

import cv2
import numpy as np
from pathlib import Path

INPUT_IMAGE    = "/Users/Ridhika1/Autoresearch/output.jpeg"
OUTPUT_IMAGE   = "/Users/Ridhika1/Autoresearch/output.jpeg"
MAX_ITERATIONS = 10
ROAD_TOP_FRAC  = 0.70   # road + foreground zone starts here
SMOOTH_TARGET  = 14.0

def road_smoothness(img_bgr, top_frac):
    h = img_bgr.shape[0]
    road = img_bgr[int(h * top_frac):, :]
    gray = cv2.cvtColor(road, cv2.COLOR_BGR2GRAY)
    return float(gray.std())

def build_artifact_mask(img_bgr, top_frac, dilate=25):
    h, w = img_bgr.shape[:2]
    road_y = int(h * top_frac)
    mask = np.zeros((h, w), dtype=np.uint8)

    road_zone = img_bgr[road_y:, :]
    gray = cv2.cvtColor(road_zone, cv2.COLOR_BGR2GRAY)

    # Sample the "good" road color from the left/right edges (untouched road)
    left_strip  = gray[:, :60]
    right_strip = gray[:, -60:]
    road_mean = np.median(np.concatenate([left_strip.flatten(), right_strip.flatten()]))
    road_std  = np.std(np.concatenate([left_strip.flatten(), right_strip.flatten()]))

    # Anomaly = pixels that deviate more than 2.5 std from the road average
    lo = road_mean - 2.5 * road_std
    hi = road_mean + 2.5 * road_std
    anomaly = ((gray < lo) | (gray > hi)).astype(np.uint8) * 255

    # Keep only large connected blobs (> 1500px) to ignore small noise
    n_labels, labels, stats, _ = cv2.connectedComponentsWithStats(anomaly, connectivity=8)
    cleaned = np.zeros_like(anomaly)
    for lbl in range(1, n_labels):
        if stats[lbl, cv2.CC_STAT_AREA] > 1500:
            cleaned[labels == lbl] = 255

    mask[road_y:, :] = cleaned

    # Dilate to fully cover blob edges
    kernel = np.ones((dilate, dilate), np.uint8)
    mask = cv2.dilate(mask, kernel, iterations=2)
    return mask

def inpaint_mask(img_bgr, mask):
    return cv2.inpaint(img_bgr, mask, inpaintRadius=11, flags=cv2.INPAINT_TELEA)

def bilateral_smooth_road(img_bgr, top_frac):
    h = img_bgr.shape[0]
    road_y = int(h * top_frac)
    result = img_bgr.copy()
    road = result[road_y:, :]
    smoothed = cv2.bilateralFilter(road, d=13, sigmaColor=70, sigmaSpace=70)
    result[road_y:, :] = smoothed
    return result

img = cv2.imread(INPUT_IMAGE)
print(f"Loaded: {img.shape[1]}x{img.shape[0]}px")

for i in range(1, MAX_ITERATIONS + 1):
    smoothness = road_smoothness(img, ROAD_TOP_FRAC)
    print(f"Iteration {i}/{MAX_ITERATIONS} — roughness: {smoothness:.2f} (target < {SMOOTH_TARGET})")

    if smoothness <= SMOOTH_TARGET:
        print("Road is clean. Done.")
        break

    mask = build_artifact_mask(img, ROAD_TOP_FRAC)
    n_px = int((mask > 0).sum())

    if n_px < 500:
        print(f"  No artifacts found ({n_px}px). Smoothing only.")
        img = bilateral_smooth_road(img, ROAD_TOP_FRAC)
        continue

    print(f"  Artifact mask: {n_px:,}px — inpainting...")
    img = inpaint_mask(img, mask)
    img = bilateral_smooth_road(img, ROAD_TOP_FRAC)

print(f"\nFinal roughness: {road_smoothness(img, ROAD_TOP_FRAC):.2f}")
cv2.imwrite(OUTPUT_IMAGE, img, [cv2.IMWRITE_JPEG_QUALITY, 97])
print(f"Saved → {OUTPUT_IMAGE}")
