import wave,numpy as np,json,subprocess,os,glob
U='/mnt/user-data/uploads/Claude-Voice/dono_%s.wav'
os.makedirs('public/voice',exist_ok=True)
def sents(n):
    w=wave.open(U%n);a=np.frombuffer(w.readframes(w.getnframes()),np.int16);sr=w.getframerate()
    out=[];z=np.flatnonzero(np.diff(np.concatenate([[0],(a==0).astype(np.int8),[0]])));g=[(s,e) for s,e in zip(z[::2],z[1::2]) if e-s>sr*.3]
    p=0
    for s,e in g:
        if s>p:out.append(a[p:s])
        p=e
    if p<len(a)-sr*.05:out.append(a[p:])
    return out,sr
F=20;V={}
def write(k,ss,sr):
    gap=np.zeros(int(sr*.35),np.int16);t=[];b=[gap[:int(sr*.1)]];n=len(b[0])
    for s in ss:
        t.append([round(n/sr,2),round((n+len(s))/sr,2)]);b+=[s,gap];n+=len(s)+len(gap)
    a=np.concatenate(b);h=sr//F
    e=np.sqrt(np.mean((a[:len(a)//h*h].astype(np.float32).reshape(-1,h))**2,1));e=np.clip(e/np.percentile(e,95),0,1)**.8
    V[k]={'t':t,'d':round(len(a)/sr,2),'e':''.join('0123456789abcdefghijklmnopqrstuvwxyz'[int(v*35)] for v in e)}
    p=subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(sr),'-ac','1','-i','-','-af','loudnorm=I=-17:TP=-2','-ar','24000','-b:a','40k',f'public/voice/{k}.mp3'],input=a.tobytes());assert p.returncode==0
import re
L=json.loads(subprocess.check_output(['node','-e',"import('/tmp/l.mjs').then(m=>console.log(JSON.stringify(m.LESSONS.map(l=>[l.id,...l.steps.map(s=>s.say.length),l.alt.say.length]))))"]))
for id,*c in L:
    s,sr=sents(id);print(id,len(s),sum(c));assert len(s)==sum(c)
    i=0
    for j,n in enumerate(c):
        write(f'{id}-{"alt" if j==len(c)-1 else j}',s[i:i+n],sr);i+=n
s,sr=sents('phrases');print(len(s))
for k,x in {'p-right':[0,1],'p-again':[2,3],'p-ask':[4],'p-test':[5,6],'p-wrong':[7,8],'p-end':[9,10]}.items():write(k,[s[i] for i in x],sr)
s,sr=sents('salom');write('p-hello',s,sr)
json.dump(V,open('src/voice.json','w'),separators=(',',':'))
