"""Сохтани my-life-os/web/index.html аз манбаъҳо: python3 my-life-os/src/build.py
Версияи Claude (як файл, бе PWA): python3 my-life-os/src/build.py --claude > mylifeos_claude.html"""
import base64, pathlib, sys
S = pathlib.Path(__file__).parent
WEB = S.parent / 'web'
b64 = lambda p, mime: f"data:{mime};base64," + base64.b64encode((S / p).read_bytes()).decode()
js = "\n".join((S / f).read_text(encoding='utf-8') for f in ['i18n.js', 'core.js', 'ui.js', 'forms.js', 'more.js', 'main.js'])
shell = (S / 'shell.html').read_text(encoding='utf-8')
icon, logo = b64('icon160.webp', 'image/webp'), b64('logo240.webp', 'image/webp')

def build(pwa=True):
    h = shell.replace('{{ICON}}', icon).replace('{{LOGO}}', logo)
    h = h.replace('{{PWA_HEAD}}', '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png"><link rel="stylesheet" href="vendor/fonts.css">' if pwa else '')
    h = h.replace('{{PWA_TAIL}}', "<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))</script>" if pwa else '')
    return h.replace('{{JS}}', js)

if '--claude' in sys.argv:
    sys.stdout.write(build(False))
else:
    (WEB / 'index.html').write_text(build(True), encoding='utf-8')
    print('web/index.html', len(build(True)))
