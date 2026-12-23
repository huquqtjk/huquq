import { createContext, useContext } from 'react';
import type { Doc, LibFile, Profile, Settings } from '../types';
export interface Ctx { docs: Doc[]; files: LibFile[]; profile: Profile; settings: Settings; logos: Record<string, string>; saveDoc(d: Doc): Promise<void>; removeDoc(id: string): Promise<void>; addFiles(f: File[]): Promise<LibFile[]>; addText(name: string, text: string): Promise<LibFile>; removeFile(id: string): Promise<void>; setProfile(p: Profile): Promise<void>; setSettings(s: Settings): Promise<void>; setLogo(inst: string, f: File | null): Promise<void>; reload(): Promise<void> }
export const C = createContext<Ctx>(null as unknown as Ctx); export const useC = () => useContext(C);
export const go = (h: string, replace = false) => { if (replace) { history.replaceState(null, '', '#/' + h); window.dispatchEvent(new HashChangeEvent('hashchange')); } else location.hash = '#/' + h; };
export const acadYear = () => { const d = new Date(), y = d.getFullYear(); return d.getMonth() >= 7 ? `${y}–${y + 1}` : `${y - 1}–${y}`; };
