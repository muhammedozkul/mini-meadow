import { cizimSvg, urunGorseli } from './cizimler.js';
import { $, $$, DURUM_ADLARI, bildir, bildirimKapat, el, ikon, kucult, kurus, para, satis, toplamStok } from './ortak.js';
import { BEDENLER, boySahnesiKur, boydanBeden, cicekleriDik, ipiKur, yildizlariSer } from './sahne.js';

const BOS_FILTRE = { kategori: 'hepsi', yas: 'hepsi', beden: 'hepsi', cinsiyet: 'hepsi', ara: '', stokta: false, favori: false };
const durum = {
  ayarlar: {}, kategoriler: [], urunler: [],
  filtre: { ...BOS_FILTRE }, sira: 'onerilen',
  sepet: [], favoriler: [], siparisler: [],
  kupon: null,  // { kod, tur, deger, altSinir }
  boy: null,    // boy cetvelinde seçilen cm; seçilmediyse null
  secili: null, // açık ürün penceresi: { urun, beden, adet }
};

// ---------------------------------------------------------------- tarayıcıda saklananlar
function sakla(ad, deger) {
  try { localStorage.setItem('minimeadow-' + ad, JSON.stringify(deger)); } catch { /* gizli pencere ya da dolu */ }
}
function getir(ad) {
  try { return JSON.parse(localStorage.getItem('minimeadow-' + ad)); } catch { return null; }
}
const dizi = (v, uygun) => (Array.isArray(v) ? v.filter(uygun) : []);
function saklananlariOku() {
  durum.sepet = dizi(getir('sepet'), (k) => k && typeof k.urunId === 'string' && typeof k.beden === 'string' && Number.isInteger(k.adet) && k.adet > 0);
  durum.favoriler = dizi(getir('favoriler'), (f) => typeof f === 'string');
  durum.siparisler = dizi(getir('siparisler'), (s) => s && typeof s.no === 'string' && typeof s.takip === 'string');
}

// ---------------------------------------------------------------- yardımcılar
const urunBul = (id) => durum.urunler.find((u) => u.id === id);
const kategoriAdi = (id) => durum.kategoriler.find((k) => k.id === id)?.ad ?? '';
const indirimde = (u) => satis(u) < u.fiyat;
const indirimOrani = (u) => Math.round((1 - satis(u) / u.fiyat) * 100);
const yasAdi = (u) => (u.yasGrubu === 'bebek' ? 'Bebek' : 'Çocuk');

const fiyatParcalari = (u) => (indirimde(u)
  ? [el('b', { class: 'indirimde', text: para(satis(u)) }), el('s', { text: para(u.fiyat) })]
  : [el('b', { text: para(u.fiyat) })]);

// ---------------------------------------------------------------- veri
async function yukle() {
  try {
    const cevap = await fetch('/api/magaza', { cache: 'no-store' });
    const veri = await cevap.json();
    if (!cevap.ok) throw new Error(veri.hata);
    Object.assign(durum, { ayarlar: veri.ayarlar, kategoriler: veri.kategoriler, urunler: veri.urunler });
    return true;
  } catch (h) {
    const mesaj = h instanceof TypeError || h instanceof SyntaxError || !h.message ? 'Sunucuya ulaşılamadı. Mini Meadow.command açık mı?' : h.message;
    $('#urunler').replaceChildren(el('div', { class: 'yukleme-hata' }, el('p', { text: mesaj }),
      el('button', { class: 'dugme ikincil', type: 'button', onclick: () => location.reload() }, 'Yeniden dene')));
    return false;
  }
}

function ayarlariUygula() {
  const a = durum.ayarlar;
  $('#duyuru').textContent = a.duyuru;
  $('#duyuru').hidden = !a.duyuru;
  for (const s of ['#logoAd', '#altAd']) $(s).textContent = a.magazaAdi;
  document.title = `${a.magazaAdi} · Çocuk Giyim`;
  $('#altSlogan').textContent = a.slogan || '';
  $('#kargoBilgi').textContent = a.ucretsizKargo > 0 ? `${para(a.ucretsizKargo).replace(/,00$/, '')} üzeri kargo ücretsiz` : 'Kargo ücretsiz';
}

// ---------------------------------------------------------------- katalog
function kategorileriCiz() {
  const sayi = (id) => durum.urunler.filter((u) => u.kategori === id).length;
  const cip = (id, ad, ornek) => el('button', {
    class: 'cip', type: 'button', 'aria-pressed': String(durum.filtre.kategori === id),
    onclick: () => filtreUygula({ kategori: id }),
  }, ornek ? urunGorseli(ornek) : null, el('span', { text: ad }), ornek ? el('small', { text: String(sayi(id)) }) : null);
  $('#kategoriCipler').replaceChildren(cip('hepsi', 'Hepsi'),
    ...durum.kategoriler.filter((k) => sayi(k.id)).map((k) => cip(k.id, k.ad, durum.urunler.find((u) => u.kategori === k.id))));
}

