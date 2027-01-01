// Açılıştaki çamaşır ipi, çayır çiçekleri ve boy cetveli. Katalog ve sepet magaza.js'te.
import { urunGorseli } from './cizimler.js';
import { $, el, para, satis, toplamStok } from './ortak.js';

const azHareket = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------- çiçekler
/** Her açılışta aynı çayır çıksın diye sabit tohumlu rastgele sayı üreteci. */
function rastgele(tohum) {
  return () => { tohum = (tohum * 16807) % 2147483647; return tohum / 2147483647; };
}
const BASLIKLAR = [
  (b) => `<g transform="scale(${b})">${[0, 45, 90, 135].map((a) => `<ellipse rx="11" ry="3.4" transform="rotate(${a})" fill="#fff"/>`).join('')}<circle r="4.4" fill="#ffc928"/></g>`,
  (b) => `<g transform="scale(${b})"><path d="M-11 -2C-12 -11 -3 -13 0 -8C3 -13 12 -11 11 -2C10 7 4 9 0 9C-4 9 -10 7 -11 -2Z" fill="#e2483a"/><path d="M-5 5C-5 -1 5 -1 5 5C3 9 -3 9 -5 5Z" fill="#8f2018"/></g>`,
  (b) => `<g transform="scale(${b})">${[-60, -30, 0, 30, 60].map((a) => `<path d="M0 4L-3.5 -9L0 -6L3.5 -9Z" transform="rotate(${a})" fill="#4a6fe0"/>`).join('')}<path d="M-4 3H4L2.5 9H-2.5Z" fill="#2f6b43"/></g>`,
];
export function cicekleriDik() {
  document.querySelectorAll('[data-cicekler]').forEach((kap, sira) => {
    const r = rastgele(41 + sira * 7);
    const en = kap.clientWidth;
    const parcalar = [];
    for (let x = 4; x < en; x += 9 + r() * 16) {
      const boy = 22 + r() * 62;
      const egim = (r() - 0.5) * 14;
      const cicekli = r() < 0.42;
      const yesil = ['#2f7d45', '#3f9150', '#256b3b'][Math.floor(r() * 3)];
      const govde = cicekli
        ? `<path d="M0 0Q${egim / 3} ${-boy / 2} ${egim} ${-boy}" stroke="${yesil}" stroke-width="2.6" fill="none"/><path d="M${egim / 4} ${-boy * 0.35}q9 -3 12 -11q-10 0 -12 11Z" fill="${yesil}"/>` +
          `<g transform="translate(${egim} ${-boy})">${BASLIKLAR[Math.floor(r() * r() * 3)]((0.75 + r() * 0.5).toFixed(2))}</g>`
        : `<path d="M-2.5 0Q${egim / 2} ${-boy * 0.5} ${egim} ${-boy * 0.75}Q${egim / 2 + 3} ${-boy * 0.4} 2.5 0Z" fill="${yesil}"/>`;
      parcalar.push(`<g transform="translate(${x.toFixed(0)} 110)"><g class="sap" style="animation-delay:${(-r() * 5).toFixed(1)}s">${govde}</g></g>`);
    }
    kap.innerHTML = `<svg width="${en}" height="110" viewBox="0 0 ${en} 110">${parcalar.join('')}</svg>`;
  });
}

// ---------------------------------------------------------------- çamaşır ipi
/** Stoktaki ürünlerden, çizimleri birbirinden farklı olanları öne alarak ipe asılacakları seçer. */
function ipeSec(urunler, n) {
  const stokta = urunler.filter((u) => toplamStok(u) > 0);
  const gorulen = new Set();
  const farkli = stokta.filter((u) => { const a = u.gorsel || u.cizim; return !gorulen.has(a) && gorulen.add(a); });
  return [...farkli, ...stokta.filter((u) => !farkli.includes(u))].slice(0, n);
}

