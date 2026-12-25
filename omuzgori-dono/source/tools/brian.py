"""Файли аудиои Brian-ро (ElevenLabs) ба қадамҳои дарс мебурад. Вақти ҳар калима аз ElevenLabs гирифта мешавад.
python3 brian.py words.json audio.mp3 manifest-seg.json"""
import json,re,subprocess,sys,numpy as np
def L(s):return re.sub(r'[^а-яёӣӯғқҳҷa-z0-9]','',s.lower())
def run(words,audio,segs,V):
    sr=44100;a=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',audio,'-f','s16le','-ac','1','-ar',str(sr),'-']),np.int16).astype(np.float32)/32768
    w=[x for x in words if x['type']=='word' and not re.match(r'^\[|.*\]$',x['text'])];i=0;done=[]
    for key,sents in segs:
        T=[];W=[]
        for s in sents:
            pos=0;ws=[]
            for tok in s.split():
                if not L(tok):pos+=len(tok)+1;continue
                assert L(w[i]['text'])==L(tok),(key,tok,w[i]['text'])
                c=s.index(tok,max(0,pos-1));ws.append([w[i]['start'],w[i]['end'],c,c+len(tok)]);pos=c+len(tok)+1;i+=1
            T.append([ws[0][0],ws[-1][1]]);W.append(ws)
        nxt=w[i]['start'] if i<len(w) else len(a)/sr
        t0=max(0,T[0][0]-.08);t1=min(len(a)/sr,max(T[-1][1]+.05,nxt-.12) if nxt-T[-1][1]<.9 else T[-1][1]+.5)
        c=a[int(t0*sr):int(t1*sr)].copy();f=int(.012*sr);c[:f]*=np.linspace(0,1,f);c[-f:]*=np.linspace(1,0,f);c=np.concatenate([np.zeros(int(.05*sr)),c,np.zeros(int(.15*sr))]).astype(np.float32);o=t0-.05
        h=sr//20;e=np.sqrt((c[:len(c)//h*h].reshape(-1,h)**2).mean(1));e=np.clip(e/np.percentile(e,95),0,1)**.8
        V[key]={'t':[[round(x-o,2),round(y-o,2)] for x,y in T],'d':round(len(c)/sr,2),'e':''.join('0123456789abcdefghijklmnopqrstuvwxyz'[int(v*35)] for v in e),'w':[[[round(p-o,2),round(q-o,2),m,n] for p,q,m,n in ws] for ws in W],'b':1}
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','loudnorm=I=-17:TP=-1.5','-ar','44100','-b:a','64k',f'public/voice/{key}.mp3'],input=c.tobytes(),check=True);done.append((key,V[key]['d']))
    assert i==len(w),(i,len(w));return done
