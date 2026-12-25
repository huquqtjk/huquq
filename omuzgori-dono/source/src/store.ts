import { React } from './vendor.js';
import type { Lesson } from './lessons';
export type TestRec={k:string,g:number,s:string,t:string,ok:number,n:number,ts:number};
export type S={v:1,name:string,school:string,grade:number,done:Record<string,number>,tests:TestRec[],mins:Record<string,number>,stars:number,own:{id:string,g:number,s:string,t:string,text:string}[],set:{side:'l'|'r',rot:boolean,vol:number,rate:number,sub:boolean,tts:boolean,lang:'tj'|'ru'|'en',limit:number},last?:{g:number,s:string,k:string},at:number};
const D:S={v:1,name:'',school:'',grade:0,done:{},tests:[],mins:{},stars:0,own:[],set:{side:'l',rot:true,vol:1,rate:1,sub:true,tts:true,lang:'tj',limit:0},at:0};
const K='omuzgori-dono';let st:S=D;const subs=new Set<()=>void>();
const fix=(x:any):S=>({...D,...x,set:{...D.set,...(x?.set||{})}});
try{const r=localStorage.getItem(K);if(r)st=fix(JSON.parse(r))}catch{}
let doc:any=null,tm=0;const W=window as any;
export const use=async(n:string)=>{try{return W.claude?.use?await W.claude.use(n):null}catch{return null}};
export const cloud={state:'local' as 'local'|'cloud'};
export function set(f:(s:S)=>Partial<S>){st={...st,...f(st),at:Date.now()};try{localStorage.setItem(K,JSON.stringify(st))}catch{}subs.forEach(x=>x());push()}
function push(){if(!doc)return;clearTimeout(tm);tm=window.setTimeout(()=>{doc.set(JSON.parse(JSON.stringify(st))).catch(()=>{})},1500)}
export const get=()=>st;
export function useS(){return React.useSyncExternalStore((f:()=>void)=>{subs.add(f);return()=>subs.delete(f)},get)}
export function wipe(){st={...D,set:st.set,at:Date.now()};try{localStorage.setItem(K,JSON.stringify(st))}catch{}subs.forEach(x=>x());if(doc)doc.set(JSON.parse(JSON.stringify(st))).catch(()=>{})}
(async()=>{const[db,u]=await Promise.all([use('db'),use('user')]);if(!db||!u)return;try{const id=await u.id();if(!id)return;const d=db.doc(`data/users/${id}/profile`);const s=await d.get();if(s.exists){const r=fix(s.data());if(r.at>st.at){st=r;try{localStorage.setItem(K,JSON.stringify(st))}catch{}subs.forEach(x=>x())}}else if(s.metadata?.fromCache)return;doc=d;cloud.state='cloud';if(st.at)push();subs.forEach(x=>x())}catch{}})();
export const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

// ── Китобҳо ва дарсҳои захирашуда дар дастгоҳ (IndexedDB)
export type Book={id:string,name:string,g:number,s:string,pages:string[],toc:{sec:string,t:string,pg:number}[],ts:number};
let dbp:Promise<IDBDatabase>|null=null;
const idb=()=>dbp||=new Promise((ok,no)=>{const r=indexedDB.open('omuzgori-dono',1);r.onupgradeneeded=()=>{r.result.createObjectStore('books',{keyPath:'id'});r.result.createObjectStore('les',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async<T,>(s:string,m:IDBTransactionMode,f:(o:IDBObjectStore)=>IDBRequest<T>)=>{const d=await idb();return new Promise<T>((ok,no)=>{const r=f(d.transaction(s,m).objectStore(s));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})};
export const books=()=>tx<Book[]>('books','readonly',o=>o.getAll()).catch(()=>[] as Book[]);
export const book=(g:number,s:string)=>tx<Book|undefined>('books','readonly',o=>o.get(`${g}-${s}`)).catch(()=>undefined);
export const putBook=(b:Book)=>tx('books','readwrite',o=>o.put(b));
export const delBook=(id:string)=>tx('books','readwrite',o=>o.delete(id));
export const cached=(id:string)=>tx<{id:string,l:Lesson}|undefined>('les','readonly',o=>o.get(id)).then(x=>x?.l).catch(()=>undefined);
export const putLes=(id:string,l:Lesson)=>tx('les','readwrite',o=>o.put({id,l})).catch(()=>{});
export const allLes=()=>tx<{id:string,l:Lesson}[]>('les','readonly',o=>o.getAll()).catch(()=>[]);
const OLD:Record<string,string>={'њ':'ҳ','Њ':'Ҳ','љ':'ҷ','Љ':'Ҷ','ќ':'қ','Ќ':'Қ','ї':'ӣ','Ї':'Ӣ','ў':'ӯ','Ў':'Ӯ','ѓ':'ғ','Ѓ':'Ғ'};
export const tjfix=(s:string)=>s.replace(/[њЊљЉќЌїЇўЎѓЃ]/g,c=>OLD[c]||c);
export async function readBook(f:File,g:number,s:string,prog:(a:number,b:number)=>void):Promise<Book>{let pages:string[]=[];
 if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){const u=new URL('./pdf.min.js',document.baseURI).href;const L:any=await import(u);L.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.js',document.baseURI).href;const d=await L.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;for(let i=1;i<=d.numPages;i++){const c=await(await d.getPage(i)).getTextContent();pages.push(tjfix(c.items.map((x:any)=>x.str+(x.hasEOL?'\n':'')).join('')));if(i%4===0||i===d.numPages){prog(i,d.numPages);await new Promise(r=>setTimeout(r))}}}
 else{const t=tjfix(await f.text());for(let i=0;i<t.length;i+=2200)pages.push(t.slice(i,i+2200))}
 if(pages.join('').replace(/\s/g,'').length<Math.max(40,pages.length*15))throw new Error('scan');
 const toc:Book['toc']=[],seen=new Set<string>();pages.forEach((p,i)=>{const re=/(?:^|\n)\s*(?:§\s*(\d+(?:\.\d+)?)|(\d+\.\d+))\.?\s+([^\n]{3,90})/g;let m;while((m=re.exec(p))){const sec=m[1]||m[2],t=m[3].replace(/[.\s…]+\d*\s*$/,'').trim();if(/^[А-ЯӢӮҒҚҲҶЁA-Z«]/.test(t)&&!seen.has(sec)){seen.add(sec);const low=t===t.toUpperCase()?t[0]+t.slice(1).toLowerCase():t;toc.push({sec,t:low,pg:i+1})}}});
 const b:Book={id:`${g}-${s}`,name:f.name,g,s,pages,toc:toc.length>=4?toc:[],ts:Date.now()};await putBook(b);return b}
const stem=(w:string)=>w.toLowerCase().slice(0,Math.max(4,Math.min(6,w.length-1)));
export function find(b:Book|undefined,q:string,k=3):{pg:number,text:string}[]{if(!b)return[];const T=[...new Set((q.match(/[\p{L}]{4,}/gu)||[]).map(stem))];if(!T.length)return[];const df=T.map(t=>1+b.pages.filter(p=>p.toLowerCase().includes(t)).length);
 return b.pages.map((p,i)=>{const l=p.toLowerCase();let s=0,at=-1;T.forEach((t,j)=>{const n=l.split(t).length-1;if(n){s+=Math.min(n,5)*Math.log(1+b.pages.length/df[j]);if(at<0)at=l.indexOf(t)}});return{pg:i+1,s,text:p.slice(Math.max(0,at-150),at+1000).trim()}}).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,k)}
