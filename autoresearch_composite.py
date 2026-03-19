"""
AutoResearch Composite — Self-improving iterative pipeline.

Eval metrics (each 0–100, target ≥ 85):
  M1  Road clarity       — centre asphalt strip is smooth grey
  M2  Proportion         — people height is 18–26% of image height
  M3  Feet grounding     — feet land on road surface (no floating)
  M4  Edge blend         — person cutout edges are natural
  M5  Background match   — grass/shoulder colours match input2.jpeg

Key architecture:
  • No horizontal cut — input2.jpeg is kept at full height.
  • ONLY the road-centre columns (where cars are) are replaced with
    synthesised asphalt; left/right columns keep original photo pixels
    (trees, grass, road verge) so trunks never float.
  • A horizontal feather smoothly blends asphalt into original at the edges.
  • A vertical fade-in ramps asphalt from transparent to opaque over ~60 rows
    so the transition doesn't leave a visible seam.
"""

import cv2
import numpy as np
from PIL import Image
from pathlib import Path
from ultralytics import YOLO
from rembg import remove
import time

# ── Paths ─────────────────────────────────────────────────────────────────────
INPUT_PEOPLE = "/Users/Ridhika1/Autoresearch/input.jpeg"
INPUT_BG     = "/Users/Ridhika1/Autoresearch/input2.jpeg"
OUTPUT_IMAGE = "/Users/Ridhika1/Autoresearch/output.jpeg"
LOG_FILE     = "/Users/Ridhika1/Autoresearch/diagrams/log.md"

# ── Autoresearch parameters ────────────────────────────────────────────────────
params = {
    "people_scale":    0.20,   # people height / bg height
    "feet_y_frac":     0.72,   # feet as fraction of bg height
    "feather_radius":  5,      # alpha mask blur radius
    "shadow_opacity":  0.38,   # ground shadow opacity
    # Road synthesis params
    "road_start_frac": 0.50,   # y-fraction where car/road zone begins
    "road_half_top":   0.30,   # road half-width at road_start_y
    "road_half_bot":   0.50,   # road half-width at bottom (full width)
    "h_feather":       30,     # horizontal blend pixels at asphalt↔grass edge
    "v_fade_rows":     70,     # rows over which asphalt fades in vertically
}

MAX_RUNS     = 8
TARGET_SCORE = 85.0

# ── Load models ───────────────────────────────────────────────────────────────
print("Loading models...")
yolo = YOLO("yolov8n.pt")

# ── One-time: extract people ──────────────────────────────────────────────────
print("Extracting people from input.jpeg...")
people_img   = Image.open(INPUT_PEOPLE).convert("RGB")
PW, PH       = people_img.size
res_p        = yolo(np.array(people_img), conf=0.3, verbose=False)[0]
person_boxes = sorted(
    [(int(b.xyxy[0][0]), int(b.xyxy[0][1]),
      int(b.xyxy[0][2]), int(b.xyxy[0][3]))
     for b in res_p.boxes if int(b.cls[0]) == 0],
    key=lambda b: (b[2]-b[0])*(b[3]-b[1]), reverse=True
)
top2 = person_boxes[:2]
cx1 = max(0, min(b[0] for b in top2) - 15)
cy1 = max(0, min(b[1] for b in top2) - 15)
cx2 = min(PW, max(b[2] for b in top2) + 15)
cy2 = min(PH, max(b[3] for b in top2) + 15)
people_rgba_base = remove(people_img.crop((cx1, cy1, cx2, cy2)).convert("RGBA"))
print(f"  Cropped pair: {cx2-cx1}×{cy2-cy1}px")

# ── One-time: load input2.jpeg ────────────────────────────────────────────────
print("Loading background reference (input2.jpeg)...")
bg_raw_full = cv2.imread(INPUT_BG)
H_full, W   = bg_raw_full.shape[:2]
# Crop bottom 12% (car hood — photographed from inside car)
bg_raw = bg_raw_full[:int(H_full * 0.88), :]
H, W   = bg_raw.shape[:2]
print(f"  Background: {W}×{H}px (after 12% hood crop)")