function bedenSecenekleriniDoldur() {
  // Önce ölçü tablosundaki bedenler (küçükten büyüğe), sonra çorap/bere gibi kendi ölçüsü olanlar.
  const tablo = BEDENLER.map((b) => b.ad);
  const diger = [...new Set(durum.urunler.flatMap((u) => u.stok.map((s) => s.beden)))].filter((b) => !tablo.includes(b));
  const grup = (ad, liste) => el('optgroup', { label: ad }, ...liste.map((b) => el('option', { value: b, text: b })));
  $('#bedenSec').replaceChildren(el('option', { value: 'hepsi', text: 'Hepsi' }), grup('Kıyafet', tablo), ...(diger.length ? [grup('Aksesuar', diger)] : []));
}

const bedeniVar = (u, beden) => u.stok.some((s) => s.beden === beden && s.adet > 0);

function filtrele() {
  const f = durum.filtre;
  const ara = kucult(f.ara.trim());
  const liste = durum.urunler.filter((u) =>
    (f.kategori === 'hepsi' || u.kategori === f.kategori) &&
    (f.yas === 'hepsi' || u.yasGrubu === f.yas) &&
    (f.beden === 'hepsi' || bedeniVar(u, f.beden)) &&
    (f.cinsiyet === 'hepsi' || u.cinsiyet === f.cinsiyet || (f.cinsiyet !== 'unisex' && u.cinsiyet === 'unisex')) &&
    (!f.stokta || toplamStok(u) > 0) &&
    (!f.favori || durum.favoriler.includes(u.id)) &&
    (!ara || kucult(`${u.ad} ${u.aciklama} ${kategoriAdi(u.kategori)}`).includes(ara)));
  const sirala = {
    onerilen: (a, b) => b.yeni - a.yeni,
    yeni: (a, b) => b.yeni - a.yeni,
    artan: (a, b) => satis(a) - satis(b),
    azalan: (a, b) => satis(b) - satis(a),
    indirim: (a, b) => indirimOrani(b) - indirimOrani(a),
  }[durum.sira];
  // Hangi sıralama seçilirse seçilsin tükenenler sonda kalır.
  return liste.sort((a, b) => (toplamStok(b) > 0) - (toplamStok(a) > 0) || sirala(a, b));
}

function favoriDugmesi(u) {
  const secili = durum.favoriler.includes(u.id);
  return el('button', { class: 'yuvarlak-dugme favori', type: 'button', 'aria-pressed': String(secili), 'aria-label': `${u.ad} favorilerde`, onclick: () => favoriDegistir(u) }, ikon('kalp'));
}

function bedenAraligi(u) {
  const b = u.stok.filter((s) => s.adet > 0).map((s) => s.beden);
  return b.length > 1 ? `${b[0]} ile ${b.at(-1)} arası` : b[0] ?? '';
}

function urunKarti(u, sira) {
  const stok = toplamStok(u);
  const rozet = stok === 0 ? ['tukendi', 'Tükendi'] : indirimde(u) ? ['indirim', `%${indirimOrani(u)} indirim`] : stok <= 3 ? ['az', 'Son ürünler'] : u.yeni ? ['yeni', 'Yeni'] : null;
  const kart = el('article', { class: 'urun' + (stok ? '' : ' tukendi'), 'data-id': u.id },
    el('button', { class: 'urun-gorsel', type: 'button', tabindex: '-1', 'aria-hidden': 'true', onclick: () => urunAc(u.id) }, urunGorseli(u, { asili: true })),
    el('div', { class: 'urun-etiket' },
      rozet ? el('span', { class: 'rozet-etiket ' + rozet[0], text: rozet[1] }) : null,
      el('h3', {}, el('button', { type: 'button', onclick: () => urunAc(u.id) }, u.ad)),
      el('p', { class: 'urun-beden', text: stok ? bedenAraligi(u) : 'Yakında yeniden ipte' }),
      el('div', { class: 'fiyat' }, ...fiyatParcalari(u)),
      favoriDugmesi(u)));
  kart.style.setProperty('--gecikme', `${-(sira * 0.7) % 4}s`);
  return kart;
}

