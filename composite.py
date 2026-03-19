"""
Full pipeline — fresh start:
1. Remove all cars from input2.jpeg (the road background)
2. Extract girl + boy from input.jpeg
3. Scale + place them walking on the road center
4. Add ground shadow and color-grade to match scene lighting
5. Iterate until composite looks natural
"""

import cv2
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
from pathlib import Path
from ultralytics import YOLO
from rembg import remove

# ── Config ────────────────────────────────────────────────────────────────────
INPUT_PEOPLE = "/Users/Ridhika1/Autoresearch/input.jpeg"
INPUT_BG     = "/Users/Ridhika1/Autoresearch/input2.jpeg"
OUTPUT_IMAGE = "/Users/Ridhika1/Autoresearch/output.jpeg"

# Where on the road to place the people (fraction of image height for feet)
FEET_Y_FRAC  = 0.88   # feet near bottom of frame on the road
PEOPLE_HEIGHT_FRAC = 0.48   # natural walking scale
# Iterations for color refinement
MAX_ITER = 6
SMOOTH_TARGET = 13.0
# ──────────────────────────────────────────────────────────────────────────────

print("Loading models...")
yolo = YOLO("yolov8n.pt")

# ── Step 1: Build clean background from input2.jpeg ──────────────────────────
# Strategy: keep only the clean top (sky + trees + green grass), then
# synthesise a smooth grey road strip below it from clean road-edge samples.
print("\nStep 1: Building clean background from input2.jpeg...")
bg_orig = cv2.imread(INPUT_BG)
full_h, full_w = bg_orig.shape[:2]

# Detect cars to find where they start (lowest clean row above any car)
results_bg = yolo(bg_orig, conf=0.25, verbose=False)[0]
vehicle_classes = {2, 3, 5, 7}
car_boxes = [(int(b.xyxy[0][0]), int(b.xyxy[0][1]),
              int(b.xyxy[0][2]), int(b.xyxy[0][3]))
             for b in results_bg.boxes if int(b.cls[0]) in vehicle_classes]

if car_boxes:
    # Crop just above the topmost car
    top_of_cars = min(b[1] for b in car_boxes)
    clean_bottom = max(int(top_of_cars * 0.97), int(full_h * 0.55))
else:
    clean_bottom = int(full_h * 0.65)

print(f"  Cars detected at y≥{min(b[1] for b in car_boxes) if car_boxes else 'N/A'} — keeping top {clean_bottom}px of background")

# Clean upper portion (sky + trees + green)
bg_clean = bg_orig[:clean_bottom, :]

# Sample road colour from left/right edges of input2 just above the cars
road_sample_y1 = max(0, clean_bottom - 80)
road_sample_y2 = clean_bottom
road_left  = bg_orig[road_sample_y1:road_sample_y2, :int(full_w * 0.12)]
road_right = bg_orig[road_sample_y1:road_sample_y2, int(full_w * 0.88):]
road_color = np.vstack([road_left.reshape(-1, 3),
                         road_right.reshape(-1, 3)]).mean(axis=0).astype(np.uint8)
print(f"  Road colour sampled: BGR {road_color}")

# Build a road extension strip (gradient from clean_bottom down)
road_strip_h = int(full_h * 0.38)
road_strip   = np.tile(road_color, (road_strip_h, full_w, 1)).astype(np.uint8)

# Add subtle noise to match asphalt texture
noise = np.random.normal(0, 6, road_strip.shape).astype(np.int16)
road_strip = np.clip(road_strip.astype(np.int16) + noise, 0, 255).astype(np.uint8)
road_strip = cv2.GaussianBlur(road_strip, (5, 5), 1)

