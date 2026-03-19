# Image Enhancement Prompt — v1

**Version:** 1
**Score history:** (no runs yet)

---

## Purpose

Given a user-supplied image, use the Nano Banana API (Google Gemini image editing) to enhance the clarity of all human figures in the picture. The goal is maximum sharpness, detail, and visibility of people — faces, body outlines, and posture — without altering the background or non-human elements more than necessary.

---

## Active Prompt

Send the following editing instruction to Nano Banana along with the input image:

```
Enhance all human figures in this image so they are as clear and sharp as possible.
Sharpen facial features, body outlines, clothing detail, and skin texture for every person visible.
Increase local contrast around people to separate them from the background.
Reduce any blur, noise, or pixelation specifically on human subjects.
Preserve the background, colors, and overall composition of the original image.
Do not add, remove, or reposition any people.
Do not alter non-human objects beyond what is needed to improve human clarity.
```

---

## How to Call Nano Banana (Free — 50 images, no API key)

**Free endpoint:** `https://api.felo.ai/v1/gemini-image-gen`
**Auth:** `Bearer free` (no signup, no credit card)
**Quota:** ~50 free images, rate limit 1–5 requests/min

---

### Python (recommended)

```python
import requests
import base64
import json
from pathlib import Path

INPUT_IMAGE = "input.jpg"   # ← change to your image path
OUTPUT_IMAGE = "output.jpg"

# Encode local image to base64
image_b64 = base64.b64encode(Path(INPUT_IMAGE).read_bytes()).decode()

url = "https://api.felo.ai/v1/gemini-image-gen"
headers = {
    "Content-Type": "application/json",
    "Authorization": "Bearer free"
}
payload = {
    "model": "gemini-3-pro-image-preview",
    "resolution": "2048x2048",
    "image": image_b64,                  # input image as base64
    "prompt": (
        "Enhance all human figures in this image so they are as clear and sharp as possible. "
        "Sharpen facial features, body outlines, clothing detail, and skin texture for every person visible. "
        "Increase local contrast around people to separate them from the background. "
        "Reduce any blur, noise, or pixelation specifically on human subjects. "
        "Preserve the background, colors, and overall composition exactly. "
        "Do not add, remove, or reposition any people. "
        "Do not alter non-human objects beyond what is needed to improve human clarity."
    )
}

response = requests.post(url, json=payload, headers=headers)
result = response.json()

# Save the returned image
img_data = base64.b64decode(result["image"])
Path(OUTPUT_IMAGE).write_bytes(img_data)
print(f"Saved enhanced image → {OUTPUT_IMAGE}")
```

---

### JavaScript / Node.js

```javascript
const fs = require("fs");

const inputImage = "input.jpg";   // ← change to your image path
const outputImage = "output.jpg";

const imageB64 = fs.readFileSync(inputImage).toString("base64");

fetch("https://api.felo.ai/v1/gemini-image-gen", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer free"
  },
  body: JSON.stringify({
    model: "gemini-3-pro-image-preview",
    resolution: "2048x2048",
    image: imageB64,
    prompt:
      "Enhance all human figures in this image so they are as clear and sharp as possible. " +
      "Sharpen facial features, body outlines, clothing detail, and skin texture for every person visible. " +
      "Increase local contrast around people to separate them from the background. " +
      "Reduce any blur, noise, or pixelation specifically on human subjects. " +
      "Preserve the background, colors, and overall composition exactly. " +
      "Do not add, remove, or reposition any people."
  })
})
  .then(r => r.json())
  .then(data => {
    fs.writeFileSync(outputImage, Buffer.from(data.image, "base64"));
    console.log(`Saved enhanced image → ${outputImage}`);
  });
```

---

### Fallback if free endpoint is down

Free proxies can go offline. If `api.felo.ai` stops responding, sign up at [nanobanana.io](https://nanobanana.io) (10 free credits) or [CalStudio](https://calstudio.com) (50 free, no-code dashboard) as backup.

---

## Eval Criteria (same four constraints apply to output image)

After enhancement, verify:

1. **Human clarity** — People in the output are visibly sharper, faces more defined, edges cleaner than in the input
2. **Background preservation** — Non-human areas are not distorted, over-sharpened, or changed in color
3. **No hallucinated people** — The number and position of people is identical to the input
4. **Natural appearance** — Enhanced humans look realistic, not over-processed or plastic

---

## Score History

Append results each run:
`v1 → X/4`