function urunleriCiz() {
  const f = durum.filtre;
  const liste = filtrele();
  $('#urunler').replaceChildren(...liste.map(urunKarti));
  $('#bosSonuc').hidden = liste.length > 0;
  $('#bosMesaj').textContent = f.favori && !durum.favoriler.length
    ? 'Henüz favorin yok. Beğendiğin kıyafetin kalbine dokun, burada biriksin.'
    : 'Bu seçime uyan kıyafet ipte yok. Filtrelerden birini kaldırmayı dene.';
  $('#sonucSayi').textContent = `${liste.length} ürün`;

  const secimAdi = (id) => $(id).selectedOptions[0].textContent;
  const etkin = [
    f.ara.trim() && ['ara', `“${f.ara.trim()}”`], f.yas !== 'hepsi' && ['yas', secimAdi('#yasSec')],
    f.beden !== 'hepsi' && ['beden', `Beden: ${f.beden}`], f.cinsiyet !== 'hepsi' && ['cinsiyet', secimAdi('#cinsiyetSec')],
    f.stokta && ['stokta', 'Stokta olanlar'], f.favori && ['favori', 'Favorilerim'],
  ].filter(Boolean);
  $('#etkinFiltreler').hidden = !etkin.length;
  $('#etkinFiltreler').replaceChildren(...etkin.map(([ad, yazi]) => el('button', { type: 'button', 'aria-label': `${yazi} filtresini kaldır`, onclick: () => filtreUygula({ [ad]: BOS_FILTRE[ad] }) }, yazi, ikon('kapat'))));
  const panelde = etkin.filter(([ad]) => !['ara', 'favori'].includes(ad)).length;
  $('#filtreAcYazi').textContent = panelde ? `Filtrele (${panelde})` : 'Filtrele';
}

/** Filtreyi değiştirir, form öğelerini ve listeyi buna göre günceller. kaydir: katalog başına gider. */
function filtreUygula(degisen, { kaydir = false } = {}) {
  const f = Object.assign(durum.filtre, degisen);
  if (kucult($('#arama').value) !== kucult(f.ara)) $('#arama').value = f.ara;
  $('#yasSec').value = f.yas;
  $('#bedenSec').value = f.beden;
  $('#cinsiyetSec').value = f.cinsiyet;
  $('#stoktaSec').checked = f.stokta;
  if ('kategori' in degisen) kategorileriCiz();
  urunleriCiz();
  if (kaydir) $('#katalog').scrollIntoView();
}

function filtreleriBagla() {
  let araZaman;
  $('#arama').addEventListener('input', (e) => {
    clearTimeout(araZaman);
    araZaman = setTimeout(() => filtreUygula({ ara: e.target.value }), 150);
  });
  for (const [id, ad] of [['#yasSec', 'yas'], ['#bedenSec', 'beden'], ['#cinsiyetSec', 'cinsiyet']]) {
    $(id).addEventListener('change', (e) => filtreUygula({ [ad]: e.target.value }));
  }
  $('#siraSec').addEventListener('change', (e) => { durum.sira = e.target.value; urunleriCiz(); });
  $('#stoktaSec').addEventListener('change', (e) => filtreUygula({ stokta: e.target.checked }));
  $('#filtreSifirla').addEventListener('click', () => filtreUygula({ ...BOS_FILTRE }));
  $('#filtreAc').addEventListener('click', (e) => {
    const acik = $('#filtreler').classList.toggle('acik');
    e.currentTarget.setAttribute('aria-expanded', String(acik));
  });
  for (const a of $$('.menu a[data-yas]')) a.addEventListener('click', () => filtreUygula({ ...BOS_FILTRE, yas: a.dataset.yas }));
}

// ---------------------------------------------------------------- favoriler
function favoriSayisiniYaz() {
  const n = durum.favoriler.filter(urunBul).length;
  $('#favoriSayi').textContent = n;
  $('#favoriSayi').hidden = !n;
}
function favoriDegistir(u) {
  const vardi = durum.favoriler.includes(u.id);
  durum.favoriler = vardi ? durum.favoriler.filter((f) => f !== u.id) : [...durum.favoriler, u.id];
  sakla('favoriler', durum.favoriler);
  favoriSayisiniYaz();
  if (durum.filtre.favori) urunleriCiz();
  else $(`.urun[data-id="${CSS.escape(u.id)}"] .favori`)?.setAttribute('aria-pressed', String(!vardi));
  if (durum.secili) favoriYazisi();
  bildir(vardi ? `${u.ad} favorilerden çıktı` : `${u.ad} favorilerine eklendi`);
}

// ---------------------------------------------------------------- ürün penceresi
const sepettekiAdet = (id, beden) => durum.sepet.find((k) => k.urunId === id && k.beden === beden)?.adet ?? 0;

