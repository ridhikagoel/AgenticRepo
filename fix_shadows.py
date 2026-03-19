"""
Detects and removes the dark shadow blobs on the road beneath
the human figures, then iterates until the road background is
smooth and uniform. Also re-grounds the humans on the road surface.
"""

import cv2
import numpy as np
from PIL import Image, ImageFilter
from pathlib import Path
from ultralytics import YOLO
from rembg import remove

# ── Config ────────────────────────────────────────────────────────────────────
INPUT_PEOPLE   = "/Users/Ridhika1/Autoresearch/input.jpeg"
INPUT_BG       = "/Users/Ridhika1/Autoresearch/input2.jpeg"
OUTPUT_IMAGE   = "/Users/Ridhika1/Autoresearch/output.jpeg"
MAX_ITERATIONS = 8
# Road region: bottom N% of image (where the grey road lives)
ROAD_TOP_FRAC  = 0.72   # road starts at ~72% from top
# Shadow = pixels darker than this in the road zone (0-255)
SHADOW_THRESH  = 80
# Stop when road std-dev (roughness) drops below this
SMOOTH_TARGET  = 18.0
# ──────────────────────────────────────────────────────────────────────────────

def road_smoothness(img_bgr, top_frac):
    h = img_bgr.shape[0]
    road = img_bgr[int(h * top_frac):, :]
    gray = cv2.cvtColor(road, cv2.COLOR_BGR2GRAY)
    return float(gray.std())

def build_shadow_mask(img_bgr, top_frac, thresh, dilate=22):
    h, w = img_bgr.shape[:2]
    mask = np.zeros((h, w), dtype=np.uint8)
    road_y = int(h * top_frac)

    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

    # Dark pixels in road zone only
    road_gray = gray[road_y:, :]
    shadow_region = (road_gray < thresh).astype(np.uint8) * 255
    mask[road_y:, :] = shadow_region

    # Dilate to catch soft edges of blobs
    kernel = np.ones((dilate, dilate), np.uint8)
    mask = cv2.dilate(mask, kernel, iterations=2)

    # Only keep connected components larger than 800px (ignore noise)
    n_labels, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    cleaned = np.zeros_like(mask)
    for lbl in range(1, n_labels):
        if stats[lbl, cv2.CC_STAT_AREA] > 800:
            cleaned[labels == lbl] = 255

    return cleaned

def inpaint_mask(img_bgr, mask):
    return cv2.inpaint(img_bgr, mask, inpaintRadius=9, flags=cv2.INPAINT_TELEA)

def smooth_road(img_bgr, top_frac):
    """Extra bilateral smoothing pass on the road zone only."""
    h = img_bgr.shape[0]
    road_y = int(h * top_frac)
    result = img_bgr.copy()
    road = result[road_y:, :]
    smoothed = cv2.bilateralFilter(road, d=11, sigmaColor=60, sigmaSpace=60)
    result[road_y:, :] = smoothed
    return result

# ── Re-composite humans grounded on the road ──────────────────────────────────
print("Step 1: Re-cutting humans from original image...")
people_pil = Image.open(INPUT_PEOPLE).convert("RGBA")
bg_pil     = Image.open(INPUT_BG).convert("RGBA")

people_nobg = remove(people_pil)   # clean RGBA cutout
people_arr  = np.array(people_nobg)

# Feather edges
alpha = people_arr[:, :, 3].astype(float)
alpha_blur = cv2.GaussianBlur(alpha, (5, 5), 0)
people_arr[:, :, 3] = np.clip(alpha_blur, 0, 255).astype(np.uint8)
people_nobg = Image.fromarray(people_arr)

# Resize background to match people image
bg_resized = bg_pil.resize(people_pil.size, Image.LANCZOS)

# Find the lowest non-transparent pixel (feet level) in the cutout
alpha_ch = people_arr[:, :, 3]
non_transparent_rows = np.where(alpha_ch.max(axis=1) > 10)[0]
feet_y = int(non_transparent_rows.max()) if len(non_transparent_rows) else people_pil.height

# Road surface y-position in the background
road_y_px = int(bg_resized.height * ROAD_TOP_FRAC)

# Shift people so their feet land on the road
offset_y = road_y_px - feet_y
offset_x = (bg_resized.width - people_pil.width) // 2  # horizontally centered

print(f"  Grounding humans: feet at y={feet_y}, road at y={road_y_px}, shift={offset_y}px")

composite = bg_resized.copy().convert("RGBA")
paste_pos = (offset_x, offset_y)
composite.paste(people_nobg, paste_pos, people_nobg)

img = cv2.cvtColor(np.array(composite.convert("RGB")), cv2.COLOR_RGB2BGR)

# ── Iterative shadow removal ───────────────────────────────────────────────────
print("\nStep 2: Removing shadow blobs from road...")
for i in range(1, MAX_ITERATIONS + 1):
    smoothness = road_smoothness(img, ROAD_TOP_FRAC)
    print(f"  Iteration {i}/{MAX_ITERATIONS} — road roughness: {smoothness:.2f} (target < {SMOOTH_TARGET})")

    if smoothness <= SMOOTH_TARGET:
        print("  Road is smooth. Done.")
        break

    shadow_mask = build_shadow_mask(img, ROAD_TOP_FRAC, SHADOW_THRESH)
    n_shadow_px = int((shadow_mask > 0).sum())

    if n_shadow_px < 500:
        print(f"  No significant shadows found ({n_shadow_px}px). Smoothing only.")
        img = smooth_road(img, ROAD_TOP_FRAC)
        continue

    print(f"  Shadow mask: {n_shadow_px:,}px — inpainting...")
    img = inpaint_mask(img, shadow_mask)
    img = smooth_road(img, ROAD_TOP_FRAC)

final_smoothness = road_smoothness(img, ROAD_TOP_FRAC)
print(f"\nFinal road roughness: {final_smoothness:.2f}")

# ── Save ──────────────────────────────────────────────────────────────────────
cv2.imwrite(OUTPUT_IMAGE, img, [cv2.IMWRITE_JPEG_QUALITY, 97])
print(f"Saved → {OUTPUT_IMAGE}")
