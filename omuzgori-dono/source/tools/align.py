"""Сарҳади ҷумлаҳоро дар файли дарози овоз меёбад: таваққуфҳо + дарозии матн (барномасозии динамикӣ)."""
import json,re,subprocess,sys,numpy as np
SR=16000;H=160
def pcm(p,sr):return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',p,'-f','s16le','-ac','1','-ar',str(sr),'-']),np.int16).astype(np.float32)/32768
def runs(m):
    r=[];s=None
    for i,v in enumerate(list(m)+[False]):
        if v and s is None:s=i
        if not v and s is not None:r.append((s,i));s=None
    return r
def wt(s):
    t=s.lower();return len(re.findall('[а-яёӣӯғқҳҷ]',t))+.8*len(re.findall('[аоуиэӯӣеёюя]',t))+3*len(re.findall('[,:;]',t))+2
def align(p,segs):
    a=pcm(p,SR);n=len(a)//H;db=10*np.log10((a[:n*H].reshape(-1,H)**2).mean(1)+1e-9);db=np.convolve(db,np.ones(3)/3,'same')
    th=np.percentile(db,95)-33;q=[(s*.01,e*.01) for s,e in runs(db<th) if e-s>=9]
    S=[(k,i,s) for k,ss in segs for i,s in enumerate(ss)];N=len(S);last=[S[i][0]!=S[i+1][0] for i in range(N-1)]
    lead=q[0][1] if q and q[0][0]<.05 else 0;end=q[-1][0] if q and q[-1][1]>n*.01-.1 else n*.01
    P=[(lead,lead)]+[x for x in q if x[0]>lead+.2 and x[1]<end-.1]+[(end,end)];W=[wt(x[2]) for x in S];rate=(end-lead-sum(b-c for c,b in P)*.6)/sum(W)
    M=len(P);inf=1e18
    for it in range(4):
        C=np.full((N+1,M),inf);B=np.zeros((N+1,M),int);C[0,0]=0
        for k in range(1,N+1):
            for j in range(k,M):
                if k==N and j!=M-1:continue
                g=P[j][1]-P[j][0];pen=0 if k==N else max(0,(.75 if last[k-1] else .4)-g)*(9 if last[k-1] else 7)
                for i in range(max(k-1,j-14),j):
                    if C[k-1,i]>=inf:continue
                    d=P[j][0]-P[i][1];r=np.log(max(d,.05)/(W[k-1]*rate));c=C[k-1,i]+16*r*r+pen
                    if c<C[k,j]:C[k,j]=c;B[k,j]=i
        j=M-1;idx=[j]
        for k in range(N,0,-1):j=B[k,j];idx.append(j)
        idx=idx[::-1];T=[(P[idx[k]][1],P[idx[k+1]][0]) for k in range(N)];rate=np.median([(y-x)/w for (x,y),w in zip(T,W)])
    return S,T,[(y-x)/(w*rate) for (x,y),w in zip(T,W)],[T[i+1][0]-T[i][1] for i in range(N-1)],last
if __name__=='__main__':
    S,T,R,G,L=align(sys.argv[1],json.loads(sys.argv[2]) if sys.argv[2][0]=='[' else json.load(open('brian/manifest.json'))[int(sys.argv[2])])
    print('para gaps',[round(g,2) for g,l in zip(G,L) if l]);print('inner',[round(g,2) for g,l in zip(G,L) if not l])
    for (k,i,s),(x,y),r in zip(S,T,R):print(f'{k:12}{i} {x:7.2f}-{y:7.2f} {r:.2f}{" <<<" if r<.72 or r>1.35 else ""} {s[:50]}')
