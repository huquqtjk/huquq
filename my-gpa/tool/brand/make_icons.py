"""Builds every icon of the app from the original logo.

    python3 tool/brand/make_icons.py [android] [ios] [web]

Needs Pillow, OpenCV and numpy. The app itself does not use this script.
"""
import json
import pathlib
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw

root = pathlib.Path(__file__).resolve().parents[2]
logo = cv2.imread(str(root / "tool/brand/logo_original.png"), cv2.IMREAD_COLOR)

# --- the emblem without its frame, on a seamless navy field -----------------
h, w = logo.shape[:2]
frame = np.zeros((h, w), np.uint8)
x0, y0, x1, y1, r = 88, 86, 1162, 1168, 236  # just inside the thin frame
cv2.rectangle(frame, (x0 + r, y0), (x1 - r, y1), 255, -1)
cv2.rectangle(frame, (x0, y0 + r), (x1, y1 - r), 255, -1)
for cx, cy in ((x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r)):
    cv2.circle(frame, (cx, cy), r, 255, -1)


def field(size: int) -> np.ndarray:
    """Navy with the soft light of the original (brighter at the upper left)."""
    t = np.linspace(0, 1, size, dtype=np.float32)
    k = np.clip((t[None, :] + t[:, None]) / 2, 0, 1)[..., None]
    a = np.array([56, 42, 12], np.float32)  # BGR
    b = np.array([33, 21, 1], np.float32)
    return (a * (1 - k) + b * k).astype(np.uint8)


def emblem(size: int, zoom: float) -> Image.Image:
    """The emblem centred on the field; `zoom` = canvas / original pixels."""
    cx, cy = 630, 622  # optical centre of cap + letters
    m = np.float32([[zoom, 0, size / 2 - cx * zoom], [0, zoom, size / 2 - cy * zoom]])
    flags = cv2.INTER_AREA if zoom < 1 else cv2.INTER_CUBIC
    art = cv2.warpAffine(logo, m, (size, size), flags=flags)
    mask = cv2.erode(frame, np.ones((61, 61), np.uint8))
    mask = cv2.GaussianBlur(mask, (0, 0), 30)
    mask = cv2.warpAffine(mask, m, (size, size), flags=cv2.INTER_LINEAR)
    k = (mask.astype(np.float32) / 255)[..., None]
    out = art.astype(np.float32) * k + field(size).astype(np.float32) * (1 - k)
    return Image.fromarray(cv2.cvtColor(out.astype(np.uint8), cv2.COLOR_BGR2RGB))


def scaled(image: Image.Image, size: int) -> Image.Image:
    return image.resize((size, size), Image.LANCZOS)


master = emblem(2048, 2048 / 1080)
full = scaled(master, 1024)
(root / "assets/images").mkdir(parents=True, exist_ok=True)
scaled(master, 512).save(root / "assets/images/emblem.png")
full.save(root / "tool/brand/icon_1024.png")

if "android" in sys.argv:
    res = root / "android/app/src/main/res"
    layer = emblem(1728, 1728 / 1660)  # emblem inside the adaptive safe zone
    for name, k in (("mdpi", 1), ("hdpi", 1.5), ("xhdpi", 2), ("xxhdpi", 3), ("xxxhdpi", 4)):
        folder = res / f"mipmap-{name}"
        folder.mkdir(parents=True, exist_ok=True)
        scaled(layer, round(108 * k)).save(folder / "ic_launcher_foreground.png")
        size = round(48 * k)
        mask = Image.new("L", (size * 4, size * 4), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), size * .9, fill=255)
        legacy = scaled(master, size).convert("RGBA")
        legacy.putalpha(mask.resize((size, size), Image.LANCZOS))
        legacy.save(folder / "ic_launcher.png")
        # Status bar icon: a white graduation cap, drawn as a silhouette.
        s = 24 * 4
        cap = Image.new("L", (s * 4, s * 4), 0)
        d = ImageDraw.Draw(cap)
        u = s * 4 / 24
        d.polygon([(12 * u, 4 * u), (23 * u, 9.5 * u), (12 * u, 15 * u), (1 * u, 9.5 * u)], fill=255)
        d.polygon([(5.5 * u, 13 * u), (12 * u, 16.4 * u), (18.5 * u, 13 * u), (18.5 * u, 17 * u),
                   (12 * u, 20.4 * u), (5.5 * u, 17 * u)], fill=255)
        d.rectangle((20.6 * u, 10.4 * u, 22 * u, 17.5 * u), fill=255)
        size = round(24 * k)
        note = Image.new("RGBA", (size, size), (255, 255, 255, 0))
        note.putalpha(cap.resize((size, size), Image.LANCZOS))
        folder = res / f"drawable-{name}"
        folder.mkdir(parents=True, exist_ok=True)
        note.save(folder / "ic_stat_mygpa.png")
        size = round(112 * k)
        scaled(full, size).save(folder / "launch_emblem.png")
    print("android icons written")

if "ios" in sys.argv:
    assets = root / "ios/Runner/Assets.xcassets"
    icons = assets / "AppIcon.appiconset"
    for item in json.loads((icons / "Contents.json").read_text())["images"]:
        if "filename" not in item:
            continue
        points = float(item["size"].split("x")[0])
        scale = int(item["scale"].rstrip("x"))
        scaled(full, round(points * scale)).save(icons / item["filename"])  # no alpha
    launch = assets / "LaunchImage.imageset"
    for name, k in (("LaunchImage.png", 1), ("LaunchImage@2x.png", 2), ("LaunchImage@3x.png", 3)):
        scaled(full, 128 * k).save(launch / name)
    print("ios icons written")

if "web" in sys.argv:
    icons = root / "web/icons"
    icons.mkdir(parents=True, exist_ok=True)
    for name, size in (("icon-192", 192), ("icon-512", 512), ("apple-touch-icon", 180), ("icon-64", 64)):
        scaled(full, size).save(icons / f"{name}.png")
    # Maskable: the emblem stays inside the middle 80 percent.
    scaled(emblem(1024, 1024 / 1330), 512).save(icons / "maskable-512.png")
    print("web icons written")
