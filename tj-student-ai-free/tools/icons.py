# Аз логотипи аслӣ (logo-source.png) ҳамаи иконкаҳоро месозад
from PIL import Image, ImageDraw, ImageFilter
import sys
im=Image.open(sys.argv[1]).convert('RGB'); W=im.width; NAVY=(6,16,44)
m=Image.new('L',(W*2,W*2),0)
ImageDraw.Draw(m).rounded_rectangle((1,1,W*2-2,W*2-2),radius=int(W*2*0.232),fill=255)
# кунҷҳои сиёҳ: аз берун пур мекунем
f=im.copy()
for c in [(0,0),(W-1,0),(0,W-1),(W-1,W-1)]: ImageDraw.floodfill(f,c,(255,0,255),thresh=40)
k=Image.new('L',(W,W),255); fp=f.load(); kp=k.load()
for y in range(W):
    for x in range(W):
        if fp[x,y]==(255,0,255): kp[x,y]=0
k=k.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
logo=im.convert('RGBA'); logo.putalpha(k)
def save(i,p): i.quantize(256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.FLOYDSTEINBERG).save(p) if i.width<=512 else i.save(p)
for s in (192,512): save(logo.resize((s,s),Image.LANCZOS),f'public/icons/icon-{s}.png')
save(logo.resize((64,64),Image.LANCZOS),'public/icons/favicon.png')
def framed(s,scale,bg=NAVY):
    b=Image.new('RGBA',(s,s),bg+(255,)); n=int(s*scale); l=logo.resize((n,n),Image.LANCZOS); b.alpha_composite(l,((s-n)//2,)*2); return b.convert('RGB')
framed(512,.76).save('public/icons/maskable-512.png'); framed(192,.76).save('public/icons/maskable-192.png')
framed(180,.98).save('public/icons/apple-touch-icon.png')
for w,h in [(750,1334),(828,1792),(1125,2436),(1170,2532),(1179,2556),(1206,2622),(1242,2688),(1284,2778),(1290,2796),(1320,2868)]:
    b=Image.new('RGB',(w,h),NAVY); n=int(w*.56); l=logo.resize((n,n),Image.LANCZOS); b.paste(l,((w-n)//2,(h-n)//2),l)
    b.quantize(200,method=Image.Quantize.MEDIANCUT).save(f'public/splash/{w}x{h}.png')