/** Adres çubuğuna #urun=... yazılır: geri tuşu pencereyi kapatır, bağlantı paylaşılabilir. */
function urunAc(id, { gecmis = true } = {}) {
  const u = urunBul(id);
  if (!u) return;
  const p = $('#urunPencere');
  if (gecmis) history[p.open ? 'replaceState' : 'pushState']({ urun: id }, '', '#urun=' + encodeURIComponent(id));
  const uygun = u.stok.filter((s) => s.adet > 0).map((s) => s.beden);
  const oneri = durum.boy && boydanBeden(durum.boy).ad;
  durum.secili = { urun: u, adet: 1, oneri, beden: uygun.length === 1 ? uygun[0] : uygun.includes(durum.filtre.beden) ? durum.filtre.beden : uygun.includes(oneri) ? oneri : null };
  $('#pGorsel').replaceChildren(urunGorseli(u, { asili: true }));
  $('#pKat').textContent = `${kategoriAdi(u.kategori)}, ${kucult(yasAdi(u))}`;
  $('#pAd').textContent = u.ad;
  $('#pFiyat').replaceChildren(...fiyatParcalari(u));
  $('#pAcik').textContent = u.aciklama;
  $('#pAcik').hidden = !u.aciklama;
  favoriYazisi();
  yakisanlariCiz(u);
  pencereGuncelle();
  if (!p.open) p.showModal();
  p.scrollTop = 0;
  $('.p-bilgi', p).scrollTop = 0;
}

function favoriYazisi() {
  const secili = durum.favoriler.includes(durum.secili.urun.id);
  $('#pFavori').setAttribute('aria-pressed', String(secili));
  $('#pFavori span').textContent = secili ? 'Favorilerinde' : 'Favorilere ekle';
}

/** Aynı yaş grubundan, başka kategoriden ve başka türden üç parça; kız/erkek ayrımına uyar. */
function yakisanlariCiz(u) {
  const turler = new Set([u.cizim]);
  const liste = durum.urunler.filter((a) =>
    a.id !== u.id && a.kategori !== u.kategori && a.yasGrubu === u.yasGrubu && toplamStok(a) > 0 &&
    (a.cinsiyet === u.cinsiyet || a.cinsiyet === 'unisex' || u.cinsiyet === 'unisex') &&
    !turler.has(a.cizim) && turler.add(a.cizim)).slice(0, 3);
  $('#yakisanlar').hidden = !liste.length;
  $('#yakisanListe').replaceChildren(...liste.map((a) => el('button', { type: 'button', onclick: () => urunAc(a.id) },
    urunGorseli(a), el('span', { text: a.ad }), el('b', { text: para(satis(a)) }))));
}

function pencereGuncelle() {
  const { urun: u, beden, adet, oneri } = durum.secili;
  $('#pBedenler').replaceChildren(...u.stok.map((s) => el('button', {
    class: 'beden-secim', type: 'button', disabled: s.adet === 0, 'aria-pressed': String(s.beden === beden),
    'aria-label': s.adet === 0 ? `${s.beden}, tükendi` : s.beden,
    onclick: () => { Object.assign(durum.secili, { beden: s.beden, adet: 1 }); pencereGuncelle(); $('#pBedenler [aria-pressed="true"]').focus(); },
  }, s.beden)));
  const s = u.stok.find((x) => x.beden === beden);
  const kalan = s ? s.adet - sepettekiAdet(u.id, beden) : 0;
  $('#pBedenNot').textContent = !toplamStok(u) ? 'Bütün bedenler tükendi.'
    : s && kalan <= 0 ? 'Bu bedenin stoktaki tamamı zaten sepetinde.'
    : s && s.adet <= 3 ? `Bu bedenden son ${s.adet} ürün.`
    : oneri && u.stok.some((x) => x.beden === oneri) ? `${durum.boy} cm boy için önerimiz: ${oneri}${bedeniVar(u, oneri) ? '' : ' (tükendi)'}`
    : '';
  $('#pAdet').textContent = adet;
  $('#pAzalt').disabled = adet <= 1;
  $('#pArttir').disabled = !s || adet >= kalan;
  const ekle = $('#pEkle');
  ekle.disabled = !s || kalan <= 0;
  ekle.textContent = !toplamStok(u) ? 'Tükendi' : !s ? 'Önce beden seç' : kalan <= 0 ? 'Hepsi sepetinde' : `Sepete at, ${para((kurus(satis(u)) * adet) / 100)}`;
}

