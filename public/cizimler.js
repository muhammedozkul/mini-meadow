// Ürün çizimleri: her kıyafet parça parça (kol, gövde, cep...) SVG olarak çizilir; renk ve desen üründen gelir.
// Fotoğraf kullanılmadığı için telif sorunu yoktur; panelden fotoğraf yüklenirse onun yerine fotoğraf görünür.

export const CIZIM_ADLARI = {
  tisort: 'Tişört', sweatshirt: 'Kapüşonlu sweatshirt', pantolon: 'Pantolon', etek: 'Pileli etek', elbise: 'Elbise',
  salopet: 'Salopet', body: 'Kısa kollu body', uzunbody: 'Uzun kollu body', mont: 'Şişme mont', yagmurluk: 'Yağmurluk',
  bere: 'Bere', corap: 'Çorap',
};
export const DESEN_ADLARI = {
  duz: 'Düz', cizgili: 'Çizgili', puantiye: 'Puantiyeli', yildiz: 'Yıldızlı', papatya: 'Papatyalı', ekose: 'Ekose', fitil: 'Fitilli',
};

// Mandalların tuttuğu yer (200x200 kutuda). Asılı çizimde kutu kaydırılır ki ip hep aynı yüksekliğe denk gelsin.
const ASKI = {
  tisort: { x: [74, 126], y: 36 }, body: { x: [78, 122], y: 37 }, uzunbody: { x: [78, 122], y: 37 },
  elbise: { x: [85, 115], y: 34 }, pantolon: { x: [70, 130], y: 37 }, etek: { x: [77, 123], y: 42 },
  sweatshirt: { x: [91, 109], y: 14 }, mont: { x: [80, 120], y: 40 }, yagmurluk: { x: [91, 109], y: 14 },
  salopet: { x: [79, 121], y: 20 }, bere: { x: [100], y: 26 }, corap: { x: [51, 113], y: 36 },
};
const IP_PAYI = 24; // ipin, kutunun üst kenarından uzaklığı (200'de 24 = %12; CSS'teki --ip-yeri ile aynı)

// ---------------------------------------------------------------- renk
function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbHex = (...v) => '#' + v.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
/** Rengi koyulaştırırken hafifçe laciverte çeker; düz siyah eklemek kumaşı kirli gösteriyor. */
function koyulastir(h, oran) {
  const [r, g, b] = hexRgb(h);
  return rgbHex(r * (1 - oran) + 30 * oran, g * (1 - oran) + 24 * oran, b * (1 - oran) + 64 * oran);
}
function acik(h, oran) {
  const [r, g, b] = hexRgb(h);
  return rgbHex(r + (255 - r) * oran, g + (255 - g) * oran, b + (255 - b) * oran);
}

// ---------------------------------------------------------------- desenler
function desenIci(desen, r) {
  const ak = 'rgba(255,255,255,.72)';
  switch (desen) {
    case 'cizgili': return [18, 18, `<rect width="18" height="8" fill="${ak}"/>`];
    case 'puantiye': return [22, 22, `<circle cx="6" cy="6" r="3.6" fill="${ak}"/><circle cx="17" cy="17" r="3.6" fill="${ak}"/>`];
    case 'yildiz': return [30, 30, `<path d="M9 2.5l2 4.3 4.6.5-3.4 3.2.9 4.6L9 12.8l-4.1 2.3.9-4.6L2.4 7.3l4.6-.5Z" fill="${ak}"/><circle cx="23" cy="22" r="2.2" fill="${ak}"/>`];
    case 'papatya': {
      const cicek = (x, y, b) => `<g transform="translate(${x} ${y}) scale(${b})">` +
        [0, 60, 120].map((a) => `<ellipse rx="6" ry="2.1" transform="rotate(${a})" fill="#fff"/>`).join('') + '<circle r="2.2" fill="#ffc928"/></g>';
      return [34, 34, cicek(9, 9, 1) + cicek(26, 26, 0.8)];
    }
    case 'ekose': return [26, 26, `<rect width="11" height="26" fill="rgba(255,255,255,.3)"/><rect width="26" height="11" fill="rgba(255,255,255,.3)"/>` +
      `<path d="M18.5 0V26M0 18.5H26" stroke="${koyulastir(r, 0.5)}" stroke-opacity=".5" stroke-width="1.4"/>`];
    case 'fitil': return [6, 6, `<rect width="2.2" height="6" fill="${koyulastir(r, 0.35)}" fill-opacity=".45"/><rect x="3.4" width="1.3" height="6" fill="rgba(255,255,255,.22)"/>`];
    default: return null;
  }
}

