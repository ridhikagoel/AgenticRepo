"""
Detects cars in the background of output.jpeg using YOLOv8,
then inpaints (removes) them using OpenCV. Iterates until no
cars remain or MAX_ITERATIONS is reached.
"""

import sys
import cv2
import numpy as np
from pathlib import Path
from ultralytics import YOLO

# ── Config ────────────────────────────────────────────────────────────────────
INPUT_IMAGE    = "/Users/Ridhika1/Autoresearch/output.jpeg"
OUTPUT_IMAGE   = "/Users/Ridhika1/Autoresearch/output.jpeg"   # overwrite in place
MAX_ITERATIONS = 5
CONFIDENCE     = 0.25   # lower = detect more cars
# YOLO class IDs for vehicles (COCO dataset)
VEHICLE_CLASSES = {2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}
# ──────────────────────────────────────────────────────────────────────────────

def detect_vehicles(model, img_bgr, conf):
    results = model(img_bgr, conf=conf, verbose=False)[0]
    boxes = []
    for box in results.boxes:
        cls = int(box.cls[0])
        if cls in VEHICLE_CLASSES:
            x1, y1, x2, y2 = map(int, box.xyxy[0])
            label = VEHICLE_CLASSES[cls]
            score = float(box.conf[0])
            boxes.append((x1, y1, x2, y2, label, score))
    return boxes

def build_mask(img_bgr, boxes, dilate_px=18):
    """Build a binary inpaint mask from bounding boxes, slightly dilated."""
    mask = np.zeros(img_bgr.shape[:2], dtype=np.uint8)
    for (x1, y1, x2, y2, _, _) in boxes:
        # Add padding around each box
        x1m = max(0, x1 - dilate_px)
        y1m = max(0, y1 - dilate_px)
        x2m = min(img_bgr.shape[1], x2 + dilate_px)
        y2m = min(img_bgr.shape[0], y2 + dilate_px)
        mask[y1m:y2m, x1m:x2m] = 255

    # Dilate to catch partial edges
    kernel = np.ones((dilate_px, dilate_px), np.uint8)
    mask = cv2.dilate(mask, kernel, iterations=1)
    return mask

def inpaint(img_bgr, mask):
    """Fill masked regions using Navier-Stokes inpainting."""
    return cv2.inpaint(img_bgr, mask, inpaintRadius=7, flags=cv2.INPAINT_TELEA)

# ── Load model (downloads ~6MB on first run) ──────────────────────────────────
print("Loading YOLOv8 model...")
model = YOLO("yolov8n.pt")   # nano model — fast, free, no API

# ── Load image ────────────────────────────────────────────────────────────────
if not Path(INPUT_IMAGE).exists():
    print(f"Not found: {INPUT_IMAGE}")
    sys.exit(1)

img = cv2.imread(INPUT_IMAGE)
print(f"Image loaded: {img.shape[1]}x{img.shape[0]}px")

# ── Iterative removal loop ────────────────────────────────────────────────────
for i in range(1, MAX_ITERATIONS + 1):
    print(f"\n── Iteration {i}/{MAX_ITERATIONS} ──")

    boxes = detect_vehicles(model, img, CONFIDENCE)

    if not boxes:
        print("No vehicles detected. Done.")
        break

    print(f"Detected {len(boxes)} vehicle(s):")
    for (x1, y1, x2, y2, label, score) in boxes:
        print(f"  {label} ({score:.0%}) at [{x1},{y1} → {x2},{y2}]")

    mask = build_mask(img, boxes)
    img  = inpaint(img, mask)
    print("Inpainted.")

    # After last iteration, check again
    if i == MAX_ITERATIONS:
        remaining = detect_vehicles(model, img, CONFIDENCE)
        if remaining:
            print(f"\nWarning: {len(remaining)} vehicle(s) still detected after {MAX_ITERATIONS} iterations.")
            print("You can re-run the script or lower CONFIDENCE to catch more.")
        else:
            print("\nAll vehicles removed.")

# ── Save ──────────────────────────────────────────────────────────────────────
cv2.imwrite(OUTPUT_IMAGE, img, [cv2.IMWRITE_JPEG_QUALITY, 97])
print(f"\nSaved → {OUTPUT_IMAGE}")
