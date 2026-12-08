/* TJ LEGAL CASES — service worker: ҳамаи файлҳо барои кори бе интернет нигоҳ дошта мешаванд */
const CACHE = "tjlc-1.0.0-b68948df52";
const FILES = ["./", "./icons/apple-touch-icon.png", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-32.png", "./icons/icon-512.png", "./icons/icon-64.png", "./icons/icon-maskable-512.png", "./img/c01_cctv.png", "./img/c01_finger.png", "./img/c01_pawn.jpg", "./img/c01_photo.png", "./img/c01_plan.png", "./img/c02_ident.jpg", "./img/c02_med.png", "./img/c02_plan.jpg", "./img/c02_receipt.png", "./img/c03_ad.jpg", "./img/c03_chat.jpg", "./img/c03_scheme.png", "./img/c03_transfers.png", "./img/c04_med.jpg", "./img/c04_photo.jpg", "./img/c04_plan.jpg", "./img/c05_autopsy.png", "./img/c05_dna.png", "./img/c05_photo.jpg", "./img/c05_plan.png", "./img/c06_banknotes.png", "./img/c06_phono.png", "./img/c06_uv.png", "./img/c07_banknotes.png", "./img/c07_permit.jpg", "./img/c07_plan.png", "./img/c08_car.png", "./img/c08_photo.jpg", "./img/c08_scheme.png", "./img/c09_diploma.jpg", "./img/c09_letter.jpg", "./img/c09_stamp.png", "./img/c10_chart.png", "./img/c10_ledger.jpg", "./img/c10_plan.jpg", "./img/c11_chain.png", "./img/c11_contract.jpg", "./img/c11_poa.jpg", "./img/c12_bank.png", "./img/c12_calc.png", "./img/c12_receipt.jpg", "./img/c13_cert.jpg", "./img/c14_budget.png", "./img/c14_transfers.png", "./img/c15_costs.png", "./img/c15_med.png", "./img/c15_scheme.jpg", "./img/c16_cert.jpg", "./img/c16_protocol.jpg", "./img/c16_radar.jpg", "./img/c16_road.jpg", "./img/c17_cctv.png", "./img/c18_receipt.png", "./img/c18_video.png", "./img/c19_chart.png", "./img/c19_contract.jpg", "./img/c20_act.jpg", "./img/c20_calc.png", "./img/c21_split.png", "./index.html", "./manifest.webmanifest"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
    const copy = resp.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    return resp;
  }).catch(() => caches.match("./index.html"))));
});
