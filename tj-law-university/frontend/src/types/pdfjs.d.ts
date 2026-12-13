// Сохтори ҳадди ақали pdfjs-dist (legacy build), ки дар PdfReader истифода мешавад.
declare module "pdfjs-dist/legacy/build/pdf.mjs" {
  export const GlobalWorkerOptions: { workerSrc: string };
  export function getDocument(src: { url: string; withCredentials?: boolean }): { promise: Promise<unknown> };
}
