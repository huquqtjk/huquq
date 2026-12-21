"""MY GPA: як QR-код барои ҳамаи дастгоҳҳо (саҳифаи насб худаш дастгоҳро мешиносад).

    python3 tool/make_qr.py
"""
import pathlib

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = "https://huquqtjk.github.io/huquq/my-gpa/download.html"
NAVY, GOLD, SOFT = (4, 20, 31), (243, 190, 100), (169, 195, 205)

params = cv2.QRCodeEncoder.Params()
params.correction_level = cv2.QRCodeEncoder_CORRECT_LEVEL_Q
code = cv2.QRCodeEncoder.create(params).encode(URL)
ys, xs = np.where(code == 0)
code = code[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
n = code.shape[0]
icon = Image.open(ROOT / "web/icons/icon-512.png").convert("RGB")


def rounded(image: Image.Image, size: int) -> tuple[Image.Image, Image.Image]:
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), size * .9, fill=255)
    return image.resize((size, size), Image.LANCZOS), mask.resize((size, size), Image.LANCZOS)


def qr(module: int, quiet: int = 4) -> Image.Image:
    size = (n + 2 * quiet) * module
    image = Image.new("RGB", (size, size), "white")
    draw = ImageDraw.Draw(image)
    for y in range(n):
        for x in range(n):
            if code[y, x] == 0:
                a, b = (x + quiet) * module, (y + quiet) * module
                draw.rectangle((a, b, a + module - 1, b + module - 1), fill=NAVY)
    side = int(n * .18) * module
    box = side + module
    at = (size - box) // 2
    draw.rounded_rectangle((at, at, at + box, at + box), module * 2, fill="white")
    art, mask = rounded(icon, side)
    image.paste(art, ((size - side) // 2,) * 2, mask)
    return image


def check(image: Image.Image, name: str) -> None:
    pixels = cv2.cvtColor(np.array(image.convert("RGB")), cv2.COLOR_RGB2BGR)
    seen = [d().detectAndDecode(pixels)[0] for d in (cv2.QRCodeDetector, cv2.QRCodeDetectorAruco)]
    assert seen == [URL, URL], (name, seen)
    print("QR хонда шуд:", name, image.size)


small = qr(12)
check(small, "qr_download")
(ROOT / "web/qr").mkdir(exist_ok=True)
small.save(ROOT / "web/qr/qr_download.png")

W, H = 1240, 1754
page = Image.new("RGB", (W, H), NAVY)
draw = ImageDraw.Draw(page)
fonts = ROOT / "assets/fonts"


def text(y: int, parts: list[tuple[str, tuple | str]], font: str, size: int) -> None:
    face = ImageFont.truetype(str(fonts / f"{font}.ttf"), size)
    x = (W - sum(draw.textlength(t, font=face) for t, _ in parts)) / 2
    for t, color in parts:
        draw.text((x, y), t, font=face, fill=color)
        x += draw.textlength(t, font=face)


art, mask = rounded(icon, 330)
page.paste(art, ((W - 330) // 2, 70), mask)
text(432, [("Баҳоҳо ва GPA дар телефони шумо", "white")], "Montserrat-Bold", 50)
text(506, [("8 семестр, 64 фан, бе интернет", SOFT)], "FiraSans-Regular", 36)
code_image = qr(900 // (n + 8))
s = code_image.size[0]
top = 602
draw.rounded_rectangle(((W - s) // 2 - 22, top - 22, (W + s) // 2 + 22, top + s + 22), 40, fill="white")
page.paste(code_image, ((W - s) // 2, top))
text(top + s + 60, [("Бо камераи телефон скан кунед", "white")], "Montserrat-Bold", 42)
text(top + s + 124, [("Android ва iPhone", GOLD)], "FiraSans-SemiBold", 38)
check(page, "poster")
check(page.resize((W // 3, H // 3), Image.LANCZOS), "poster 1/3")
(ROOT / "qr").mkdir(exist_ok=True)
page.save(ROOT / "qr/MY_GPA_QR_all_devices.png")
