import cv2,numpy as np
src=cv2.imread('/mnt/user-data/uploads/e08c47fc-image.png')
R={'point':(22,473,341,162),'explain':(373,473,333,162),'stress':(717,473,331,162),'sum':(1058,473,369,162),'main':(200,672,470,414)}
I={};A={}
for k,(x,y,w,h) in R.items():
    u=cv2.imread(f'art/{k}_rgb.png').astype(np.float32);l=cv2.resize(src[y:y+h,x:x+w],(w*4,h*4),interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    I[k]=np.clip(u*.72+l*.28,0,255);a=cv2.imread(f'art/{k}_a.png',0).astype(np.float32)/255
    a=np.clip((a-.25)/.6,0,1);a=cv2.erode(a,np.ones((3,3)));a=cv2.GaussianBlur(a,(3,3),0)
    if k!='main':
        # keep the largest blob
        n,lab,st,_=cv2.connectedComponentsWithStats((a>.3).astype(np.uint8));b=1+np.argmax(st[1:,4]);a*=cv2.dilate((lab==b).astype(np.float32),np.ones((5,5)))
    A[k]=a
A['main'][:560,900:]=0
P={'main':[(640,315),(750,284),(672,432),(782,402),(538,462)],
'point':[(370,150),(442,130),(397,225),(462,202),(295,245)],
'explain':[(357,159),(432,127),(387,231),(457,200),(305,254)],
'stress':[(475,152),(545,127),(507,225),(575,197),(415,250)],
'sum':[(440,144),(510,115),(470,215),(537,186),(390,245)]}
# soft matte defringe: pull edge colours from inside
def defr(im,a):
    k=(a>.95).astype(np.float32);bl=cv2.GaussianBlur(im*k[...,None],(0,0),3);w=cv2.GaussianBlur(k,(0,0),3)[...,None]
    f=bl/np.maximum(w,1e-3);t=np.clip((.97-a)/.3,0,1)[...,None]*(w>.02);return im*(1-t)+f*t
for k in I:I[k]=defr(I[k],A[k])
H,W=A['main'].shape
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
line=[(0,525),(545,525),(560,540),(700,572),(792,545),(1880,545)]
ly=np.interp(np.arange(W),[p[0] for p in line],[p[1] for p in line]).astype(np.float32)
m=np.clip((ly[None]-yy)/14,0,1)
ha=A['main']*m
ha[:,850:]=0
hx,hy,hw,hh=380,40,470,550
head=np.dstack([I['main'],ha*255])[hy:hy+hh,hx:hx+hw]
def save(n,im,s=1,q=88):
    im=im.copy();im=np.clip(im,0,255).astype(np.uint8)
    if s!=1:im=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA)
    cv2.imwrite(n,im,[cv2.IMWRITE_WEBP_QUALITY,q]);return im
import os,json;os.makedirs('site/art',exist_ok=True)
save('site/art/head.webp',head)
out={};prev=[]
for k in I:
    if k=='main':M=np.float32([[1,0,0],[0,1,0]])
    else:M,_=cv2.estimateAffinePartial2D(np.float32(P['main']),np.float32(P[k]),method=cv2.LMEDS)
    s=np.hypot(M[0,0],M[1,0]);r=np.degrees(np.arctan2(M[1,0],M[0,0]));print(k,round(float(s),3),round(float(r),2))
    h,w=A[k].shape;a=A[k].copy()
    er=np.clip((yy-(ly[None]-26))/8,0,1)
    if k=='main': er[:, :380]=1; er[:,900:]=1
    e=cv2.warpAffine(er,M.astype(np.float32),(w,h),borderValue=1,borderMode=cv2.BORDER_REPLICATE)
    Y,X=np.mgrid[0:h,0:w]
    if k!='main':
        pts=(M@np.float32([[375],[300],[1]]));e[(X<(308 if k=='stress' else pts[0]-2))]=1;pr=(M@np.float32([[860],[300],[1]]));e[(X>pr[0])]=1
    a*=e
    sc=.6 if k=='main' else 1
    body=save(f'site/art/{k}.webp',np.dstack([I[k],a*255]),sc)
    out[k]={'M':[float(v) for v in (M*sc).ravel()],'w':int(w*sc),'h':int(h*sc)}
    # preview
    M2=M.copy()@np.float32([[1,0,hx],[0,1,hy],[0,0,1]])
    hd=cv2.warpAffine(np.dstack([I['main'][hy:hy+hh,hx:hx+hw]*(ha[hy:hy+hh,hx:hx+hw,None]),ha[hy:hy+hh,hx:hx+hw]]),M2,(w,h),flags=cv2.INTER_AREA)
    bg=np.float32([150,175,120]);c=bg*(1-a[...,None])+I[k]*a[...,None];c=c*(1-hd[...,3:])+hd[...,:3]
    if k!='main':prev.append(cv2.copyMakeBorder(np.clip(c,0,255).astype(np.uint8),0,0,0,1480-w,cv2.BORDER_CONSTANT))
    else:cv2.imwrite('art/pm.jpg',cv2.resize(np.clip(c,0,255).astype(np.uint8),None,fx=.5,fy=.5))
json.dump(out,open('rig.json','w'));print(out)
cv2.imwrite('art/pv.jpg',cv2.resize(np.vstack([np.hstack(prev[:2]),np.hstack(prev[2:])]),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
def pf(p,d):
    p=np.float32(p);x=(p[:,0]-380)/470
    return [round(float(v),3) for v in np.polyfit(x,p[:,1]-40,d)]
print('yb',pf([(670,431),(690,436),(710,434),(730,430),(750,424),(770,414),(783,402)],3))
print('yt',pf([(670,430),(690,427),(710,421),(730,414),(750,409),(770,405),(783,402)],3))
print('tb',pf([(690,431),(700,429),(713,427),(730,424),(745,421),(762,416)],2))
print('eLt',pf([(598,331),(610,321),(622,312),(638,305),(648,303),(658,307),(666,313)],3));print('eLb',pf([(598,332),(620,327),(640,323),(655,319),(666,316)],2))
print('eRt',pf([(732,291),(740,283),(750,278),(760,278),(770,281),(777,289)],3));print('eRb',pf([(732,297),(745,296),(760,294),(777,290)],2))
# logo and mood badges
lg=cv2.imread('/mnt/user-data/uploads/14f2f19e-image.png');n=lg.shape[0]
flood=np.zeros((n+2,n+2),np.uint8)
for p in((0,0),(n-1,0),(0,n-1),(n-1,n-1)):cv2.floodFill(lg.copy(),flood,p,0,(12,)*3,(12,)*3,4|cv2.FLOODFILL_MASK_ONLY|(255<<8))
al=cv2.GaussianBlur(cv2.erode(255-flood[1:-1,1:-1],np.ones((5,5))),(3,3),0)
cv2.imwrite('site/art/logo.webp',cv2.resize(np.dstack([lg,al]),(512,512),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,88])
for n_,(x,y) in {'happy':(1160,50),'think':(1162,251),'proud':(1315,251)}.items():
    c=src[y+3:y+131,x+3+4:x+3+4+128];cv2.imwrite(f'site/art/{n_}.webp',cv2.resize(c,(256,256),interpolation=cv2.INTER_CUBIC),[cv2.IMWRITE_WEBP_QUALITY,86])
