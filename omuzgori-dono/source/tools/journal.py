"""Дар дасти муаллим ба ҷойи китоби «Ҳуқуқ» журнали синфиро мегузорад. Танҳо муқова иваз мешавад: чеҳра, либос ва даст дастнорасанд."""
import cv2,numpy as np,os,sys
from PIL import Image,ImageDraw,ImageFont
src='tools/main_book.webp'
if not os.path.exists(src):import shutil;shutil.copy('public/art/main.webp',src)
im=np.array(Image.open(src).convert('RGBA'));rgb=im[...,:3].astype(np.float32);H,W=rgb.shape[:2]
S=4;fc=lambda p:np.array(p,np.int32)
book=np.zeros((H,W),np.uint8);cv2.fillPoly(book,[fc([(226,668),(430,594),(449,610),(556,884),(500,902),(300,860)])],255)
r,g,b=rgb[...,0],rgb[...,1],rgb[...,2];hsv=cv2.cvtColor(im[...,:3],cv2.COLOR_RGB2HSV);h,s,v=hsv[...,0].astype(int),hsv[...,1].astype(int),hsv[...,2].astype(int)
ins=np.zeros((H,W),np.uint8);cv2.fillPoly(ins,[fc([(250,688),(440,619),(530,850),(470,850),(385,868),(302,818)])],255)
maroon=((r-b>16)&(r-g>20)&(v<135)&(s>95))
gold=((h>14)&(h<32)&(s>80)&(v>70))
hand=np.zeros((H,W),np.uint8);cv2.fillPoly(hand,[fc([(366,866),(440,850),(536,850),(541,868),(505,884),(552,886),(552,1000),(330,1000)])],255)
m=(book>0)&((maroon)|(gold&(hand==0))|((ins>0)&(hand==0)))
# дар минтақаи даст танҳо рангҳои хеле торики муқова
m&=~((hand>0)&(v>118))
gap=np.zeros((H,W),np.uint8);cv2.fillPoly(gap,[fc([(468,872),(545,866),(553,884),(505,892),(486,888)])],255);m|=(gap>0)&(v<95)
m=cv2.morphologyEx(m.astype(np.uint8)*255,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8));m[(book==0)]=0
# равшании асли муқова (бе нақш)
L=(rgb*[.299,.587,.114]).sum(2);em=(gold&(book>0)).astype(np.uint8)*255;em=cv2.dilate(em,np.ones((7,7),np.uint8))
L2=cv2.inpaint(np.clip(L,0,255).astype(np.uint8),em,5,cv2.INPAINT_TELEA).astype(np.float32);L2=np.where(book>0,L2,0);wm=cv2.GaussianBlur(((m>0)&(em==0)).astype(np.float32),(0,0),22);L2=cv2.GaussianBlur(np.where((m>0)&(em==0),L,0).astype(np.float32),(0,0),22)/np.maximum(wm,1e-3);base=np.median(L2[(ins>0)&(hand==0)]);sh=np.clip(L2/base,.75,1.2)
# тарҳи муқова
CW,CH=213*S,293*S;F=lambda n,z:ImageFont.truetype(n,z*S)
import glob
B=[f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'NotoSans-Bold.' in f or 'DejaVuSans-Bold.' in f];B=sorted(B,key=lambda f:'Noto' not in f)[0]
c=Image.new('RGB',(CW,CH),(24,84,150));d=ImageDraw.Draw(c);bx=lambda *a:[x*S for x in a]
d.rectangle(bx(0,0,16,293),fill=(150,28,38));d.rectangle(bx(16,0,17.5,293),fill=(236,196,92))
d.rounded_rectangle(bx(24,9,204,284),5*S,outline=(236,196,92),width=int(1.8*S))
d.rounded_rectangle(bx(35,30,193,122),6*S,fill=(250,248,240),outline=(236,196,92),width=int(1.6*S))
def mid(y,t,z,col):
    f=F(B,z);w=d.textlength(t,font=f);d.text(((35+193)/2*S-w/2,y*S),t,font=f,fill=col)
mid(39,'ЖУРНАЛИ',22,(16,56,120));mid(70,'СИНФӢ',28,(170,24,36));d.line(bx(55,111,173,111),fill=(120,130,150),width=S)
x0,y0,cw,rh=58,138,16,13
d.rounded_rectangle(bx(x0-5,y0-5,x0+7*cw+5,y0+5*rh+5),4*S,fill=(236,240,248))
for i in range(6):d.line(bx(x0,y0+i*rh,x0+7*cw,y0+i*rh),fill=(60,100,160),width=S)
for i in range(8):d.line(bx(x0+i*cw,y0,x0+i*cw,y0+5*rh),fill=(60,100,160),width=S)
for i,j,t in[(1,1,'5'),(2,2,'4'),(4,1,'5'),(3,3,'5'),(5,2,'5'),(6,4,'4'),(1,4,'5')]:
    f=F(B,10);w=d.textlength(t,font=f);d.text(((x0+(i+.5)*cw)*S-w/2,(y0+j*rh-.5)*S),t,font=f,fill=(190,24,36))
A=np.array(c);q=np.float32([(243,684),(443,611),(552,884),(352,957)]);M=cv2.getPerspectiveTransform(np.float32([(0,0),(CW,0),(CW,CH),(0,CH)]),q*S)
wp=cv2.warpPerspective(A,M,(W*S,H*S),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE);wp=cv2.resize(wp,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)
q1=np.zeros((H*S,W*S),np.uint8);cv2.fillPoly(q1,[(q*S).astype(np.int32)],255);q1=cv2.resize(q1,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255
edge=np.array([110,20,30],np.float32) # паҳлуи китоб
new=wp*q1[...,None]+edge*(1-q1[...,None]);new=np.clip(new*(.35+.65*sh[...,None]),0,255)
a=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),.8)[...,None]
out=im.copy();out[...,:3]=np.clip(rgb*(1-a)+new*a,0,255).astype(np.uint8)
Image.fromarray(out).save('public/art/main.webp',quality=92,method=6)
bg=Image.new('RGBA',(W,H),(120,170,220,255));bg.alpha_composite(Image.fromarray(out));bg.crop((200,560,600,994)).resize((1200,1302)).save('/tmp/j.png')