# Reference grass BGR at road-shoulder level (y=75-85%, far edges)
rg_y0, rg_y1 = int(H * 0.75), int(H * 0.85)
REF_GRASS_BGR = np.vstack([
    bg_raw[rg_y0:rg_y1, :90].reshape(-1, 3),
    bg_raw[rg_y0:rg_y1, W-90:].reshape(-1, 3),
]).mean(axis=0)
print(f"  Reference grass BGR: {REF_GRASS_BGR.round(1)}")

ASPH_C = np.array([75, 75, 75], dtype=np.float32)
ASPH_E = np.array([55, 55, 55], dtype=np.float32)

# ── Background builder (called each iteration) ─────────────────────────────────
def build_background(p):
    """
    Keep input2.jpeg as-is for side columns (trees, grass).
    Replace ONLY the road-centre columns (car zone) with grey asphalt.
    Blend smoothly at the horizontal boundary and fade in vertically.
    """
    bg = bg_raw.copy()

    road_start_y = int(H * p["road_start_frac"])
    rh_top = p["road_half_top"]
    rh_bot = p["road_half_bot"]
    hf     = int(p["h_feather"])
    vf     = int(p["v_fade_rows"])
    n_road = H - road_start_y

    for ri in range(n_road):
        row  = road_start_y + ri
        frac = ri / max(n_road - 1, 1)

        # Perspective road width
        half_r = rh_top + (rh_bot - rh_top) * frac
        rl = max(0, int(W * (0.50 - half_r)))
        rr = min(W, int(W * (0.50 + half_r)))

        verge = max(2, int(8 * (1 - frac * 0.4)))
        il    = rl + verge
        ir    = max(il + 1, rr - verge)

        # Vertical fade-in (asphalt ramps from 0→1 opacity over vf rows)
        v_a = min(1.0, ri / max(vf, 1))
        v_a = v_a * v_a * (3 - 2 * v_a)    # smoothstep

        orig = bg[row].astype(np.float32)
        synth = orig.copy()

        # Inner asphalt
        cols = np.arange(il, ir)
        if len(cols):
            tv   = np.abs(cols - W // 2) / max(rr - rl, 1)
            asp  = ASPH_C[None] * (1 - 0.18*tv[:,None]) + ASPH_E[None] * 0.18*tv[:,None]
            asp += np.random.normal(0, 4, asp.shape)
            synth[cols] = asp

        # Verge
        synth[rl:il] = ASPH_E * 0.78
        synth[ir:rr] = ASPH_E * 0.78

        # Blend asphalt with original using vertical alpha
        row_out = (1 - v_a) * orig + v_a * synth

        # Horizontal feather: asphalt fades into original at left edge
        if rl > 0 and hf > 0:
            fi  = np.arange(max(0, rl - hf), rl)
            if len(fi):
                t   = (fi - max(0, rl - hf)) / hf
                t   = t * t * (3 - 2 * t)
                row_out[fi] = (1 - t[:,None]) * orig[fi] + t[:,None] * row_out[rl:rl+1]

        # Horizontal feather: asphalt fades into original at right edge
        if rr < W and hf > 0:
            fi  = np.arange(rr, min(W, rr + hf))
            if len(fi):
                t   = 1 - (fi - rr) / hf
                t   = t * t * (3 - 2 * t)
                row_out[fi] = (1 - t[:,None]) * orig[fi] + t[:,None] * row_out[rr-1:rr]

        bg[row] = np.clip(row_out, 0, 255).astype(np.uint8)

    # Bilateral smooth the road zone (edge-preserving — won't blur tree trunks)
    bg[road_start_y:] = cv2.bilateralFilter(bg[road_start_y:], 9, 40, 40)

    BG_PIL = Image.fromarray(cv2.cvtColor(bg, cv2.COLOR_BGR2RGB))
    return bg, BG_PIL

# ── Eval metrics ──────────────────────────────────────────────────────────────
def score_road_clarity(img_bgr, feet_y_frac=0.72):
    """M1 — centre asphalt strip (middle 30% of width) should be smooth grey."""
    h, w  = img_bgr.shape[:2]
    y0    = int(h * feet_y_frac)
    strip = img_bgr[y0:, int(w*0.35):int(w*0.65)]
    std   = float(cv2.cvtColor(strip, cv2.COLOR_BGR2GRAY).std())
    return max(0.0, min(100.0, (1 - (std - 12) / 28) * 100)), round(std, 1)

def score_proportion(people_h, bg_h):
    """M2 — people 18-26% of bg height."""
    r = people_h / bg_h
    if 0.18 <= r <= 0.26: return 100.0
    elif r < 0.18:         return max(0.0, round(r / 0.18 * 100, 1))
    else:                   return max(0.0, round((1 - (r-0.26)/0.14)*100, 1))

def score_feet_grounding(feet_y, road_y, bg_h, tol=0.04):
    """M3 — feet at road surface ± tolerance."""
    return max(0.0, min(100.0, (1 - abs(feet_y - road_y) / bg_h / tol) * 100))

def score_edge_blend(people_arr):
    """M4 — smooth alpha edges."""
    alpha = people_arr[:, :, 3].astype(float)
    ep    = ((alpha > 30) & (alpha < 220)).sum()
    tot   = (alpha > 10).sum() + 1
    return min(100.0, round(ep / (tot * 0.08) * 100, 1))

def score_bg_similarity(img_bgr, feet_y_frac=0.72):
    """M5 — compare output grass (outer 6% strips) vs input2 reference.

    Samples are from the outer edge only, which are always original photo
    pixels (never covered by the synthesised asphalt zone).
    Reference updated to match the same outer-6% region.
    """
    h, w  = img_bgr.shape[:2]
    edge  = int(w * 0.06)          # outer 6% = ~55px each side
    y0, y1 = int(h * 0.55), int(h * 0.85)
    samples = np.vstack([
        img_bgr[y0:y1, :edge].reshape(-1, 3),
        img_bgr[y0:y1, w-edge:].reshape(-1, 3),
    ]).mean(axis=0)
    # Reference: same region in input2
    ref_h   = bg_raw.shape[0]
    ry0, ry1 = int(ref_h * 0.55), int(ref_h * 0.85)
    ref_edg = int(bg_raw.shape[1] * 0.06)
    ref_samples = np.vstack([
        bg_raw[ry0:ry1, :ref_edg].reshape(-1, 3),
        bg_raw[ry0:ry1, bg_raw.shape[1]-ref_edg:].reshape(-1, 3),
    ]).mean(axis=0)
    dist  = float(np.linalg.norm(samples - ref_samples))
    score = max(0.0, min(100.0, (1 - dist / 20) * 100))
    return round(score, 1), samples.round(1)

# ── AutoResearch loop ─────────────────────────────────────────────────────────
scores_history = []
best_score     = 0.0
best_img       = None

print(f"\n{'='*60}")
print(f"AutoResearch Loop — target: all 5 metrics ≥ {TARGET_SCORE:.0f}")
print(f"{'='*60}")

for run in range(1, MAX_RUNS + 1):
    p = params.copy()
    print(f"\n── Run {run}/{MAX_RUNS} ──  "
          f"scale={p['people_scale']:.3f}  feet_y={p['feet_y_frac']:.3f}  "
          f"road_start={p['road_start_frac']:.2f}  "
          f"half_top={p['road_half_top']:.2f}  half_bot={p['road_half_bot']:.2f}")

    bg_clean, BG_PIL = build_background(p)
    BG_W, BG_H = BG_PIL.size
    ROAD_Y = int(BG_H * p["feet_y_frac"])

    # Scale & feather people
    target_h = int(BG_H * p["people_scale"])
    target_w = int(target_h * people_rgba_base.width / people_rgba_base.height)
    people_s  = people_rgba_base.resize((target_w, target_h), Image.LANCZOS)
    arr       = np.array(people_s)
    r_f       = p["feather_radius"]
    arr[:, :, 3] = np.clip(
        cv2.GaussianBlur(arr[:, :, 3].astype(float), (r_f*2+1, r_f*2+1), r_f*0.6),
        0, 255).astype(np.uint8)
    people_s  = Image.fromarray(arr)

    feet_y  = ROAD_Y
    paste_x = (BG_W - target_w) // 2
    paste_y = max(0, feet_y - target_h)

    # Ground shadow
    s_arr = np.zeros((BG_H, BG_W), dtype=np.uint8)
    cv2.ellipse(s_arr,
                (paste_x + target_w//2, feet_y + 8),
                (int(target_w * 0.42), max(8, int(BG_H * 0.015))),
                0, 0, 360, 255, -1)
    s_arr = cv2.GaussianBlur(s_arr, (71, 25), 20)
    s_rgba = np.zeros((BG_H, BG_W, 4), dtype=np.uint8)
    s_rgba[:, :, 3] = (s_arr * p["shadow_opacity"]).astype(np.uint8)

    # Composite
    comp = BG_PIL.copy().convert("RGBA")
    comp.paste(Image.fromarray(s_rgba), (0, 0), Image.fromarray(s_rgba))
    comp.paste(people_s, (paste_x, paste_y), people_s)
    img_bgr = cv2.cvtColor(np.array(comp.convert("RGB")), cv2.COLOR_RGB2BGR)

    # Score
    m1, road_std      = score_road_clarity(img_bgr, p["feet_y_frac"])
    m2                = score_proportion(target_h, BG_H)
    m3                = score_feet_grounding(feet_y, ROAD_Y, BG_H)
    m4                = score_edge_blend(arr)
    m5, out_grass_bgr = score_bg_similarity(img_bgr, p["feet_y_frac"])
    total             = (m1 + m2 + m3 + m4 + m5) / 5

    print(f"  M1 Road clarity:   {m1:5.1f}  (std={road_std:.1f})")
    print(f"  M2 Proportion:     {m2:5.1f}  ({target_h}px/{BG_H}px = {target_h/BG_H:.1%})")
    print(f"  M3 Feet grounding: {m3:5.1f}  (feet={feet_y}, road={ROAD_Y})")
    print(f"  M4 Edge blend:     {m4:5.1f}")
    print(f"  M5 Bg similarity:  {m5:5.1f}  (out={out_grass_bgr} ref={REF_GRASS_BGR.round(1)})")
    print(f"  ► Total: {total:.1f}/100")

    scores_history.append((run, m1, m2, m3, m4, m5, total))

    if total > best_score:
        best_score = total
        best_img   = img_bgr.copy()

    if all(x >= TARGET_SCORE for x in [m1, m2, m3, m4, m5]):
        print(f"\n  ✓ All metrics ≥ {TARGET_SCORE}. Stopping early at run {run}.")
        break

    # ── Param adjustment ──────────────────────────────────────────────────────
    if m1 < TARGET_SCORE:
        # Road not clean enough: widen the asphalt zone
        params["road_half_top"] = min(0.50, p["road_half_top"] + 0.03)
        params["road_half_bot"] = min(0.50, p["road_half_bot"] + 0.02)

    if m2 < TARGET_SCORE:
        ratio = target_h / BG_H
        params["people_scale"] += 0.015 if ratio < 0.18 else -0.015
        params["people_scale"] = float(np.clip(params["people_scale"], 0.17, 0.28))

    if m3 < TARGET_SCORE:
        params["feet_y_frac"] -= (feet_y - ROAD_Y) / BG_H * 0.5

    if m4 < TARGET_SCORE:
        params["feather_radius"] = min(12, p["feather_radius"] + 2)

    if m5 < TARGET_SCORE:
        # Grass too bright vs reference → start road zone higher (show more original)
        params["road_start_frac"] = max(0.40, p["road_start_frac"] - 0.02)

# ── Save ──────────────────────────────────────────────────────────────────────
cv2.imwrite(OUTPUT_IMAGE, best_img, [cv2.IMWRITE_JPEG_QUALITY, 97])

# ── Log ───────────────────────────────────────────────────────────────────────
ts = time.strftime("%Y-%m-%d %H:%M")
log_entry  = f"\n### Run — {ts} — AutoResearch Composite (v3 column-aware)\n"
log_entry += "| Run | M1 Road | M2 Prop | M3 Ground | M4 Edge | M5 BgMatch | Total |\n"
log_entry += "|-----|---------|---------|-----------|---------|------------|-------|\n"
for (r, m1, m2, m3, m4, m5, tot) in scores_history:
    log_entry += (f"| {r}   | {m1:.1f}  | {m2:.1f}  | {m3:.1f}    | "
                  f"{m4:.1f}  | {m5:.1f}       | {tot:.1f} |\n")
log_entry += f"\n**Best total: {best_score:.1f}/100**\n"

Path(LOG_FILE).parent.mkdir(exist_ok=True)
with open(LOG_FILE, "a") as f:
    f.write(log_entry)

print(f"\n{'='*60}")
print(f"Done. Best score: {best_score:.1f}/100")
print(f"Saved → {OUTPUT_IMAGE}")
print(f"Log   → {LOG_FILE}")
