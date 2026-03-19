"""
Background replacement with iterative refinement.

- input.jpeg  : photo with humans whose background you want to replace
- input2.jpeg : photo whose background you want to use
- output.jpeg : result — humans from input.jpeg on background from input2.jpeg

Runs up to MAX_ITERATIONS passes, stopping early when background
similarity score reaches TARGET_SCORE (0–100).
"""

import sys
import numpy as np
import cv2
from PIL import Image, ImageEnhance, ImageFilter
from pathlib import Path
from rembg import remove

# ── Config ────────────────────────────────────────────────────────────────────
INPUT_PEOPLE  = "/Users/Ridhika1/Autoresearch/input.jpeg"
INPUT_BG      = "/Users/Ridhika1/Autoresearch/input2.jpeg"
OUTPUT_IMAGE  = "/Users/Ridhika1/Autoresearch/output.jpeg"
MAX_ITERATIONS = 10
TARGET_SCORE   = 92.0   # stop when background similarity hits this (0–100)
# ──────────────────────────────────────────────────────────────────────────────

def load(path):
    img = Image.open(path).convert("RGBA")
    return img

def bg_similarity(composite: Image.Image, target_bg: Image.Image, mask: Image.Image) -> float:
    """
    Compare the background region of the composite against target_bg.
    Uses the alpha mask to identify background pixels.
    Returns a score 0–100 (100 = perfect match).
    """
    comp = np.array(composite.convert("RGB")).astype(float)
    tgt  = np.array(target_bg.resize(composite.size).convert("RGB")).astype(float)
    alpha = np.array(mask.convert("L")).astype(float) / 255.0

    # Background pixels = where alpha is close to 0
    bg_mask = (1.0 - alpha) > 0.5

    if bg_mask.sum() == 0:
        return 0.0

    diff = np.abs(comp - tgt)
    bg_diff = diff[bg_mask]
    mean_diff = bg_diff.mean()          # 0 (perfect) – 255 (worst)
    score = max(0.0, 100.0 - (mean_diff / 255.0) * 100.0)
    return round(score, 2)

def match_color(source: Image.Image, target: Image.Image, mask: Image.Image) -> Image.Image:
    """
    Shift the color/brightness of the background region of source
    to better match target's background.
    """
    src = np.array(source.convert("RGB")).astype(float)
    tgt = np.array(target.resize(source.size).convert("RGB")).astype(float)
    alpha = np.array(mask.convert("L")).astype(float) / 255.0
    bg_mask = (1.0 - alpha) > 0.5

    result = src.copy()
    for c in range(3):
        src_mean = src[:, :, c][bg_mask].mean() + 1e-6
        tgt_mean = tgt[:, :, c][bg_mask].mean() + 1e-6
        ratio = tgt_mean / src_mean
        # Clamp ratio so we don't over-correct
        ratio = np.clip(ratio, 0.7, 1.4)
        result[:, :, c][bg_mask] = np.clip(src[:, :, c][bg_mask] * ratio, 0, 255)

    return Image.fromarray(result.astype(np.uint8)).convert("RGBA")

def blend_edges(composite: np.ndarray, alpha: np.ndarray, radius: int = 3) -> np.ndarray:
    """Feather the edges of the alpha mask for a natural blend."""
    kernel = np.ones((radius * 2 + 1, radius * 2 + 1), np.float32)
    kernel /= kernel.sum()
    smooth = cv2.filter2D(alpha.astype(np.float32), -1, kernel)
    smooth = np.clip(smooth, 0, 255).astype(np.uint8)
    result = composite.copy()
    result[:, :, 3] = smooth
    return result

# ── Load images ───────────────────────────────────────────────────────────────
for p in [INPUT_PEOPLE, INPUT_BG]:
    if not Path(p).exists():
        print(f"Not found: {p}")
        sys.exit(1)

print("Loading images...")
people_img = load(INPUT_PEOPLE)
bg_img     = load(INPUT_BG)

# Resize background to match people image size
bg_resized = bg_img.resize(people_img.size, Image.LANCZOS)

# ── Step 1: Remove background from people image (runs once) ───────────────────
print("Removing background from input.jpeg (downloading model on first run ~170MB)...")
people_nobg = remove(people_img)   # RGBA — humans on transparent background
print("Background removed.")

# Smooth the alpha mask edges for a natural composite
people_arr = np.array(people_nobg)
people_arr = blend_edges(people_arr, people_arr[:, :, 3], radius=2)
people_nobg = Image.fromarray(people_arr)

# ── Iterative refinement loop ─────────────────────────────────────────────────
current_bg = bg_resized.copy()
score = 0.0

for i in range(1, MAX_ITERATIONS + 1):
    print(f"\n── Iteration {i}/{MAX_ITERATIONS} ──")

    # Composite: paste humans onto current background
    composite = current_bg.copy().convert("RGBA")
    composite.paste(people_nobg, (0, 0), people_nobg)

    # Score how well the background region matches input2
    score = bg_similarity(composite, bg_resized, people_nobg)
    print(f"Background similarity score: {score}/100")

    if score >= TARGET_SCORE:
        print(f"Target score {TARGET_SCORE} reached. Stopping.")
        break

    # Refine: color-match the composite background toward target
    composite = match_color(composite, bg_resized, people_nobg)

    # Extra sharpness pass on humans each iteration
    comp_arr = np.array(composite)
    alpha_ch = comp_arr[:, :, 3]
    fg_mask  = alpha_ch > 128

    pil_rgb = Image.fromarray(comp_arr[:, :, :3])
    pil_rgb = pil_rgb.filter(ImageFilter.UnsharpMask(radius=1, percent=80, threshold=3))
    comp_arr[:, :, :3] = np.array(pil_rgb)
    composite = Image.fromarray(comp_arr)

    current_bg = composite

# ── Save final result ─────────────────────────────────────────────────────────
final = composite.convert("RGB")
final.save(OUTPUT_IMAGE, "JPEG", quality=97)
print(f"\nDone. Final score: {score}/100")
print(f"Saved → {OUTPUT_IMAGE}")