function pencereyiBagla() {
  const p = $('#urunPencere');
  p.addEventListener('close', () => {
    durum.secili = null;
    if (!location.hash.startsWith('#urun=')) return;
    if (history.state?.urun) history.back(); // pencereyi biz açtıysak geçmişte fazladan adım kalmasın
    else history.replaceState(null, '', location.pathname);
  });
  $('#pAzalt').addEventListener('click', () => { durum.secili.adet -= 1; pencereGuncelle(); });
  $('#pArttir').addEventListener('click', () => { durum.secili.adet += 1; pencereGuncelle(); });
  $('#pFavori').addEventListener('click', () => favoriDegistir(durum.secili.urun));
  $('#pPaylas').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); bildir('Bağlantı kopyalandı'); } catch { bildir('Kopyalanamadı. Adres çubuğundaki bağlantıyı kopyalayabilirsin.'); }
  });
  $('#pEkle').addEventListener('click', () => {
    const { urun: u, beden, adet } = durum.secili;
    const yer = $('#pGorsel .cizim, #pGorsel .foto').getBoundingClientRect();
    sepeteEkle(u.id, beden, adet);
    p.close();
    sepeteUcur(u, yer);
    bildir(`${u.ad} (${beden}) sepette`, { ad: 'Sepete git', tikla: sepetAc });
  });
  const adrestenAc = () => {
    const id = location.hash.startsWith('#urun=') ? decodeURIComponent(location.hash.slice(6)) : null;
    if (id && urunBul(id)) urunAc(id, { gecmis: false });
    else if (p.open) p.close();
  };
  window.addEventListener('popstate', adrestenAc);
  return adrestenAc;
}

