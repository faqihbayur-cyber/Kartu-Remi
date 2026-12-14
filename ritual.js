// Ritual yang kalah: kumpulkan kartu → kocok 10x → seret ke pemain.
// Hanya tampilan; urutan kartu asli tetap ditentukan server saat startGame.
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const TAPS = 10;

export function ritual({ stage, seats, me, known, per, setStatus, onDone }) {
  const layer = document.createElement("div");
  layer.className = "ritual";
  stage.appendChild(layer);
  const box = stage.getBoundingClientRect();
  const make = (cls, x, y, html = "") => {
    const el = document.createElement("div");
    el.className = cls;
    el.innerHTML = html;
    move(el, x, y);
    layer.appendChild(el);
    return el;
  };
  function move(el, x, y) {
    el.style.setProperty("--x", x + "px");
    el.style.setProperty("--y", y + "px");
  }
  const face = (id) => {
    const r = id.slice(0, -1), s = id.slice(-1);
    return `<b>${r}<i>${s}&#xFE0E;</i></b><span>${s}&#xFE0E;</span>`;
  };

  const deckX = box.width / 2, deckY = box.height * 0.64;
  let stageName = "gather", left = 52, taps = 0, total = 0, ghost = null;

  // 1) kartu berserakan; yang sudah terlihat terbuka, sisanya tertutup
  SUITS.flatMap((s) => RANKS.map((r) => r + s)).forEach((id) => {
    const open = known.includes(id), red = id.endsWith("♥") || id.endsWith("♦");
    const el = make(
      `pc loose ${open ? (red ? "red" : "") : "back"}`,
      box.width * (0.14 + Math.random() * 0.72),
      box.height * (0.22 + Math.random() * 0.58),
      open ? face(id) : ""
    );
    el.style.setProperty("--r", Math.random() * 360 - 180 + "deg");
  });
  setStatus(`Tap kartu · sisa ${left}`);

  const deck = make("pc back deck gone", deckX, deckY, "<em></em>");
  const count = (n) => (deck.querySelector("em").textContent = n);

  // zona pemain untuk membagi
  const zones = [...seats.map((z) => ({ ...z, y: z.y + 62 })), { uid: me, x: box.width / 2, y: box.height * 0.9 }].map((z) => ({ ...z, n: 0 }));

  function gather(el) {
    el.classList.remove("loose", "red");
    el.classList.add("back");
    el.innerHTML = "";
    el.style.setProperty("--r", "0deg");
    move(el, deckX, deckY);
    navigator.vibrate?.(8);
    deck.classList.remove("gone");
    count(52 - --left);
    setStatus(left ? `Tap kartu · sisa ${left}` : "Kocok kartu · tap tumpukan");
    setTimeout(() => el.remove(), 260);
    if (!left) stageName = "shuffle";
  }

  // 2) kocok
  function shuffle() {
    taps++;
    navigator.vibrate?.(8);
    deck.animate([{ translate: "0 0" }, { translate: `${taps % 2 ? 24 : -24}px -8px` }, { translate: "0 0" }], { duration: 220 });
    setStatus(`Kocok kartu · ${taps}/${TAPS}`);
    if (taps < TAPS) return;
    stageName = "deal";
    zones.forEach((z) => (z.el = make("zone", z.x, z.y, `0/${per}`)));
    setStatus(`Seret kartu ke pemain · 0/${per * zones.length}`);
  }

  // 3) bagi: seret dari tumpukan
  const local = (e) => {
    const r = layer.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const target = (x, y) => zones.find((z) => z.n < per && Math.hypot(x - z.x, y - z.y) < 70);

  function drop(e) {
    if (!ghost) return;
    const [x, y] = local(e), z = e.type === "pointerup" && target(x, y);
    const el = ghost;
    ghost = null;
    zones.forEach((q) => q.el.classList.remove("hot"));
    if (!z) return el.remove();
    move(el, z.x, z.y);
    el.classList.remove("drag");
    setTimeout(() => el.remove(), 260);
    z.n++;
    z.el.textContent = `${z.n}/${per}`;
    total++;
    navigator.vibrate?.(10);
    count(52 - total);
    setStatus(`Seret kartu ke pemain · ${total}/${per * zones.length}`);
    if (total === per * zones.length) {
      stageName = "done";
      setStatus("Membagikan...");
      setTimeout(onDone, 300);
    }
  }

  layer.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const el = e.target.closest(".pc");
    if (!el) return;
    if (stageName === "gather" && el.classList.contains("loose")) return gather(el);
    if (el !== deck) return;
    if (stageName === "shuffle") return shuffle();
    if (stageName === "deal" && !ghost) {
      layer.setPointerCapture(e.pointerId);
      ghost = make("pc back drag", ...local(e));
    }
  });
  layer.addEventListener("pointermove", (e) => {
    if (!ghost) return;
    const [x, y] = local(e), z = target(x, y);
    move(ghost, x, y);
    zones.forEach((q) => q.el.classList.toggle("hot", q === z));
  });
  layer.addEventListener("pointerup", drop);
  layer.addEventListener("pointercancel", drop);

  return () => layer.remove();
}
