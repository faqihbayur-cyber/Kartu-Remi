// Aturan Poker (Tiến Lên) — logika murni + bot
(() => {
  const HIGH = "3 4 5 6 7 8 9 10 J Q K A 2".split(" "); // urutan kekuatan (2 terbesar)
  const LOW = "2 3 4 5 6 7 8 9 10 J Q K A".split(" ");  // urutan serian (2 terendah)
  const rv = (c) => HIGH.indexOf(c.r), sv = (c) => LOW.indexOf(c.r);

  function parse(cs) {
    const n = cs.length;
    if (!n) return null;
    if (cs.every((c) => c.r === cs[0].r)) {
      if (n === 4) return { t: "boom", n, v: rv(cs[0]) };
      return n <= 3 ? { t: "set", n, v: rv(cs[0]) } : null;
    }
    if (n === 8) { // dua boom (pembunuh pair 2)
      const g = {}; cs.forEach((c) => (g[c.r] = (g[c.r] || 0) + 1));
      const ks = Object.keys(g);
      if (ks.length === 2 && ks.every((k) => g[k] === 4)) return { t: "dboom", n, v: Math.max(...ks.map((k) => HIGH.indexOf(k))) };
    }
    if (n >= 3 && cs.every((c) => c.s === cs[0].s)) {
      const v = cs.map(sv).sort((a, b) => a - b);
      if (v.every((x, i) => i === 0 || x === v[i - 1] + 1)) return { t: "seq", n, v: v[n - 1] };
    }
    return null;
  }

  function beats(a, l) {
    if (!l) return true;
    if (l.t === "set" && l.v === 12) {            // melawan 2
      if (l.n === 1) return a.t === "boom" || a.t === "dboom";
      if (l.n === 2) return a.t === "dboom";
      return false;                               // triple 2: belum ada pembunuh (MVP)
    }
    if (a.t !== l.t) return false;
    if (a.t === "seq") return a.v > l.v || (a.v === l.v && a.n > l.n); // kartu tertinggi menentukan, seri → lebih panjang
    if (a.t === "set") return a.n === l.n && a.v > l.v;
    return a.v > l.v;
  }

  function cands(h) {
    const out = [], g = {};
    h.forEach((c) => (g[c.r] = g[c.r] || []).push(c));
    Object.values(g).forEach((a) => { for (let n = 1; n <= a.length; n++) out.push(a.slice(0, n)); });
    ["♠", "♥", "♦", "♣"].forEach((s) => {
      const m = new Map();
      h.filter((c) => c.s === s).forEach((c) => m.set(sv(c), c));
      const ks = [...m.keys()].sort((x, y) => x - y);
      for (let i = 0; i < ks.length; i++)
        for (let j = i + 2; j < ks.length && ks[j] - ks[i] === j - i; j++) out.push(ks.slice(i, j + 1).map((k) => m.get(k)));
    });
    return out;
  }

  function bot(h, last, first) {
    let list = cands(h).map((c) => ({ c, p: parse(c) })).filter((x) => x.p && beats(x.p, last));
    if (first) list = list.filter((x) => x.c.some((c) => c.r === "3" && c.s === "♦"));
    if (!list.length) return null;
    const key = (x) => x.p.v + (x.p.t === "boom" ? 20 : x.p.t === "dboom" ? 40 : 0);
    list.sort((a, b) => key(a) - key(b) || b.p.n - a.p.n);
    const best = list[0];
    const strong = best.p.t === "boom" || best.p.t === "dboom" || best.c.some((c) => c.r === "2");
    if (last && strong && h.length > 4 && Math.random() < 0.6) return null; // simpan kartu kuat
    return best.c;
  }

  window.TL = { parse, beats, bot, rv, sv };
})();
