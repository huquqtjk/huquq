"""GitHub Actions: китобхонаҳо ва шрифтҳоро ба my-life-os/web/vendor/ мегузорад, то барнома пурра бе интернет кор кунад.
Иҷро: python3 my-life-os/tools/vendor.py  (хато дар боргирӣ барномаро намешиканад — он аз CDN истифода мебарад)"""
import pathlib, re, urllib.request

V = pathlib.Path(__file__).resolve().parent.parent / 'web' / 'vendor'
(V / 'fonts').mkdir(parents=True, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
        return r.read()

LIBS = {'xlsx.full.min.js': 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
        'html2canvas.min.js': 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
        'jspdf.umd.min.js': 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'}
for name, url in LIBS.items():
    try:
        (V / name).write_bytes(get(url)); print('ok', name)
    except Exception as e:
        print('skip', name, e)

try:
    css = get('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@700;800&display=swap').decode()
    out = []
    for m in re.finditer(r'/\* ([\w-]+) \*/\s*(@font-face\s*\{[^}]*\})', css):
        subset, block = m.group(1), m.group(2)
        if subset not in ('latin', 'cyrillic', 'cyrillic-ext'):
            continue
        url = re.search(r'url\((https://[^)]+)\)', block).group(1)
        fn = re.sub(r'[^\w.-]', '_', url.split('/')[-1])
        fam = re.search(r"font-family:\s*'([^']+)'", block).group(1).replace(' ', '')
        wt = re.search(r'font-weight:\s*(\d+)', block).group(1)
        local = f'fonts/{fam}-{wt}-{subset}-{fn}'
        (V / local).write_bytes(get(url))
        out.append(f'/* {subset} */\n' + block.replace(url, local))
    (V / 'fonts.css').write_text('\n'.join(out), encoding='utf-8'); print('ok fonts', len(out))
except Exception as e:
    print('skip fonts', e)
