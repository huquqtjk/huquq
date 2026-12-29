export type Lang = 0 | 1 | 2; // 0 = тоҷикӣ, 1 = русӣ, 2 = англисӣ
export type Tri = [string, string, string];
export type Origin = 'template' | 'source' | 'ai' | 'user';
export interface Profile { first: string; last: string; inst: string; faculty: string; dept: string; course: string; group: string }
export interface TitleInfo {
  org: string; inst: string; faculty: string; dept: string; author: string; teacher: string;
  course: string; group: string; topic: string; year: string; city: string; subject: string;
}
export interface Doc {
  id: string; type: string; lang: Lang; title: TitleInfo; content: string; origins: Origin[];
  theme?: number; frame?: number; created: number; updated: number; history?: string[];
}
export interface LibFile { id: string; name: string; ext: string; size: number; text: string; pages: number; added: number; blob?: Blob; fixedFont?: boolean }
export interface Settings { lang: Lang; theme: 'auto' | 'light' | 'dark'; lite: boolean; model?: string; fs?: number }
export interface Msg { role: 'user' | 'bot'; text: string; via?: 'ai' | 'search' | 'calc' | 'info'; ts: number }