// ---------------------------------------------------------------- kıyafetler
const ayna = (ic) => `<g transform="matrix(-1 0 0 1 200 0)">${ic}</g>`;
const KOL_KISA = 'M69 38C54 43 38 55 25 76C32 87 42 94 53 97C57 88 61 82 67 78Z';
const KOL_UZUN = 'M65 47C50 54 40 82 30 128C37 134 44 136 51 135C55 116 59 101 64 90Z';
const BODY_GOVDE = 'M72 40Q80 34 87 32Q100 46 113 32Q120 34 128 40L134 76C132 100 135 118 139 131C130 146 118 157 114 171Q100 176 86 171C82 157 70 146 61 131C65 118 68 100 66 76Z';

/**
 * Her tür, katmanları sırayla döndürür. k.p = renkli + desenli kumaş parçası, k.d = desensiz parça,
 * k.kat = kumaş kıvrımı, k.dikis = kesik dikiş çizgisi.
 */
const TURLER = {
  tisort(k) {
    const kol = k.p(KOL_KISA, 28) + k.dikis('M30 72C37 82 45 88 55 91');
    return k.d('M86 30Q100 38 114 30Q100 48 86 30Z', k.ic) + kol + ayna(kol) +
      k.p('M66 40C74 34 82 31 86 30Q100 46 114 30C118 31 126 34 134 40L138 76C137 110 138 140 141 167Q100 175 59 167C62 140 63 110 62 76Z') +
      k.d('M86 30Q100 46 114 30L120 32Q100 57 80 32Z', k.koyu) + k.kat('M84 128C80 142 80 154 82 166M122 112C126 134 125 150 123 166M70 150C71 156 71 160 70 165') +
      k.dikis('M60 161Q100 169 140 161');
  },
  body(k) {
    const kol = k.p('M74 39C60 44 46 55 36 71C42 81 50 86 58 88C61 82 64 78 68 74Z', 28) + k.dikis('M40 67C46 76 53 80 61 82');
    return kol + ayna(kol) + govdeBody(k);
  },
  uzunbody(k) {
    const kol = k.p('M74 39C58 46 45 72 34 112C38 118 45 121 52 121C57 103 62 90 68 80Z', 18) +
      k.d('M34.5 110C39 117 46 120 52.5 120L50 131C43 132 35 128 31 122Z', k.koyu);
    return kol + ayna(kol) + govdeBody(k);
  },
  elbise(k) {
    const firfir = k.p('M81 35C70 37 61 47 58 59C64 65 73 65 79 60Z', 20) + k.dikis('M62 57C67 61 73 61 78 57');
    return k.d('M90 32Q100 40 110 32Q100 52 90 32Z', k.ic) + firfir + ayna(firfir) +
      k.p('M79 90Q100 96 121 90C132 112 150 138 165 158C161 168 152 166 145 170C137 176 127 168 118 173C108 179 98 170 88 175C79 179 70 169 60 171C50 173 41 167 35 158C50 138 68 112 79 90Z') +
      k.kat('M88 98C80 124 72 146 60 168M100 99C100 126 96 150 89 172M113 98C120 124 128 148 144 168M107 99C112 128 118 152 118 170', 1.2) +
      k.p('M80 36Q84 32 90 32Q100 52 110 32Q116 32 120 36C119 50 120 60 125 69L122 92Q100 98 78 92L75 69C80 60 81 50 80 36Z') +
      k.d('M78 87Q100 94 122 87L123 97Q100 104 77 97Z', k.koyu) +
      k.d('M100 95C92 86 85 86 84 92C83 99 90 102 100 97C110 102 117 99 116 92C115 86 108 86 100 95Z', k.acik) +
      k.d('M98 97L91 113L97 110L100 99L103 110L109 113L102 97Z', k.acik) + `<circle cx="100" cy="96" r="3.4" fill="${k.koyu}"/>` +
      k.dikis('M40 157C47 163 54 165 60 163C70 161 79 171 88 167C98 162 108 171 118 165C127 160 137 168 145 162C151 159 156 160 160 157');
  },
  pantolon(k) {
    const bacak = k.p('M61 46Q80 50 101 50L99 88C97 112 95 136 93 158Q78 163 62 158C57 120 57 80 61 46Z') +
      k.d('M62 156Q78 162 93 156L89 172Q77 175 66 172Z', k.koyu) + k.kat('M70 160V171M77 161V172M84 160V171', 1) +
      k.kat('M96 74C90 82 82 86 74 87M64 112C70 118 78 120 84 119') + k.dikis('M66 52C67 62 73 69 82 71');
    return bacak + ayna(bacak) + k.kat('M100 52V88', 1.2) +
      k.d('M62 34Q100 39 138 34L140 47Q100 52 60 47Z', k.koyu) + k.kat('M72 36V47M82 37V48M92 38V49M108 38V49M118 37V48M128 36V47', 0.9) +
      `<path d="M97 48C94 56 92 62 93 69M103 48C106 55 108 60 107 66" fill="none" stroke="${k.acik}" stroke-width="2.6" stroke-linecap="round"/>`;
  },
  etek(k) {
    const n = 8, ust = [70, 130], alt = [33, 167];
    const yer = (a, i) => a[0] + ((a[1] - a[0]) * i) / n;
    const yay = (x, y) => y - ((x - 100) / 67) ** 2 * 14;
    let s = k.p('M70 53Q100 58 130 53C141 82 155 112 167 143Q100 171 33 143C45 112 59 82 70 53Z');
    for (let i = 0; i < n; i++) { // her pilenin bir yanı gölgede
      const [u1, u2, a1, a2] = [yer(ust, i), yer(ust, i + 1), yer(alt, i), yer(alt, i + 1)];
      const kirik = a1 + (a2 - a1) * 0.42;
      s += `<path d="M${u1} 55L${a1} ${yay(a1, 157)}L${kirik} ${yay(kirik, 157)}L${u1 + (u2 - u1) * 0.3} 56Z" fill="${k.golgeRenk}" fill-opacity=".2"/>`;
    }
    return s + k.d('M69 40Q100 45 131 40L132 54Q100 60 68 54Z', k.koyu) + k.dikis('M37 140Q100 165 163 140') +
      `<circle cx="121" cy="49.5" r="3.4" fill="${k.acik}"/>`;
  },
  sweatshirt(k) {
    const kol = k.p(KOL_UZUN, 16) + k.d('M30.5 126C37 133 44 135 51.5 134L49 147C41 148 32 145 26 139Z', k.koyu) + k.kat('M56 84C52 90 46 94 42 95');
    return k.d('M75 47C69 22 83 9 100 9C117 9 131 22 125 47Q100 64 75 47Z', k.renk) +
      k.d('M83 47C79 30 89 20 100 20C111 20 121 30 117 47Q100 58 83 47Z', k.ic) + kol + ayna(kol) +
      k.p('M62 50C70 44 77 42 82 42Q100 60 118 42C123 42 130 44 138 50L141 84C140 116 141 140 142 158Q100 166 58 158C59 140 60 116 59 84Z') +
      k.kat('M79 45Q100 66 121 45', 1.6) + k.d('M59 156Q100 164 141 156L139 171Q100 178 61 171Z', k.koyu) +
      k.kat('M72 160V172M84 162V174M100 163V175M116 162V174M128 160V172', 0.9) +
      k.d('M77 115Q100 118 123 115L134 147Q100 153 66 147Z', k.golgeRenk, 0.16) + k.dikis('M77 115Q100 118 123 115M77 115L67 145M123 115L133 145') +
      `<path d="M92 56C90 64 91 72 90 80M108 56C110 63 109 69 111 76" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>`;
  },
  mont(k) {
    let kol = '', govde = '';
    for (let i = 0; i < 4; i++) kol += `<g transform="rotate(${15 + i} 62 54)">${k.yuvarlak(38 - i * 0.5, 50 + i * 23, 31, 26, 11)}</g>`;
    kol += `<g transform="rotate(18 62 54)">${k.d('M41 140H64V150Q52 153 41 150Z', k.koyu)}</g>`;
    for (let i = 0; i < 5; i++) govde += k.yuvarlak(61 - i * 1.2, 46 + i * 25, 78 + i * 2.4, 28, 12);
    return kol + ayna(kol) + govde +
      k.d('M78 48C77 38 81 32 88 31Q100 35 112 31C119 32 123 38 122 48Q100 56 78 48Z', k.koyu) +
      `<path d="M100 50V174" stroke="${k.koyu}" stroke-width="5"/><path d="M100 50V172" stroke="${k.acik}" stroke-width="1.6" stroke-dasharray="2 2.6"/>` +
      `<rect x="97" y="52" width="6" height="11" rx="2.5" fill="${k.acik}"/>` +
      k.dikis('M70 128L82 139M130 128L118 139');
  },
  yagmurluk(k) {
    const kol = k.p(KOL_UZUN, 16) + k.d('M32.5 117C39 124 46 126 53 125L51 135C44 136 37 134 30 128Z', '#fff', 0.85);
    const cep = k.d('M68 124H90V131Q79 135 68 131Z', k.koyu) + k.dikis('M69 133V150Q79 154 89 150V133');
    return k.d('M74 48C67 22 82 8 100 8C118 8 133 22 126 48Q100 64 74 48Z', k.renk) +
      k.d('M83 48C79 30 88 19 100 19C112 19 121 30 117 48Q100 58 83 48Z', k.ic) + kol + ayna(kol) +
      k.p('M65 50C73 45 79 43 83 43Q100 60 117 43C121 43 127 45 135 50C139 90 147 128 153 163Q100 175 47 163C53 128 61 90 65 50Z') +
      k.kat('M80 46Q100 66 120 46', 1.6) + k.d('M59 92Q100 98 141 92L142.5 102Q100 108 57.5 102Z', '#fff', 0.85) +
      k.kat('M100 58V170', 1.4) + cep + ayna(cep) +
      [72, 88, 114, 138].map((y) => `<circle cx="106" cy="${y}" r="3.6" fill="${k.koyu}"/>`).join('') + k.dikis('M50 157Q100 168 150 157');
  },
  salopet(k) {
    const aski = k.d('M79 54C77 40 75 29 74 18L85 17C87 29 88 41 89 55Z', k.koyu);
    const cep = k.dikis('M70 94C71 106 78 112 90 112');
    const paca = k.d('M57.5 158Q74 164 92 159L90 171Q74 175 56.5 170Z', k.acik);
    return aski + ayna(aski) + k.p('M76 50Q100 55 124 50L129 90Q100 96 71 90Z') +
      k.p('M66 84Q100 91 134 84C138 112 141 140 143 168Q126 173 109 169L101 122H99L91 169Q74 173 57 168C59 140 62 112 66 84Z') +
      k.kat('M100 92V122M96 124C88 130 78 132 70 131M104 124C112 130 122 132 130 131') + paca + ayna(paca) +
      k.d('M67 83Q100 90 133 83L134 92Q100 99 66 92Z', k.koyu) + cep + ayna(cep) +
      k.d('M87 60H113V75Q100 82 87 75Z', k.golgeRenk, 0.16) + k.dikis('M87 60H113V75Q100 82 87 75Z') +
      `<circle cx="84" cy="56" r="4.6" fill="#ffc928"/><circle cx="116" cy="56" r="4.6" fill="#ffc928"/>`;
  },
  bere(k) {
    let pon = '';
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; pon += `<circle cx="${(100 + 13 * Math.cos(a)).toFixed(1)}" cy="${(42 + 13 * Math.sin(a)).toFixed(1)}" r="6.5"/>`; }
    const nervur = [54, 66, 78, 90, 102, 114, 126, 138].map((x) => `M${x} ${129 + (1 - ((x - 96) / 50) ** 2) * 5}v22`).join('');
    return k.p('M50 130C47 84 70 56 100 56C130 56 153 84 150 130Q100 140 50 130Z') +
      k.kat('M100 58V134M84 60C74 78 70 104 71 133M116 60C126 78 130 104 129 133', 1.3) +
      `<g fill="${k.acik}">${pon}<circle cx="100" cy="42" r="15"/></g><path d="M92 38l4 3M104 34l-1 5M108 46l-5-1M96 50l2-4" stroke="${k.koyu}" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>` +
      k.d('M44 124Q100 138 156 124C160 132 160 144 156 152Q100 166 44 152C40 144 40 132 44 124Z', k.koyu) + k.kat(nervur, 1.5);
  },
  corap(k) {
    const govde = 'M36 34Q51 37 66 34L66 106C68 118 82 126 90 136C98 148 89 163 74 164L60 164C44 162 34 149 36 128Z';
    const tek = k.p(govde) + k.d('M79 128C85 131 88 134 90 136C98 148 89 163 74 164C70 152 72 138 79 128Z', k.koyu) +
      k.d('M36.2 126C46 128 54 138 54 163C42 159 35 146 36.2 126Z', k.koyu) + k.d('M35 34Q51 37 67 34L67 50Q51 53 35 50Z', k.koyu) + k.kat('M43 36V50M51 37V51M59 36V50', 1);
    return tek + `<g transform="translate(62 3)">${tek}</g>`;
  },
};
function govdeBody(k) {
  return k.d('M87 32Q100 40 113 32Q100 48 87 32Z', k.ic) + k.p(BODY_GOVDE) +
    k.d('M87 32Q100 46 113 32L119 34Q100 57 81 34Z', k.koyu) +
    `<path d="M61 131C70 146 82 157 86 171M139 131C130 146 118 157 114 171" fill="none" stroke="${k.koyu}" stroke-width="4.5" stroke-linecap="round"/>` +
    k.kat('M70 118C74 126 80 132 87 136M130 118C126 126 120 132 113 136') +
    [92, 100, 108].map((x) => `<circle cx="${x}" cy="168" r="2.6" fill="#fff" stroke="${k.koyu}"/>`).join('');
}

