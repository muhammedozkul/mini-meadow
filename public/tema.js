// Sayfa çizilmeden önce çalışır (module değil), böylece koyu temada beyaz parlama olmaz.
// Seçim yoksa bilgisayarın teması izlenir; düğmeye basılınca seçim bu tarayıcıda saklanır.
(() => {
  const ANAHTAR = 'minimeadow-tema';
  const sistem = matchMedia('(prefers-color-scheme: dark)');
  const secim = () => { try { return localStorage.getItem(ANAHTAR); } catch { return null; } };
  const uygula = () => { document.documentElement.dataset.tema = secim() || (sistem.matches ? 'koyu' : 'acik'); };
  uygula();
  sistem.addEventListener('change', uygula);
  addEventListener('storage', uygula);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-tema-dugme]')) return;
    try { localStorage.setItem(ANAHTAR, document.documentElement.dataset.tema === 'koyu' ? 'acik' : 'koyu'); } catch { /* gizli pencere */ }
    uygula();
  });
})();