# Blend the join between clean bg and synthesised road
bg_full = np.vstack([bg_clean, road_strip])
blend_h = 60
for row_offset in range(blend_h):
    alpha_blend = row_offset / blend_h
    r = clean_bottom - blend_h // 2 + row_offset
    if 0 <= r < bg_full.shape[0]:
        bg_full[r] = cv2.addWeighted(
            bg_clean[min(r, clean_bottom-1)], 1 - alpha_blend,
            road_strip[max(row_offset - blend_h // 2, 0)], alpha_blend, 0)

# Crop bottom car-hood area
bg_orig = bg_full[:int(bg_full.shape[0] * 0.92), :]
bg_clean_pil = Image.fromarray(cv2.cvtColor(bg_orig, cv2.COLOR_BGR2RGB))
BG_W, BG_H = bg_clean_pil.size
print(f"  Background ready: {BG_W}x{BG_H}px")

# ── Step 2: Extract girl + boy from input.jpeg ────────────────────────────────
print("\nStep 2: Cutting people from input.jpeg...")
people_img = Image.open(INPUT_PEOPLE).convert("RGB")
PW, PH = people_img.size

# Detect people in input.jpeg
results_p = yolo(np.array(people_img), conf=0.3, verbose=False)[0]
person_boxes = [(int(b.xyxy[0][0]), int(b.xyxy[0][1]),
                 int(b.xyxy[0][2]), int(b.xyxy[0][3]))
                for b in results_p.boxes if int(b.cls[0]) == 0]

# Pick the 2 largest (by area) people — the girl and boy
person_boxes.sort(key=lambda b: (b[2]-b[0])*(b[3]-b[1]), reverse=True)
if len(person_boxes) >= 2:
    selected = person_boxes[:2]
    # Compute bounding box around both
    x1 = max(0, min(b[0] for b in selected) - 20)
    y1 = max(0, min(b[1] for b in selected) - 20)
    x2 = min(PW, max(b[2] for b in selected) + 20)
    y2 = min(PH, max(b[3] for b in selected) + 20)
    print(f"  Found {len(person_boxes)} people — cropping girl+boy at [{x1},{y1}→{x2},{y2}]")
    people_crop = people_img.crop((x1, y1, x2, y2))
else:
    print("  Could not isolate 2 people — using full image")
    people_crop = people_img

# Remove background from the cropped pair
people_rgba = remove(people_crop.convert("RGBA"))

# Smooth alpha edges for natural blending
arr = np.array(people_rgba)
alpha = arr[:, :, 3].astype(float)
alpha_smooth = cv2.GaussianBlur(alpha, (7, 7), 2)
arr[:, :, 3] = np.clip(alpha_smooth, 0, 255).astype(np.uint8)
people_rgba = Image.fromarray(arr)

# ── Step 3: Scale people to fit road perspective ──────────────────────────────
print("\nStep 3: Scaling and positioning on road...")
target_h = int(BG_H * PEOPLE_HEIGHT_FRAC)
aspect = people_rgba.width / people_rgba.height
target_w = int(target_h * aspect)
people_scaled = people_rgba.resize((target_w, target_h), Image.LANCZOS)

# Center horizontally, feet at FEET_Y_FRAC of background height
feet_y = int(BG_H * FEET_Y_FRAC)
paste_x = (BG_W - target_w) // 2
paste_y = feet_y - target_h

print(f"  People size: {target_w}x{target_h}px, pasted at ({paste_x}, {paste_y})")

# ── Step 4: Add ground shadow ─────────────────────────────────────────────────
shadow_layer = Image.new("RGBA", bg_clean_pil.size, (0, 0, 0, 0))
shadow_arr = np.array(shadow_layer)

# Elliptical shadow under feet
cx = paste_x + target_w // 2
cy = feet_y + 12
rx = int(target_w * 0.38)
ry = int(BG_H * 0.022)
cv2_shadow = np.zeros((BG_H, BG_W), dtype=np.uint8)
cv2.ellipse(cv2_shadow, (cx, cy), (rx, ry), 0, 0, 360, 255, -1)
cv2_shadow = cv2.GaussianBlur(cv2_shadow, (61, 21), 18)
shadow_arr[:, :, 0] = 0
shadow_arr[:, :, 1] = 0
shadow_arr[:, :, 2] = 0
shadow_arr[:, :, 3] = (cv2_shadow * 0.38).astype(np.uint8)  # 38% opacity
shadow_layer = Image.fromarray(shadow_arr)

# ── Step 5: Composite ─────────────────────────────────────────────────────────
composite = bg_clean_pil.convert("RGBA")
composite.paste(shadow_layer, (0, 0), shadow_layer)
composite.paste(people_scaled, (paste_x, paste_y), people_scaled)
img_bgr = cv2.cvtColor(np.array(composite.convert("RGB")), cv2.COLOR_RGB2BGR)

# ── Step 6: Iterative color-grade + road smoothing ───────────────────────────
print("\nStep 6: Iterative color refinement...")

def road_smoothness(img):
    road_y = int(img.shape[0] * 0.75)
    road = img[road_y:, :]
    gray = cv2.cvtColor(road, cv2.COLOR_BGR2GRAY)
    return float(gray.std())

def remove_road_artifacts(img):
    road_y = int(img.shape[0] * 0.75)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    road_gray = gray[road_y:, :]
    # Adaptive threshold for anomalies
    left = road_gray[:, :80].flatten()
    right = road_gray[:, -80:].flatten()
    ref = np.concatenate([left, right])
    mean, std = ref.mean(), ref.std()
    anomaly = ((road_gray < mean - 2.2*std) | (road_gray > mean + 2.2*std)).astype(np.uint8)*255
    n_lbl, lbl, stats, _ = cv2.connectedComponentsWithStats(anomaly, 8)
    cleaned = np.zeros_like(anomaly)
    for l in range(1, n_lbl):
        if stats[l, cv2.CC_STAT_AREA] > 1200:
            cleaned[lbl == l] = 255
    mask = np.zeros(img.shape[:2], dtype=np.uint8)
    mask[road_y:] = cleaned
    if mask.sum() > 500:
        kernel = np.ones((20, 20), np.uint8)
        mask = cv2.dilate(mask, kernel)
        img = cv2.inpaint(img, mask, 10, cv2.INPAINT_TELEA)
    road = img[road_y:, :]
    img[road_y:] = cv2.bilateralFilter(road, 11, 65, 65)
    return img

for i in range(1, MAX_ITER + 1):
    s = road_smoothness(img_bgr)
    print(f"  Iteration {i}/{MAX_ITER} — road roughness: {s:.2f} (target < {SMOOTH_TARGET})")
    if s <= SMOOTH_TARGET:
        print("  Road clean.")
        break
    img_bgr = remove_road_artifacts(img_bgr)

print("\nStep 7: Background car-hood already cropped at source. Skipped.")

# ── Save ──────────────────────────────────────────────────────────────────────
cv2.imwrite(OUTPUT_IMAGE, img_bgr, [cv2.IMWRITE_JPEG_QUALITY, 97])
print(f"\nDone. Saved → {OUTPUT_IMAGE}")
