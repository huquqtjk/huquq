#!/usr/bin/env python3
"""QR-кодҳои насби TJ LAW: як QR барои ҳамаи дастгоҳҳо (саҳифаи насб), QR-ҳои алоҳида барои Android ва iPhone,
варақаи брендӣ (PNG) ва варақаи чопии A5 (PDF). Ҳар QR пас аз сохтан бо OpenCV хонда ва санҷида мешавад.

Иҷро: python3 standalone/tools/make_qr.py
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SA = os.path.dirname(HERE)
ROOT = os.path.dirname(SA)
BASE = "https://huquqtjk.github.io/huquq/tj-law-university/"
URLS = {
    "download": BASE + "download.html",
    "iphone": BASE,
    "android": "https://github.com/huquqtjk/huquq/releases/download/tj-law-university/TJ-LAW.apk",
}
NAVY, BURGUNDY, GOLD, WHITE, MUTED = (16, 28, 44), (113, 30, 53), (197, 161, 90), (255, 255, 255), (190, 198, 210)
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONTB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
LOGO = os.path.join(HERE, "logo-640.png")


def qr_image(text, px=12, logo=True):
    p = cv2.QRCodeEncoder_Params()
    p.correction_level = cv2.QRCodeEncoder_CORRECT_LEVEL_H
    m = cv2.QRCodeEncoder.create(p).encode(text)  # 1 px = 1 модул, бо ҳошияи сафед
    img = Image.fromarray(m).convert("RGB").resize((m.shape[1] * px, m.shape[0] * px), Image.NEAREST)
    if logo:  # логотипи хурд дар марказ (сатҳи ислоҳи H то 30% зарарро бартараф мекунад)
        w = img.width
        s = int(w * 0.2)
        pad = Image.new("RGB", (s + 16, s + 16), "white")
        img.paste(pad, ((w - s - 16) // 2, (w - s - 16) // 2))
        lg = Image.open(LOGO).convert("RGBA").resize((s, s), Image.LANCZOS)
        img.paste(lg, ((w - s) // 2, (w - s) // 2), lg)
    return img


def verify(img, text):
    arr = cv2.cvtColor(np.array(img.convert("RGB")), cv2.COLOR_RGB2BGR)
    det = cv2.QRCodeDetector()
    val = det.detectAndDecode(arr)[0]
    if val != text:
        small = cv2.resize(arr, (arr.shape[1] // 2, arr.shape[0] // 2), interpolation=cv2.INTER_AREA)
        val = det.detectAndDecode(small)[0]
    ok = val == text
    print(("✔ QR хонда шуд:" if ok else "✗ QR хонда нашуд!"), text)
    return ok


def card(text, out):
    W, H = 1080, 1620
    im = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(im)
    d.rectangle([0, H - 12, W, H], fill=GOLD)
    lg = Image.open(LOGO).convert("RGBA").resize((270, 270), Image.LANCZOS)
    im.paste(lg, ((W - 270) // 2, 50), lg)

    def center(y, s, f, col):
        w = d.textlength(s, font=f)
        d.text(((W - w) / 2, y), s, font=f, fill=col)

    center(340, "TJ LAW UNIVERSITY", ImageFont.truetype(SERIF, 64), WHITE)
    center(420, "ФАКУЛТЕТИ ЭЛЕКТРОНИИ ҲУҚУҚШИНОСӢ", ImageFont.truetype(FONTB, 36), GOLD)
    q = qr_image(text, 14).resize((660, 660), Image.NEAREST)
    x0, y0 = (W - 660) // 2, 500
    d.rounded_rectangle([x0 - 26, y0 - 26, x0 + 660 + 26, y0 + 660 + 26], 30, fill="white", outline=GOLD, width=8)
    im.paste(q, (x0, y0))
    f3 = ImageFont.truetype(FONT, 31)
    y = 1220
    for s in ["Камераи телефонро ба QR равона кунед", "Android — APK · iPhone ва компютер — барномаи веб",
              "Пас аз насб бе интернет кор мекунад"]:
        center(y, s, f3, WHITE)
        y += 48
    center(1395, "Факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон", ImageFont.truetype(FONT, 28), MUTED)
    center(1440, "Ҷадвали расмии нимсолаи 1-уми 2026–2027", ImageFont.truetype(FONT, 28), MUTED)
    center(1520, "huquqtjk.github.io/huquq/tj-law-university", ImageFont.truetype(FONTB, 30), GOLD)
    im.save(out)
    return verify(im, text)


def poster_pdf(out):
    from reportlab.lib.pagesizes import A5
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.pdfgen import canvas

    pdfmetrics.registerFont(TTFont("DV", FONT))
    pdfmetrics.registerFont(TTFont("DVB", FONTB))
    W, H = A5
    c = canvas.Canvas(out, pagesize=A5)
    c.setTitle("TJ LAW UNIVERSITY — QR барои насб")
    c.setFillColorRGB(*[v / 255 for v in NAVY])
    c.rect(0, 0, W, H, fill=1, stroke=0)
    c.drawImage(ImageReader(LOGO), W / 2 - 48, H - 120, 96, 96, mask="auto")
    c.setFillColorRGB(1, 1, 1)
    c.setFont("DVB", 19)
    c.drawCentredString(W / 2, H - 146, "TJ LAW UNIVERSITY")
    c.setFillColorRGB(*[v / 255 for v in GOLD])
    c.setFont("DVB", 10.5)
    c.drawCentredString(W / 2, H - 162, "ФАКУЛТЕТИ ЭЛЕКТРОНИИ ҲУҚУҚШИНОСӢ")
    s = 190
    x, y = (W - s) / 2, H - 390
    c.setFillColorRGB(1, 1, 1)
    c.roundRect(x - 10, y - 10, s + 20, s + 20, 10, fill=1, stroke=0)
    c.drawImage(ImageReader(qr_image(URLS["download"], 10)), x, y, s, s)
    ty = y - 34
    c.setFont("DV", 9.5)
    for line in ["1. Камераи телефонро ба QR равона кунед ва истинодро кушоед.",
                 "2. Android: APK-ро боргирӣ ва насб кунед (иҷозати «манбаи номаълум»).",
                 "3. iPhone: дар Safari → «Мубодила» → «Ба экрани асосӣ».",
                 "4. Пас аз насб барнома бе интернет кор мекунад."]:
        c.drawString(30, ty, line)
        ty -= 16
    c.setFont("DV", 8)
    c.setFillColorRGB(*[v / 255 for v in MUTED])
    c.drawCentredString(W / 2, ty - 8, URLS["download"])
    c.drawCentredString(W / 2, 30, "Факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон")
    c.showPage()
    c.save()


if __name__ == "__main__":
    ok = True
    web_qr = os.path.join(SA, "public", "qr")
    out_qr = os.path.join(ROOT, "qr")
    os.makedirs(web_qr, exist_ok=True)
    os.makedirs(out_qr, exist_ok=True)
    for k, u in URLS.items():
        img = qr_image(u, 10, logo=(k == "download"))
        img.save(os.path.join(web_qr, f"qr_{k}.png"))
        ok &= verify(img, u)
    ok &= card(URLS["download"], os.path.join(out_qr, "TJ_LAW_QR_all_devices.png"))
    poster_pdf(os.path.join(out_qr, "TJ_LAW_QR_poster_A5.pdf"))
    print("qr/TJ_LAW_QR_all_devices.png, qr/TJ_LAW_QR_poster_A5.pdf")
    sys.exit(0 if ok else 1)
