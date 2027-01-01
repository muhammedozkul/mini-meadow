// Mağaza ve yönetim panelinin birlikte kullandığı yardımcılar.
export const $ = (s, k = document) => k.querySelector(s);
export const $$ = (s, k = document) => [...k.querySelectorAll(s)];

const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
export const para = (n) => tl.format(n);
export const kurus = (n) => Math.round(Number(n) * 100);
export const kucult = (s) => s.toLocaleLowerCase('tr-TR');

export const satis = (u) => (u.indirimli != null && u.indirimli < u.fiyat ? u.indirimli : u.fiyat);
export const toplamStok = (u) => u.stok.reduce((t, s) => t + s.adet, 0);
export const DURUM_ADLARI = { yeni: 'Yeni', onaylandi: 'Onaylandı', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal' };

/** el('button', { class: 'x', onclick: f }, 'Yazı') → HTML öğesi. Metinler textContent ile girer, HTML olarak yorumlanmaz. */
export function el(etiket, ozellik = {}, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...cocuklar.filter((c) => c != null));
  return e;
}

/** ikonlar.svg içindeki simgeyi döndürür. */
export function ikon(ad) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('class', 'ikon');
  s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  u.setAttribute('href', '/ikonlar.svg#' + ad);
  s.append(u);
  return s;
}

let bildirimZaman;
export function bildirimKapat() {
  const b = $('#bildirim');
  if (b.matches(':popover-open')) b.hidePopover();
}
/** Kısa bilgi mesajı. eylem: { ad, tikla } verilirse yanında düğme çıkar. */
export function bildir(mesaj, eylem) {
  const b = $('#bildirim');
  bildirimKapat();
  // Açık bir <dialog> dışındaki her şey tıklanamaz olur; mesaj o yüzden açık pencerenin içine taşınır.
  ($$('dialog[open]').at(-1) ?? document.body).append(b);
  b.replaceChildren(el('span', { text: mesaj }));
  if (eylem) b.append(el('button', { type: 'button', onclick: () => { bildirimKapat(); eylem.tikla(); } }, eylem.ad));
  b.showPopover();
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(bildirimKapat, eylem ? 4500 : 2800);
}