/** Kıyafet ipten düşüp sepete uçar. */
function sepeteUcur(u, bas) {
  const sepet = $('#sepetAc');
  sepet.classList.remove('zipla');
  void sepet.offsetWidth; // animasyon baştan başlasın
  sepet.classList.add('zipla');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const son = sepet.getBoundingClientRect();
  const ucan = el('div', { class: 'ucan' }, urunGorseli(u));
  Object.assign(ucan.style, { left: `${bas.left}px`, top: `${bas.top}px`, width: `${bas.width}px` });
  document.body.append(ucan);
  const dx = son.left + son.width / 2 - bas.left - bas.width / 2;
  const dy = son.top + son.height / 2 - bas.top - bas.width / 2;
  ucan.animate([
    { transform: 'none' },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.5 - 60}px) scale(.55) rotate(14deg)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(40deg)`, opacity: 0.6 },
  ], { duration: 620, easing: 'ease-in' });
  setTimeout(() => ucan.remove(), 600);
}

// ---------------------------------------------------------------- sepet
/** Sepeti güncel ürün ve stoklarla karşılaştırır: kalkan ürünü çıkarır, stoğu aşan adedi düşürür. */
function sepetiDenetle() {
  const notlar = [];
  durum.sepet = durum.sepet.filter((k) => {
    const u = urunBul(k.urunId);
    const stok = u?.stok.find((x) => x.beden === k.beden)?.adet ?? 0;
    if (!stok) { notlar.push(`${u ? `${u.ad} (${k.beden})` : 'Bir ürün'} artık stokta yok, sepetten çıkarıldı.`); return false; }
    if (k.adet > stok) { k.adet = stok; notlar.push(`${u.ad} (${k.beden}) için stokta ${stok} adet kaldı, adet düşürüldü.`); }
    return true;
  });
  sakla('sepet', durum.sepet);
  return notlar;
}

function sepeteEkle(id, beden, adet) {
  const k = durum.sepet.find((x) => x.urunId === id && x.beden === beden);
  if (k) k.adet += adet; else durum.sepet.push({ urunId: id, beden, adet });
  sepetiDenetle();
  sepetCiz();
}

/** Bütün tutarlar kuruş. Sunucu siparişte aynı hesabı yeniden yapar; buradaki yalnız gösterim. */
function tutarlar() {
  const ara = durum.sepet.reduce((t, k) => t + kurus(satis(urunBul(k.urunId))) * k.adet, 0);
  const sinir = kurus(durum.ayarlar.ucretsizKargo || 0);
  const kargo = ara === 0 || ara >= sinir ? 0 : kurus(durum.ayarlar.kargoUcreti || 0);
  const k = durum.kupon;
  const kuponEksik = k ? Math.max(0, kurus(k.altSinir) - ara) : 0;
  const indirim = !k || kuponEksik ? 0 : k.tur === 'yuzde' ? Math.floor((ara * k.deger) / 100) : Math.min(ara, kurus(k.deger));
  return { ara, kargo, indirim, kuponEksik, sinir, toplam: ara - indirim + kargo };
}

function kalemSatiri(k) {
  const u = urunBul(k.urunId);
  const stok = u.stok.find((x) => x.beden === k.beden).adet;
  const degistir = (yeni) => {
    if (yeni <= 0) durum.sepet = durum.sepet.filter((x) => x !== k);
    else k.adet = Math.min(yeni, stok);
    sakla('sepet', durum.sepet);
    sepetCiz();
  };
  const kaldir = () => {
    const yer = durum.sepet.indexOf(k);
    degistir(0);
    bildir(`${u.ad} sepetten çıktı`, { ad: 'Geri al', tikla: () => { durum.sepet.splice(yer, 0, k); sepetiDenetle(); sepetCiz(); } });
  };
  return el('li', { class: 'kalem' }, urunGorseli(u),
    el('div', { class: 'kalem-bilgi' },
      el('b', { text: u.ad }),
      el('small', { text: k.beden }),
      el('div', { class: 'adet', role: 'group', 'aria-label': `${u.ad} adedi` },
        el('button', { type: 'button', 'aria-label': 'Azalt', onclick: () => (k.adet === 1 ? kaldir() : degistir(k.adet - 1)) }, '−'),
        el('output', { text: String(k.adet) }),
        el('button', { type: 'button', 'aria-label': 'Arttır', disabled: k.adet >= stok, onclick: () => degistir(k.adet + 1) }, '+'))),
    el('div', { class: 'kalem-sag' },
      el('b', { text: para((kurus(satis(u)) * k.adet) / 100) }),
      el('button', { class: 'sil', type: 'button', 'aria-label': `${u.ad} ürününü kaldır`, onclick: kaldir }, 'Kaldır')));
}

function sepetCiz(uyarilar = []) {
  const adet = durum.sepet.reduce((t, k) => t + k.adet, 0);
  $('#sepetSayi').textContent = adet;
  $('#sepetSayi').hidden = !adet;
  $('#sepetAc').setAttribute('aria-label', adet ? `Sepeti aç, ${adet} ürün` : 'Sepeti aç');
  $('#sepetBos').hidden = adet > 0;
  $('#ozet').hidden = $('#kargoCubuk').hidden = !adet;
  $('#kalemler').replaceChildren(...durum.sepet.map(kalemSatiri));
  $('#sepetUyari').hidden = !uyarilar.length;
  $('#sepetUyari').replaceChildren(...uyarilar.map((m) => el('li', { text: m })));

  const t = tutarlar();
  const yaz = (id, k) => { $(id).textContent = para(k / 100); };
  yaz('#araToplam', t.ara);
  yaz('#genelToplam', t.toplam);
  yaz('#formToplam', t.toplam);
  $('#kargoTutar').textContent = t.kargo ? para(t.kargo / 100) : 'Ücretsiz';
  $('#kuponForm').hidden = !!durum.kupon;
  $('#indirimSatir').hidden = !durum.kupon;
  if (durum.kupon) {
    $('#indirimAd').textContent = `Kupon ${durum.kupon.kod}`;
    $('#indirimTutar').textContent = t.indirim ? '−' + para(t.indirim / 100) : para(0);
    kuponNotu(t.kuponEksik ? `Kuponun çalışması için ${para(t.kuponEksik / 100)} daha ekle.` : '');
  }
  const kalan = t.sinir - t.ara;
  $('#kargoMesaj').textContent = kalan > 0 ? `${para(kalan / 100)} daha ekle, kargo bizden olsun.` : 'Kargon ücretsiz.';
  $('#kargoDolu').style.width = `${Math.min(100, t.sinir ? (t.ara / t.sinir) * 100 : 100)}%`;
  adimBasligi();
}

function kuponNotu(mesaj) {
  $('#kuponNot').textContent = mesaj;
  $('#kuponNot').hidden = !mesaj;
}

async function gonderJson(yol, govde) {
  const cevap = await fetch(yol, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Mini-Meadow': '1' }, body: JSON.stringify(govde) });
  return { kod: cevap.status, tamam: cevap.ok, veri: await cevap.json() };
}

let adim = 'sepet';
function adimBasligi() {
  const adet = durum.sepet.reduce((t, k) => t + k.adet, 0);
  $('#sepetBaslik').textContent = { sepet: adet ? `Sepetim (${adet})` : 'Sepetim', form: 'Teslimat', tamam: 'Son adım', siparisler: 'Siparişlerim' }[adim];
}
function adimGoster(ad) {
  adim = ad;
  for (const a of $$('[data-adim]')) a.hidden = a.dataset.adim !== ad;
  $('#geriDon').hidden = !['form', 'siparisler'].includes(ad);
  $('#siparislerimAc').hidden = ad !== 'sepet' || !durum.siparisler.length;
  adimBasligi();
}
function sepetAc() {
  bildirimKapat();
  adimGoster('sepet');
  if (!$('#sepet').open) $('#sepet').showModal();
}

/** Sipariş durumları sunucudan, yalnız bu tarayıcıda saklı takip anahtarlarıyla sorulur. */
async function siparislerimiAc() {
  adimGoster('siparisler');
  if (!$('#sepet').open) $('#sepet').showModal();
  const kap = $('#siparislerim');
  if (!durum.siparisler.length) return kap.replaceChildren(el('p', { class: 'form-bilgi', text: 'Bu tarayıcıdan verilmiş sipariş yok. Sipariş verdiğinde durumunu buradan izleyebilirsin.' }));
  kap.replaceChildren(el('p', { class: 'form-bilgi', text: 'Durumlar getiriliyor…' }));
  try {
    const { tamam, veri } = await gonderJson('/api/takip', { siparisler: durum.siparisler });
    if (!tamam) throw new Error(veri.hata);
    const ASAMA = ['yeni', 'onaylandi', 'kargoda', 'teslim'];
    kap.replaceChildren(...veri.siparisler.map((s) => {
      const yer = ASAMA.indexOf(s.durum);
      return el('article', { class: 'takip' },
        el('header', {}, el('b', { text: s.no }), el('span', { text: para(s.toplam) })),
        el('p', { text: s.kalemler.map((k) => `${k.adet} × ${k.ad} (${k.beden})`).join(', ') }),
        s.durum === 'iptal' ? el('p', { class: 'form-hata', text: 'Bu sipariş iptal edildi.' })
          : el('ol', {}, ...ASAMA.map((a, i) => el('li', { class: i <= yer ? 'gecti' : '', 'aria-current': i === yer ? 'step' : null }, a === 'yeni' ? 'Alındı' : a === 'teslim' ? 'Teslim' : DURUM_ADLARI[a]))));
    }));
    if (!veri.siparisler.length) kap.replaceChildren(el('p', { class: 'form-bilgi', text: 'Siparişlerin mağaza kaydından silinmiş.' }));
  } catch {
    kap.replaceChildren(el('p', { class: 'form-hata', text: 'Durumlar alınamadı. Sunucu açık mı? Sonra yeniden dene.' }));
  }
}

function sepetiBagla() {
  $('#sepetAc').addEventListener('click', sepetAc);
  $('#geriDon').addEventListener('click', () => adimGoster('sepet'));
  $('#siparislerimAc').addEventListener('click', siparislerimiAc);
  $('#altSiparis').addEventListener('click', siparislerimiAc);
  const form = $('#siparisForm');
  $('#devamEt').addEventListener('click', () => { adimGoster('form'); $('#formHata').hidden = true; form.ad.focus(); });

  $('#kuponForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const kod = e.target.kod.value.trim();
    if (!kod) return kuponNotu('Önce kupon kodunu yaz.');
    try {
      const { tamam, veri } = await gonderJson('/api/kupon', { kod });
      if (!tamam) return kuponNotu(veri.hata);
      durum.kupon = veri;
      e.target.reset();
      sepetCiz();
    } catch { kuponNotu('Sunucuya ulaşılamadı, tekrar dene.'); }
  });
  $('#kuponKaldir').addEventListener('click', () => { durum.kupon = null; kuponNotu(''); sepetCiz(); });

  form.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const hataYaz = (m) => { $('#formHata').textContent = m; $('#formHata').hidden = !m; };
    hataYaz('');
    const eksik = ['ad', 'adres'].map((a) => form[a]).filter((a) => !a.value.trim());
    for (const a of eksik) a.setAttribute('aria-invalid', 'true');
    if (eksik.length) {
      hataYaz(eksik.length === 2 ? 'Ad soyad ve teslimat adresini yaz.' : eksik[0] === form.ad ? 'Ad soyad yaz.' : 'Teslimat adresini yaz.');
      return eksik[0].focus();
    }
    $('#gonder').disabled = true;
    // Pencereyi kullanıcı tıklarken açıyoruz; yoksa tarayıcı açılır pencere engelleyicisine takılır.
    const wa = window.open('', '_blank');
    try {
      const { kod, tamam, veri } = await gonderJson('/api/siparis', {
        musteri: { ad: form.ad.value, telefon: form.telefon.value, adres: form.adres.value, not: form.not.value },
        kalemler: durum.sepet,
        kupon: tutarlar().indirim ? durum.kupon.kod : '',
      });
      if (!tamam) {
        wa?.close();
        if (kod === 409) { // stok değişmiş: ürünleri yenile, sepeti düzelt, nedenini sepette göster
          if (!(await yukle())) return hataYaz(veri.hata);
          const notlar = sepetiDenetle();
          urunleriCiz();
          sepetCiz(notlar.length ? notlar : [veri.hata]);
          adimGoster('sepet');
        } else if (kod === 422) { // kupon bu arada kapanmış ya da süresi dolmuş
          durum.kupon = null;
          sepetCiz();
          kuponNotu(veri.hata);
          adimGoster('sepet');
        } else hataYaz(veri.hata || 'Sipariş gönderilemedi.');
        return;
      }
      if (wa) { wa.opener = null; wa.location.href = veri.whatsapp; }
      const ilk = urunBul(durum.sepet[0].urunId);
      $('#tamamSanat').innerHTML = ilk.gorsel ? cizimSvg('tisort', '#5fae6e', 'papatya', { asili: true }) : cizimSvg(ilk.cizim, ilk.renk, ilk.desen, { asili: true });
      $('#siparisNo').textContent = veri.no;
      $('#waLink').href = veri.whatsapp;
      $('#mesajOnizleme').textContent = veri.mesaj;
      durum.siparisler = [{ no: veri.no, takip: veri.takip }, ...durum.siparisler].slice(0, 20);
      sakla('siparisler', durum.siparisler);
      Object.assign(durum, { sepet: [], kupon: null });
      sakla('sepet', durum.sepet);
      kuponNotu('');
      form.reset();
      adimGoster('tamam');
      sepetCiz();
    } catch {
      wa?.close();
      hataYaz('Sunucuya ulaşılamadı. Sunucunun açık olduğunu kontrol edip tekrar dene.');
    } finally {
      $('#gonder').disabled = false;
    }
  });
}

// ---------------------------------------------------------------- boy cetveli
function boyuBagla() {
  $('#olcuTablo').replaceChildren(...BEDENLER.map((b) => el('tr', { 'data-beden': b.ad },
    el('td', { text: b.ad }), el('td', { text: b.boy.join('-') }), el('td', { text: b.kilo }))));
  let ilk = true;
  const ayarla = boySahnesiKur((cm) => {
    const b = boydanBeden(cm);
    const sayi = durum.urunler.filter((u) => bedeniVar(u, b.ad)).length;
    $('#boyDeger').textContent = `${cm} cm`;
    $('#boyBeden').textContent = b.ad;
    $('#boyOlcu').textContent = `${b.boy.join('-')} cm, ${b.kilo} kg`;
    $('#boyGoster').textContent = sayi ? `Bu bedendeki ${sayi} kıyafeti göster` : 'Bu bedende ürün kalmadı';
    $('#boyGoster').disabled = !sayi;
    for (const s of $$('#olcuTablo tr')) s.classList.toggle('secili', s.dataset.beden === b.ad);
    if (!ilk) { durum.boy = cm; sakla('boy', cm); }
  });
  const kayitli = Number(getir('boy'));
  if (kayitli >= 50 && kayitli <= 140) durum.boy = kayitli;
  ayarla(durum.boy ?? 101);
  ilk = false;
  $('#boyGoster').addEventListener('click', () => filtreUygula({ ...BOS_FILTRE, beden: boydanBeden(Number($('#boyKaydir').value)).ad }, { kaydir: true }));
}

// ---------------------------------------------------------------- başlat
async function basla() {
  cicekleriDik();
  yildizlariSer();
  for (const d of $$('dialog')) { // arka plana ya da çarpıya tıklayınca kapanır
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-kapat]')) d.close(); });
  }
  $('#urunler').replaceChildren(...Array.from({ length: 8 }, () => el('div', { class: 'urun iskelet' }, el('div', { class: 'urun-gorsel' }, el('div')), el('div', { class: 'urun-etiket' }))));
  saklananlariOku();
  if (!(await yukle())) return;

  ayarlariUygula();
  bedenSecenekleriniDoldur();
  filtreleriBagla();
  kategorileriCiz();
  urunleriCiz();
  favoriSayisiniYaz();
  ipiKur(durum.urunler, urunAc);
  boyuBagla();
  sepetiBagla();
  sepetCiz(sepetiDenetle());
  pencereyiBagla()(); // adres #urun=... ile geldiyse pencereyi hemen aç
  $('#favoriAc').addEventListener('click', () => filtreUygula({ ...BOS_FILTRE, favori: !durum.filtre.favori }, { kaydir: true }));

  window.addEventListener('storage', (e) => { // başka sekmede değişirse burada da güncellensin
    if (!e.key?.startsWith('minimeadow-')) return;
    saklananlariOku();
    sepetCiz(sepetiDenetle());
    favoriSayisiniYaz();
    urunleriCiz();
  });
}

basla();
