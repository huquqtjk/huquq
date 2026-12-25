import V from './voice.json';
import { get, use } from './store';
import { spoken } from './content';
type VI={t:[number,number][],d:number,e:string,w?:[number,number,number,number][][]};const VO=V as unknown as Record<string,VI>;
let tts:any=null;export const ttsReady=()=>!!tts;use('tts').then(t=>{tts=t;hooks.forEach(f=>f())});export const hooks=new Set<()=>void>();
const au=new Audio();au.preload='auto';(au as any).preservesPitch=true;
let tok=0,env:()=>number=()=>0,fr:()=>number=()=>0,cur={i:-1,s:'',on:false};
// Ҷойи ҷории сухан: рақами ҷумла ва ҳиссаи гуфташуда. Тахта, матн ва лаб аз ҳамин як соат кор мекунанд.
export const prog=()=>({i:cur.i,f:cur.on?Math.max(0,Math.min(1,fr())):1,on:cur.on});
const VIS:Record<string,number>={};for(const[k,v]of[['аоАО',1],['эеяёЭЕЯЁ',.8],['иӣуӯюыИӢУӮЮ',.55],['мпбМПБ',0],['фвФВ',.15],[' .,!?:;—-',.05]]as[string,number][])for(const c of k)VIS[c]=v;
export const level=()=>{if(!cur.on)return 0;const p=prog(),n=cur.s.length,x=p.f*n,a=VIS[cur.s[Math.floor(x)]]??.32,b=VIS[cur.s[Math.floor(x)+1]]??.32,v=a+(b-a)*(x%1);return Math.min(1,env()*(.25+.8*v))};
export const hasVoice=(k?:string)=>!!k&&k in VO;
export const how=(k?:string)=>hasVoice(k)?'rec':get().set.tts&&tts?'tts':'mute';
export function stop(){tok++;cur={i:-1,s:'',on:false};try{au.pause()}catch{}try{tts?.stop()?.catch?.(()=>{})}catch{}}
let paused=false;export function pause(p:boolean){paused=p;if(p){try{au.pause()}catch{}try{tts?.pause()}catch{}}else{if(au.src&&!au.ended&&au.currentTime>0)au.play().catch(()=>{});try{tts?.resume()}catch{}}}
// Соати ҷумла барои овозе, ки вақти дақиқ намедиҳад
const clock=(ms:number)=>{let el=0,l=performance.now();return()=>{const n=performance.now();if(!paused)el+=n-l;l=n;const x=el/ms;return x<.9?x:.9+.1*(1-Math.exp(-(x-.9)*4))}};
const wait=(ms:number,my:number)=>new Promise<void>(ok=>{let left=ms,l=performance.now();const f=()=>{const n=performance.now();if(!paused)left-=n-l;l=n;if(left<=0||my!==tok)ok();else setTimeout(f,40)};f()});
export async function speak(say:string[],key:string|undefined,on:(i:number)=>void):Promise<boolean>{stop();paused=false;const my=tok,{rate,vol}=get().set;
 const to=(i:number)=>{cur={i,s:say[i],on:true};on(i)};const fin=(r:boolean)=>{if(my===tok)cur={i:say.length,s:'',on:false};return r&&my===tok};
 const mute=async(from=0)=>{env=()=>paused?0:.7;for(let i=from;i<say.length;i++){if(my!==tok)return false;const ms=Math.max(1300,say[i].length*62)/rate;const c=clock(ms);fr=c;to(i);await wait(ms,my);if(my!==tok)return false;fr=()=>1;cur.on=true;await wait(220,my)}return fin(true)};
 if(hasVoice(key)){const v=VO[key!];au.src=`voice/${key}.mp3`;au.volume=vol;au.playbackRate=rate;(au as any).defaultPlaybackRate=rate;let c=-1;
  env=()=>{const x=v.e[Math.floor((au.currentTime+.03)*20)];return au.paused||!x?0:parseInt(x,36)/35};fr=()=>{const j=Math.max(0,c),t=v.t[j],T=au.currentTime,w=v.w?.[j];if(w?.length&&say[j]){let x=0;for(const[a,b,m,n]of w){if(T<a)break;x=T>=b?n:m+(n-m)*(T-a)/(b-a)}return x/say[j].length}return t?(T-t[0])/(t[1]-t[0]):1};
  const step=()=>{let i=0;while(i+1<v.t.length&&au.currentTime>=v.t[i+1][0]-.03)i++;if(i!==c&&i<say.length){c=i;to(i)}};
  try{c=0;to(0);await au.play()}catch{if(my!==tok)return false;return mute()}
  return new Promise(ok=>{const id=setInterval(()=>{if(my!==tok){clearInterval(id);ok(false);return}step();if(au.ended||au.currentTime>=v.d-.05){clearInterval(id);ok(fin(true))}else if(au.error){clearInterval(id);mute(Math.max(0,c)).then(ok)}},50)})}
 if(get().set.tts&&tts){let i=-1,off:any,off2:any;try{const L=say.map(spoken);const r=Math.min(1.5,Math.max(.7,rate));const go=(n:number)=>{i=n;fr=clock(Math.max(700,L[n].length*68)/r);to(n)};env=()=>paused?0:.75;go(0);
   off=tts.onLine?.((x:any)=>{if(my!==tok)return;const n=x?.id!=null&&x.id!==''?+x.id:typeof x?.line==='number'?x.line:i+1;if(n!==i&&say[n])go(n);else if(n===0)go(0)});await tts.speak(L.map((text,j)=>({text:text.slice(0,1900),id:String(j)})),{rate:r});return fin(true)}catch(e:any){if(my!==tok)return false;if(e?.code==='not_granted'){tts=null;hooks.forEach(f=>f())}return mute(Math.max(0,i))}finally{typeof off==='function'&&off();typeof off2==='function'&&off2()}}
 return mute()}