export function ipiKur(urunler, urunAc) {
  const sahne = $('#ipSahne');
  const hero = $('#hero');
  let asililar = [];
  let adet = 0;

  function as(n) {
    for (const a of asililar) a.dugme.remove();
    asililar = ipeSec(urunler, n).map((u) => {
      const dugme = el('button', { class: 'asili', type: 'button', 'aria-label': `${u.ad}, ${para(satis(u))}`, onclick: () => urunAc(u.id) },
        urunGorseli(u, { asili: true }), el('span', { class: 'asili-ad', text: u.ad }));
      sahne.append(dugme);
      return { dugme, kumas: dugme.firstChild, aci: 0, hiz: 0, x: 0, faz: Math.random() * 6 };
    });
    adet = n;
  }

  function yerlestir() {
    const en = sahne.clientWidth, boy = sahne.clientHeight;
    const n = en < 560 ? 3 : en < 900 ? 4 : en < 1200 ? 5 : 6;
    if (n !== adet) as(n);
    const buyukluk = asililar[0]?.dugme.offsetWidth ?? 0;
    const bas = 26, sarkma = Math.min(120, en * 0.085), kenar = en < 560 ? 8 : Math.max(18, en * 0.025);
    const ipY = (t) => bas + 4 * sarkma * t * (1 - t);
    const ic = en - 2 * kenar;
    $('#ipYolu').setAttribute('d', `M${kenar} ${bas}Q${en / 2} ${bas + 2 * sarkma} ${en - kenar} ${bas}`);
    $('#direkler').innerHTML = [kenar, en - kenar].map((x) => `<rect x="${x - 6}" y="${bas - 20}" width="12" height="${boy}" rx="5"/><rect x="${x - 20}" y="${bas - 6}" width="40" height="9" rx="4"/>`).join('');
    asililar.forEach((a, i) => {
      const t = (i + 0.5) / asililar.length * 0.94 + 0.03;
      a.x = kenar + ic * t;
      a.egim = Math.atan2(4 * sarkma * (1 - 2 * t), ic) * 57.3; // ipin o noktadaki eğimi
      a.dugme.style.transform = `translate(${a.x - buyukluk / 2}px, ${ipY(t) - buyukluk * 0.12}px)`;
      a.kumas.style.transform = `rotate(${a.egim}deg)`;
    });
  }

  // Rüzgâr: her kıyafet mandaldan sallanan küçük bir sarkaç. İmleç hızla geçince esinti verir.
  let gorunur = true, once = 0, kare = 0;
  function dongu(z) {
    const dt = Math.min(0.033, (z - once) / 1000);
    once = z;
    for (const a of asililar) {
      const esinti = Math.sin(z / 900 - a.x / 260) * 9 + Math.sin(z / 370 + a.faz) * 4;
      a.hiz += (-26 * a.aci - 1.9 * a.hiz + esinti * 3) * dt;
      a.aci = Math.max(-28, Math.min(28, a.aci + a.hiz * dt));
      a.kumas.style.transform = `rotate(${(a.egim + a.aci).toFixed(2)}deg)`;
    }
    kare = requestAnimationFrame(dongu);
  }
  function calistir() {
    cancelAnimationFrame(kare);
    if (gorunur && !azHareket.matches) { once = performance.now(); kare = requestAnimationFrame(dongu); }
  }
  hero.addEventListener('pointermove', (e) => {
    const x = e.clientX - sahne.getBoundingClientRect().left;
    for (const a of asililar) {
      const uzak = Math.abs(a.x - x);
      if (uzak < 150) a.hiz += Math.max(-40, Math.min(40, e.movementX)) * (1 - uzak / 150) * 0.9;
    }
  });
  new IntersectionObserver(([g]) => { gorunur = g.isIntersecting; calistir(); }).observe(hero);
  azHareket.addEventListener('change', () => { yerlestir(); calistir(); });

  let en = 0;
  new ResizeObserver(() => {
    if (sahne.clientWidth === en) return;
    en = sahne.clientWidth;
    yerlestir();
    cicekleriDik();
  }).observe(sahne);
}

export function yildizlariSer() {
  const r = rastgele(97);
  $('#yildizlar').append(...Array.from({ length: 46 }, () => {
    const s = el('i');
    const b = 1.5 + r() * 2.5;
    s.style.cssText = `left:${(r() * 100).toFixed(1)}%;top:${(r() * 62).toFixed(1)}%;width:${b}px;height:${b}px;animation-delay:${(-r() * 4).toFixed(1)}s`;
    return s;
  }));
}

// ---------------------------------------------------------------- boy cetveli
export const BEDENLER = [
  { ad: '0-3 ay', boy: [50, 62], kilo: '3,5-6' }, { ad: '3-6 ay', boy: [62, 68], kilo: '6-8' },
  { ad: '6-12 ay', boy: [68, 80], kilo: '8-10' }, { ad: '12-18 ay', boy: [80, 86], kilo: '10-11,5' },
  { ad: '18-24 ay', boy: [86, 92], kilo: '11,5-13' }, { ad: '2-3 yaş', boy: [92, 98], kilo: '13-15' },
  { ad: '3-4 yaş', boy: [98, 104], kilo: '15-17' }, { ad: '4-5 yaş', boy: [104, 110], kilo: '17-19' },
  { ad: '5-6 yaş', boy: [110, 116], kilo: '19-21' }, { ad: '7-8 yaş', boy: [116, 128], kilo: '22-27' },
  { ad: '9-10 yaş', boy: [128, 140], kilo: '27-33' },
];
/** Boya uyan ilk beden; tam sınırda kalan çocuk bir süre daha giysin diye küçük bedende bırakılır. */
export const boydanBeden = (cm) => BEDENLER.find((b) => cm <= b.boy[1]) ?? BEDENLER.at(-1);

