// Kunci zoom, seleksi teks, dan copy (kecuali di kolom input)
(() => {
  const inField = (e) => e.target.closest?.("input, textarea");
  const stop = (e) => e.preventDefault();
  const opt = { passive: false };

  // iOS Safari mengabaikan user-scalable=no → blok gesture pinch
  ["gesturestart", "gesturechange", "gestureend"].forEach((t) => document.addEventListener(t, stop, opt));
  document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, opt);

  // zoom desktop: ctrl+scroll, ctrl +/-/0
  window.addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, opt);
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0"].includes(e.key)) e.preventDefault();
  });

  // seleksi / copy / menu tahan-lama / drag gambar
  document.addEventListener("selectstart", (e) => { if (!inField(e)) e.preventDefault(); });
  document.addEventListener("contextmenu", (e) => { if (!inField(e)) e.preventDefault(); });
  document.addEventListener("dragstart", stop);
  ["copy", "cut"].forEach((t) => document.addEventListener(t, (e) => { if (!inField(e)) e.preventDefault(); }));
})();
