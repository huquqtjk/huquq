#!/usr/bin/env python3
"""QR-кодҳои насб: оддӣ (барои саҳифаи боргирӣ), варақаи брендӣ (PNG) ва варақаи чопии A5 (PDF).
Ҳар QR пас аз сохтан бо OpenCV хонда ва санҷида мешавад."""
import os, sys
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BASE = 'https://huquqtjk.github.io/huquq/tajik-inventor-academy/'
URLS = {
    'download': BASE + 'download.html',
    'iphone': BASE,
    'android': 'https://github.com/huquqtjk/huquq/releases/download/tajik-inventor-academy/Tajik-Inventor-Academy.apk',
}
NAVY, BLUE, ORANGE, WHITE = (10, 22, 40), (30, 144, 255), (255, 122, 26), (244, 247, 251)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FONTB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
LOGO = os.path.join(ROOT, 'web', 'icons', 'logo-640.jpg')


def qr_matrix(text):
    p = cv2.QRCodeEncoder_Params()
    p.correction_level = cv2.QRCodeEncoder_CORRECT_LEVEL_H
    img = cv2.QRCodeEncoder.create(p).encode(text)  # 1 px = 1 модул, бо ҳошияи сафед
    return img


def qr_image(text, px=12, logo=True):
    m = qr_matrix(text)
    img = Image.fromarray(m).convert('RGB').resize((m.shape[1] * px, m.shape[0] * px), Image.NEAREST)
    if logo:  # логотипи хурд дар марказ (≤ 7% масоҳат; сатҳи ислоҳи H то 30%)
        w = img.width; s = int(w * 0.2)
        lg = Image.open(LOGO).convert('RGB').resize((s, s), Image.LANCZOS)
        pad = Image.new('RGB', (s + 16, s + 16), 'white')
        img.paste(pad, ((w - s - 16) // 2, (w - s - 16) // 2)); img.paste(lg, ((w - s) // 2, (w - s) // 2))
    return img


def verify(img, text):
    arr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    val, _, _ = cv2.QRCodeDetector().detectAndDecode(arr)
    if val != text:
        # кӯшиши дуюм бо андозаи хурдтар
        small = cv2.resize(arr, (arr.shape[1] // 2, arr.shape[0] // 2), interpolation=cv2.INTER_AREA)
        val, _, _ = cv2.QRCodeDetector().detectAndDecode(small)
    ok = val == text
    print(('✔' if ok else '✗'), 'QR хонда шуд:' if ok else 'QR хонда нашуд!', text)
    return ok


def card(text, out, title_tg, lines):
    W, H = 1080, 1600
    im = Image.new('RGB', (W, H), NAVY); d = ImageDraw.Draw(im)
    for x in range(0, W, 40): d.line([(x, 0), (x, H)], fill=(16, 36, 62))
    for y in range(0, H, 40): d.line([(0, y), (W, y)], fill=(16, 36, 62))
    lg = Image.open(LOGO).convert('RGB').resize((260, 260), Image.LANCZOS); im.paste(lg, ((W - 260) // 2, 60))
    f1, f2, f3 = ImageFont.truetype(FONTB, 58), ImageFont.truetype(FONTB, 34), ImageFont.truetype(FONT, 30)
    def center(y, s, f, col):
        w = d.textlength(s, font=f); d.text(((W - w) / 2, y), s, font=f, fill=col)
    center(345, 'TAJIK INVENTOR ACADEMY', f1, WHITE)
    center(420, title_tg, f2, ORANGE)
    q = qr_image(text, 14); qs = 680; q = q.resize((qs, qs), Image.NEAREST)
    d.rounded_rectangle([(W - qs) / 2 - 24, 490 - 24, (W + qs) / 2 + 24, 490 + qs + 24], 28, fill='white', outline=BLUE, width=6)
    im.paste(q, ((W - qs) // 2, 490))
    y = 1220
    for s in lines:
        center(y, s, f3, WHITE); y += 46
    center(H - 120, '«АЗ ҒОЯ ТО ИХТИРОЪ — ОЯНДАРО ХУДАТ СОЗ!»', ImageFont.truetype(FONTB, 32), ORANGE)
    center(H - 70, 'Таҳиягар: Лакимов Абдураҳмон', f3, (185, 199, 218))
    im.save(out, optimize=True)
    return verify(im, text)


def poster_pdf(out):
    from reportlab.lib.pagesizes import A5
    from reportlab.pdfgen import canvas
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.lib.utils import ImageReader
    pdfmetrics.registerFont(TTFont('DV', FONT)); pdfmetrics.registerFont(TTFont('DVB', FONTB))
    W, H = A5; c = canvas.Canvas(out, pagesize=A5)
    c.setTitle('TAJIK INVENTOR ACADEMY — QR'); c.setAuthor('Лакимов Абдураҳмон')
    c.setFillColorRGB(*[v / 255 for v in NAVY]); c.rect(0, 0, W, H, fill=1, stroke=0)
    c.drawImage(ImageReader(LOGO), W / 2 - 45, H - 115, 90, 90)
    c.setFillColorRGB(1, 1, 1); c.setFont('DVB', 18); c.drawCentredString(W / 2, H - 140, 'TAJIK INVENTOR ACADEMY')
    c.setFillColorRGB(1, .48, .1); c.setFont('DVB', 10); c.drawCentredString(W / 2, H - 156, 'АКАДЕМИЯИ ИХТИРОЪКОРОНИ ҶАВОН')
    items = [('download', 'Ҳама дастгоҳҳо', 'Все устройства'), ('android', 'Android (APK)', 'Android (APK)'), ('iphone', 'iPhone / компютер', 'iPhone / компьютер')]
    s = 112; gap = (W - 3 * s) / 4; y = H - 300
    for i, (k, t1, t2) in enumerate(items):
        x = gap + i * (s + gap)
        img = qr_image(URLS[k], 10, logo=(k == 'download'))
        c.setFillColorRGB(1, 1, 1); c.roundRect(x - 6, y - 6, s + 12, s + 12, 8, fill=1, stroke=0)
        c.drawImage(ImageReader(img), x, y, s, s)
        c.setFont('DVB', 9); c.drawCentredString(x + s / 2, y - 22, t1)
        c.setFont('DV', 8); c.setFillColorRGB(.72, .78, .85); c.drawCentredString(x + s / 2, y - 34, t2)
    c.setFillColorRGB(1, 1, 1); c.setFont('DV', 9); ty = y - 70
    for line in ['1. Камераи телефонро ба QR равона кунед ва истинодро кушоед.',
                 '2. Android: APK-ро боргирӣ ва насб кунед (иҷозати «манбаи номаълум»).',
                 '3. iPhone: дар Safari → «Поделиться» → «На экран „Домой“».',
                 '4. Пас аз насб барнома бе интернет кор мекунад.']:
        c.drawString(28, ty, line); ty -= 15
    c.setFont('DV', 7.5); c.setFillColorRGB(.72, .78, .85); c.drawCentredString(W / 2, ty - 6, URLS['download'])
    c.setFillColorRGB(1, .48, .1); c.setFont('DVB', 11); c.drawCentredString(W / 2, 46, '«АЗ ҒОЯ ТО ИХТИРОЪ — ОЯНДАРО ХУДАТ СОЗ!»')
    c.setFillColorRGB(.85, .9, .95); c.setFont('DV', 9); c.drawCentredString(W / 2, 28, 'Таҳиягар: Лакимов Абдураҳмон')
    c.showPage(); c.save()


if __name__ == '__main__':
    ok = True
    wq = os.path.join(ROOT, 'web', 'qr'); oq = os.path.join(ROOT, 'qr'); os.makedirs(wq, exist_ok=True); os.makedirs(oq, exist_ok=True)
    for k, u in URLS.items():
        img = qr_image(u, 10, logo=(k == 'download')); img.save(os.path.join(wq, f'qr_{k}.png'), optimize=True); img.save(os.path.join(oq, f'qr_{k}.png'), optimize=True)
        ok &= verify(img, u)
    ok &= card(URLS['download'], os.path.join(oq, 'TIA_QR_install.png'), 'QR-код барои насб', ['Камераро ба QR равона кунед →', 'Android: APK · iPhone ва компютер: барномаи веб', 'Пас аз насб бе интернет кор мекунад'])
    poster_pdf(os.path.join(oq, 'TIA_QR_poster_A5.pdf')); print('PDF: qr/TIA_QR_poster_A5.pdf')
    sys.exit(0 if ok else 1)