const SAHNE_BOY = 440, YER = 404, OLCEK = 2.5; // 1 cm = 2,5 birim
const cmY = (cm) => YER - cm * OLCEK;

export function boySahnesiKur(degisti) {
  const kap = $('#boySahne');
  const cizgiler = [];
  for (let cm = 0; cm <= 150; cm += 5) {
    const buyuk = cm % 10 === 0;
    cizgiler.push(`<path d="M62 ${cmY(cm)}H${buyuk ? 88 : 76}"/>` + (buyuk && cm ? `<text x="96" y="${cmY(cm) + 4.5}">${cm}</text>` : ''));
  }
  kap.innerHTML = `<svg viewBox="0 0 400 ${SAHNE_BOY}" aria-hidden="true">
    <path class="boy-tepe" d="M0 372C90 336 190 372 270 360S370 350 400 362V440H0Z"/>
    <rect x="58" y="12" width="68" height="${YER - 12}" rx="6" class="cetvel"/><g class="cetvel-cizgi">${cizgiler.join('')}</g>
    <g id="boySeviye"><path d="M126 0H352" class="seviye"/><g transform="translate(330 0)"><rect x="-40" y="-17" width="80" height="34" rx="8" class="seviye-etiket"/><text id="boyEtiket" text-anchor="middle" y="6"></text></g></g>
    <path id="boySap" class="sap-kalin"/><g id="boyYapraklar"></g>
    <g id="boyCicek">${[0, 30, 60, 90, 120, 150].map((a) => `<ellipse rx="38" ry="8.5" transform="rotate(${a})" fill="#fff"/>`).join('')}<circle r="15" fill="#ffc928"/><circle cx="-5" cy="-2" r="1.8" fill="#5b3d10"/><circle cx="5" cy="-2" r="1.8" fill="#5b3d10"/><path d="M-5 4Q0 9 5 4" fill="none" stroke="#5b3d10" stroke-width="2" stroke-linecap="round"/></g>
    <path class="boy-cim" d="M0 412C100 398 300 398 400 412V440H0Z"/></svg>`;

  const girdi = $('#boyKaydir');
  const yaprak = (y, yon) => `<path transform="translate(212 ${y}) scale(${yon} 1)" d="M0 0C14 -4 34 -16 40 -34C18 -34 2 -20 0 0Z" class="yaprak"/>`;
  function ciz(cm) {
    const y = cmY(cm);
    $('#boySeviye').setAttribute('transform', `translate(0 ${y})`);
    $('#boyEtiket').textContent = `${cm} cm`;
    $('#boySap').setAttribute('d', `M212 410Q204 ${(y + 410) / 2} 212 ${y + 38}`);
    $('#boyCicek').setAttribute('transform', `translate(212 ${y + 38})`); // çiçeğin tepesi tam boy çizgisinde
    $('#boyYapraklar').innerHTML = [0.28, 0.5, 0.7].map((o, i) => (cm * OLCEK * (1 - o) > 90 ? yaprak(YER - cm * OLCEK * o, i % 2 ? -1 : 1) : '')).join('');
  }
  function ayarla(cm) {
    cm = Math.max(50, Math.min(140, Math.round(cm)));
    girdi.value = cm;
    girdi.style.setProperty('--oran', `${((cm - 50) / 90) * 100}%`);
    ciz(cm);
    degisti(cm);
  }
  girdi.addEventListener('input', () => ayarla(Number(girdi.value)));
  // iPhone'da kaydırıcı yalnız tutamaçtan sürüklenir; çubuğun herhangi bir yerine dokunmak da çalışsın.
  const xten = (e) => { const k = girdi.getBoundingClientRect(); ayarla(50 + ((e.clientX - k.left - 15) / (k.width - 30)) * 90); };
  girdi.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { girdi.setPointerCapture(e.pointerId); xten(e); } });
  girdi.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && girdi.hasPointerCapture(e.pointerId)) xten(e); });
  // Resme tıklayınca / fareyle sürükleyince çiçek oraya uzar.
  const yden = (e) => { const k = kap.getBoundingClientRect(); ayarla((YER - ((e.clientY - k.top) / k.height) * SAHNE_BOY) / OLCEK); };
  kap.addEventListener('click', yden);
  kap.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && e.buttons === 1) yden(e); });
  return ayarla;
}
