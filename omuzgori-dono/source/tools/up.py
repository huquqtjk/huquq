import torch,torch.nn as nn,numpy as np,cv2,onnxruntime as ort,time
class V(nn.Module):
    def __init__(s,nf=64,nc=32,up=4):
        super().__init__();b=[nn.Conv2d(3,nf,3,1,1),nn.PReLU(nf)]
        for _ in range(nc):b+=[nn.Conv2d(nf,nf,3,1,1),nn.PReLU(nf)]
        b.append(nn.Conv2d(nf,3*up*up,3,1,1));s.body=nn.ModuleList(b);s.up=nn.PixelShuffle(up)
    def forward(s,x):
        o=x
        for l in s.body:o=l(o)
        return s.up(o)+nn.functional.interpolate(x,scale_factor=4,mode='nearest')
m=V();m.load_state_dict(torch.load('realesr-general-x4v3.pth',weights_only=True,map_location='cpu')['params']);m.eval()
im=cv2.imread('/mnt/user-data/uploads/e08c47fc-image.png')
S=ort.InferenceSession('isnet-general-use.onnx',providers=['CPUExecutionProvider'])
def up(a):
    with torch.no_grad():
        y=m(torch.from_numpy(a[:,:,::-1].copy()).permute(2,0,1)[None].float()/255)[0].clamp(0,1).permute(1,2,0).numpy()
    return (y[:,:,::-1]*255).round().astype(np.uint8)
def matte(a):
    x=cv2.resize(a,(1024,1024))[:,:,::-1].astype(np.float32)/255-.5
    y=S.run(None,{S.get_inputs()[0].name:x.transpose(2,0,1)[None]})[0][0,0]
    y=(y-y.min())/(y.max()-y.min());return cv2.resize(y,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_CUBIC).clip(0,1)
R={'point':(22,473,341,162),'explain':(373,473,333,162),'stress':(717,473,331,162),'sum':(1058,473,369,162),'main':(200,672,470,414),'face':(0,0,409,440)}
for k,(x,y,w,h) in R.items():
    t=time.time();u=up(im[y:y+h,x:x+w]);a=matte(u)
    cv2.imwrite(f'art/{k}_rgb.png',u);cv2.imwrite(f'art/{k}_a.png',(a*255).astype(np.uint8));print(k,u.shape,time.time()-t)
    g=np.full(u.shape,(90,200,90),np.uint8);c=(u*a[...,None]+g*(1-a[...,None])).astype(np.uint8);cv2.imwrite(f'art/{k}_t.jpg',cv2.resize(c,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