const mandal = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-4" y="-13" width="8" height="27" rx="2.6" fill="#dba463"/>` +
  `<path d="M.400 -13H1.4A2.6 2.6 0 0 1 4 -10.4V11.4A2.6 2.6 0 0 1 1.4 14H.400Z" fill="#b87f42"/><path d="M-4.6 -1.5H4.6" stroke="#8b97a0" stroke-width="2.4"/></g>`;

let sayac = 0;

/** Kıyafet çizimini SVG metni olarak döndürür. asili: true ise mandallarla birlikte, ip hizasına oturacak biçimde. */
export function cizimSvg(cizim, renk = '#7cc4f2', desen = 'duz', { asili = false } = {}) {
  const tur = Object.hasOwn(TURLER, cizim) ? cizim : 'tisort';
  const r = /^#[0-9a-f]{6}$/i.test(renk) ? renk : '#7cc4f2';
  const id = 'c' + ++sayac;
  const golgeRenk = koyulastir(r, 0.75);
  const ic = desenIci(desen, r);
  const acilar = new Set();
  const k = {
    renk: r, koyu: koyulastir(r, 0.26), ic: koyulastir(r, 0.48), acik: acik(r, 0.62), golgeRenk,
    p(d, aci = 0) {
      let s = `<path d="${d}" fill="${r}"/>`;
      if (ic) { acilar.add(aci); s += `<path d="${d}" fill="url(#${id}d${aci})"/>`; }
      return s + `<path d="${d}" fill="url(#${id}g)"/>`;
    },
    d: (d, dolgu, op = 1) => `<path d="${d}" fill="${dolgu}"${op < 1 ? ` fill-opacity="${op}"` : ''}/>`,
    yuvarlak(x, y, w, h, yy) {
      const o = `x="${x}" y="${y}" width="${w}" height="${h}" rx="${yy}"`;
      if (ic) acilar.add(0);
      return `<rect ${o} fill="${r}"/>` + (ic ? `<rect ${o} fill="url(#${id}d0)"/>` : '') + `<rect ${o} fill="url(#${id}s)"/>`;
    },
    kat: (d, kalin = 2.2) => `<path d="${d}" fill="none" stroke="${golgeRenk}" stroke-opacity=".24" stroke-width="${kalin}" stroke-linecap="round"/>`,
    dikis: (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.5" stroke-dasharray="4 3" stroke-linecap="round"/>`,
  };
  const govde = TURLER[tur](k);
  const a = ASKI[tur];
  const desenler = [...acilar].map((aci) => `<pattern id="${id}d${aci}" width="${ic[0]}" height="${ic[1]}" patternUnits="userSpaceOnUse" patternTransform="rotate(${aci})">${ic[2]}</pattern>`).join('');
  return `<svg viewBox="0 ${asili ? a.y - IP_PAYI : 0} 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>` +
    `<linearGradient id="${id}g"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${golgeRenk}" stop-opacity=".22"/></linearGradient>` +
    `<linearGradient id="${id}s" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${golgeRenk}" stop-opacity=".36"/></linearGradient>` +
    desenler + `</defs>${govde}${asili ? a.x.map((x) => mandal(x, a.y)).join('') : ''}</svg>`;
}

/** Ürünün görseli: fotoğraf varsa fotoğraf, yoksa çizim. asili: ipe mandallanmış hâli. */
export function urunGorseli(u, { asili = false } = {}) {
  const kap = document.createElement('div');
  if (!u.gorsel) {
    kap.className = 'cizim';
    kap.innerHTML = cizimSvg(u.cizim, u.renk, u.desen, { asili });
    return kap;
  }
  const img = document.createElement('img');
  Object.assign(img, { src: u.gorsel, alt: '', loading: 'lazy', decoding: 'async' });
  kap.className = 'foto' + (asili ? ' asili-foto' : '');
  kap.append(img);
  if (asili) kap.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 200 200" aria-hidden="true">${mandal(62, IP_PAYI)}${mandal(138, IP_PAYI)}</svg>`);
  return kap;
}
