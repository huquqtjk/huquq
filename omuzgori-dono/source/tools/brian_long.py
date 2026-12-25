"""python3 tools/brian_long.py <рақами файл 0..2> <audio.mp3> — файли дарозро ба қадамҳои дарс мебурад."""
import json,re,subprocess,sys,numpy as np
sys.path.insert(0,'tools');from align import align,pcm,runs,wt
k0,path=int(sys.argv[1]),sys.argv[2];segs=json.load(open('brian/manifest.json'))[k0];sr=44100
S,T,R,G,L=align(path,segs);assert max(R)<1.9 and min(R)>.6,(min(R),max(R));a=pcm(path,sr);V=json.load(open('src/voice.json'))
def clauses(s,x,y):
    h=sr//100;b=a[int(x*sr):int(y*sr)];n=len(b)//h;db=10*np.log10((b[:n*h].reshape(-1,h)**2).mean(1)+1e-9)
    q=[(x+i*.01,x+j*.01) for i,j in runs(db<np.percentile(db,95)-28) if j-i>=12 and i>15 and j<n-15]
    cut=[m.end() for m in re.finditer(r'[,:;] ',s)];tot=wt(s);D=y-x;K=[];used=-1
    for p,e in q:
        best=min(((abs((p-x)/D-wt(s[:c])/tot),i) for i,c in enumerate(cut) if i>used),default=None)
        if best and best[0]<.13:K.append((p,e,cut[best[1]]));used=best[1]
    seg=[];t=x;c=0
    for p,e,cc in K:seg.append([t,p,c,cc]);t,c=e,cc
    return seg+[[t,y,c,len(s)]]
i=0
for key,ss in segs:
    n=len(ss);t=T[i:i+n];prev=T[i-1][1] if i else -1;nx=T[i+n][0] if i+n<len(T) else len(a)/sr
    x0=max(0,t[0][0]-.1,prev+.05);x1=min(len(a)/sr,t[-1][1]+.3,nx-.08);c=a[int(x0*sr):int(x1*sr)].copy();f=int(.02*sr);c[:f]*=np.linspace(0,1,f);c[-f:]*=np.linspace(1,0,f)
    c=np.concatenate([np.zeros(int(.05*sr)),c,np.zeros(int(.15*sr))]).astype(np.float32);o=x0-.05;h=sr//20
    e=np.sqrt((c[:len(c)//h*h].reshape(-1,h)**2).mean(1));e=np.clip(e/np.percentile(e,95),0,1)**.8
    V[key]={'t':[[round(p-o,2),round(q-o,2)] for p,q in t],'d':round(len(c)/sr,2),'e':''.join('0123456789abcdefghijklmnopqrstuvwxyz'[int(v*35)] for v in e),'w':[[[round(p-o,2),round(q-o,2),m,z] for p,q,m,z in clauses(s,*u)] for s,u in zip(ss,t)],'b':1}
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','loudnorm=I=-17:TP=-1.5','-ar','44100','-b:a','64k',f'public/voice/{key}.mp3'],input=c.tobytes(),check=True);i+=n
json.dump(V,open('src/voice.json','w'),separators=(',',':'));print(k0,len(segs),'segments',sum(len(x)>1 for s in segs for x in V[s[0]]['w']),'with clause pauses')