// ── Гӯш кардан. Ду роҳ: SpeechRecognition-и браузер ва dictation-и Claude. Роҳе, ки кор кард, дар хотир мемонад.
// Дар барномаи мобилии Claude ҳарду баста мебошанд: он гоҳ hear() бо code:'blocked' хато медиҳад ва синф ба микрофони клавиатура мегузарад.
let dict:any=null;use('dictation').then(d=>{dict=d;hooks.forEach(f=>f())});
const SR=():any=>(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
let rec:any=null,way:''|'sr'|'dict'|'app'='',okLang='';const app=()=>(window as any).AndroidMic;
export function deaf(){try{rec?.abort()}catch{}rec=null}
export function hear(lang:string,partial:(t:string)=>void):Promise<string>{stop();try{rec?.abort()}catch{}
 // Dictation: оғоз бояд рост аз пахши тугма бошад
 const viaDict=()=>new Promise<string>((ok,no)=>{if(!dict){no({code:'blocked'});return}const d=dict;let t='',tm=0,end=false;const o:any[]=[];const fin=(f:()=>void)=>{if(end)return;end=true;clearTimeout(tm);o.forEach(f=>typeof f==='function'&&f());f()};
  const arm=(ms:number)=>{clearTimeout(tm);tm=window.setTimeout(()=>{Promise.resolve(d.stop()).catch(()=>{}).then(()=>setTimeout(()=>fin(()=>ok(t.trim())),250))},ms)};
  o.push(d.onPartial?.((x:any)=>{partial((t+' '+(x?.text||'')).trim());arm(2200)}),d.onFinal?.((x:any)=>{t=(t+' '+(x?.text||'')).trim();partial(t);arm(1200)}),d.onState?.((x:any)=>{if(x?.state==='idle')setTimeout(()=>fin(()=>ok(t.trim())),200)}));
  rec={abort:()=>{Promise.resolve(d.stop()).catch(()=>{});fin(()=>ok(''))}};
  Promise.resolve(d.start()).then(()=>arm(12000),(e:any)=>fin(()=>no({code:e?.code==='dismissed'?'dismissed':'blocked'})))});
 const viaSR=()=>new Promise<string>((ok,no)=>{const L=lang?[lang]:okLang?[okLang]:['tg-TJ','ru-RU'];
  const go=(k:number)=>{let r:any;try{r=new(SR())()}catch{no({code:'blocked'});return}rec=r;r.lang=L[k];r.interimResults=true;r.continuous=false;r.maxAlternatives=1;let t='',err='',up=false,heard=false,end=false,t0=performance.now();
   // Агар браузер на оғоз ва на хато хабар диҳад, интизорӣ бе охир намешавад
   const fin=()=>{if(end)return;end=true;clearTimeout(w);if(t){if(!lang)okLang=L[k];ok(t);return}
     if(err==='aborted'&&rec!==r){ok('');return}
     const bad=err==='language-not-supported'||err==='network'||(!err&&performance.now()-t0<1200&&!heard);
     if(bad&&k+1<L.length){go(k+1);return}
     if((!err&&!up)||err==='not-allowed'||err==='service-not-allowed'||err==='audio-capture'||err==='network'||err==='language-not-supported'||err==='stuck'){no({code:err==='audio-capture'?'nomic':err==='network'?'network':'blocked'});return}ok('')};
   let w=window.setTimeout(()=>{if(!up){err='stuck';try{r.abort()}catch{}fin()}},12000);
   const quiet=()=>{clearTimeout(w);w=window.setTimeout(()=>{try{r.stop()}catch{}setTimeout(fin,1500)},heard?2500:11000)};
   r.onstart=r.onaudiostart=()=>{up=true;quiet()};r.onspeechstart=()=>{heard=true};
   r.onresult=(e:any)=>{heard=true;let f='',p='';for(let i=0;i<e.results.length;i++){const x=e.results[i];if(x.isFinal)f+=x[0].transcript+' ';else p+=x[0].transcript}t=(f+p).replace(/\s+/g,' ').trim();partial(t);quiet()};
   r.onerror=(e:any)=>{err=e.error||'stuck'};r.onend=fin;try{r.start()}catch{err='stuck';fin()}};go(0)});
 // Барномаи Android (APK): шинохти овози худи телефон
 const viaApp=()=>new Promise<string>((ok,no)=>{const L=lang?[lang]:okLang?[okLang]:['tg-TJ','ru-RU'];let k=0,t='',end=false,tm=0;const fin=(f:()=>void)=>{if(end)return;end=true;clearTimeout(tm);(window as any).__mic=undefined;f()};
  const go=()=>{clearTimeout(tm);tm=window.setTimeout(()=>{try{app().stop()}catch{}fin(()=>t?ok(t):no({code:'blocked'}))},25000);app().start(L[k])};
  (window as any).__mic=(ev:string,x:string)=>{if(ev==='part'){if(x){t=x;partial(x)}}else if(ev==='final'){if(x||t){if(!lang)okLang=L[k];partial(x||t)}fin(()=>ok(x||t))}else if(ev==='lang'&&k+1<L.length){k++;go()}else if(ev==='none')fin(()=>ok(t));else fin(()=>no({code:ev==='network'?'network':'blocked'}))};
  rec={abort:()=>{try{app().stop()}catch{}fin(()=>ok(''))}};go()});
 const both:[('sr'|'dict'|'app'),()=>Promise<string>][]=[];if(app()?.start)both.push(['app',viaApp]);else if(SR())both.push(['sr',viaSR]);if(dict)both.push(['dict',viaDict]);if(way==='dict')both.reverse();
 const run=(i:number):Promise<string>=>{if(i>=both.length)return Promise.reject({code:'blocked'});return both[i][1]().then(t=>{if(t)way=both[i][0];return t},e=>{if(i+1<both.length){way=both[i+1][0];return run(i+1)}throw e})};return run(0)}
