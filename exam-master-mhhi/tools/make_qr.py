# EXAM MASTER: Механизмҳои ҳимояи ҳуқуқи инсон – як QR-код барои ҳамаи дастгоҳҳо (саҳифаи насб худаш дастгоҳро мешиносад)
import cv2, numpy as np, os
from PIL import Image, ImageDraw, ImageFont
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); URL = 'https://huquqtjk.github.io/huquq/exam-master-mhhi/download.html'
p = cv2.QRCodeEncoder.Params(); p.correction_level = cv2.QRCodeEncoder_CORRECT_LEVEL_Q
m = cv2.QRCodeEncoder.create(p).encode(URL); ys, xs = np.where(m == 0); m = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; n = m.shape[0]
def qr(size_mod, quiet=4, logo=True):
    s = (n + 2 * quiet) * size_mod; im = Image.new('RGB', (s, s), 'white'); d = ImageDraw.Draw(im)
    for y in range(n):
        for x in range(n):
            if m[y, x] == 0: d.rectangle(((x + quiet) * size_mod, (y + quiet) * size_mod, (x + quiet + 1) * size_mod - 1, (y + quiet + 1) * size_mod - 1), fill=(10, 18, 48))
    if logo:
        k = int(n * .18) * size_mod; l = Image.open(R + '/web/icons/icon-512.png').convert('RGBA').resize((k, k), Image.LANCZOS); b = k + size_mod; o = (s - b) // 2
        d.rounded_rectangle((o, o, o + b, o + b), size_mod * 2, fill='white'); im.paste(l, ((s - k) // 2,) * 2, l)
    return im
def check(im, name):
    a = cv2.cvtColor(np.array(im.convert('RGB')), cv2.COLOR_RGB2BGR); t = [d().detectAndDecode(a)[0] for d in (cv2.QRCodeDetector, cv2.QRCodeDetectorAruco)]; assert t == [URL, URL], (name, t); print('QR хонда шуд:', name, im.size)
small = qr(12); check(small, 'qr_download'); small.save(R + '/web/qr/qr_download.png')
W, H = 1240, 1754; c = Image.new('RGB', (W, H), (5, 11, 30)); d = ImageDraw.Draw(c); F = '/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'; f = lambda s, b='-Bold': ImageFont.truetype(F % b, s)
def mid(y, parts, ft):
    w = sum(d.textlength(t, font=ft) for t, _ in parts); x = (W - w) / 2
    for t, col in parts: d.text((x, y), t, font=ft, fill=col); x += d.textlength(t, font=ft)
l = Image.open(R + '/web/icons/icon-512.png').convert('RGBA').resize((330, 330), Image.LANCZOS); c.paste(l, ((W - 330) // 2, 60), l)
mid(412, [('EXAM ', 'white'), ('MASTER', (240, 190, 90))], f(78)); mid(516, [('Механизмҳои ҳимояи ҳуқуқи инсон · 400 савол', (205, 214, 240))], f(32, ''))
q = qr(900 // (n + 8)); s = q.size[0]; y0 = 596; d.rounded_rectangle(((W - s) // 2 - 22, y0 - 22, (W + s) // 2 + 22, y0 + s + 22), 40, fill='white'); c.paste(q, ((W - s) // 2, y0))
mid(y0 + s + 62, [('Бо камераи телефон скан кунед', 'white')], f(42)); mid(y0 + s + 124, [('Android · iPhone · iPad · Windows · Mac', (240, 190, 90))], f(34, '')); mid(H - 74, [('DEVELOPED BY LAKIMOV', (150, 164, 205))], f(26))
check(c, 'poster'); check(c.resize((W // 3, H // 3), Image.LANCZOS), 'poster 1/3'); c.save(R + '/qr/EXAM_MASTER_MHHI_QR_all_devices.png')
