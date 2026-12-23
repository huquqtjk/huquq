// Нигоҳдории файл: браузер, iPhone (Share) ва Android (пули TJNative)
interface Nat { begin(name: string, mime: string): void; chunk(b64: string): void; end(share: boolean): string }
const nat = () => (window as any).TJNative as Nat | undefined;
export const isNative = () => !!nat();
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const safeName = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'hujjat';
export async function saveFile(blob: Blob, name: string, share = false): Promise<string> {
  const n = nat();
  if (n) { const u = new Uint8Array(await blob.arrayBuffer()); n.begin(name, blob.type || 'application/octet-stream'); for (let i = 0; i < u.length; i += 393216) n.chunk(b64(u.subarray(i, i + 393216))); const r = n.end(share); if (r.startsWith('ERR')) throw new Error(r); return r; }
  if (share && navigator.canShare) { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return ''; } catch (e: any) { if (e?.name === 'AbortError') return ''; } } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return '';
}
