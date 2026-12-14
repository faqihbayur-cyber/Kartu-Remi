// Meja poker online — hanya menampilkan data server; aturan diperiksa di Cloud Functions.
import { auth, db, functions } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

import { ritual } from "./ritual.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const card = (id) => ({ r: id.slice(0, -1), s: id.slice(-1) });

const CODE = (new URLSearchParams(location.search).get("room") || "").trim().toUpperCase();
if (CODE.length !== 5) location.replace("lobby.html");

let uid = null, room = null, hand = null, busy = false, leaving = false, dealt = 0;
const picked = new Set();
let rit = null; // ritual yang kalah: { session, stop, timer, done }

function toast(msg, isErr) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast" + (isErr ? " err" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

onAuthStateChanged(auth, (user) => {
  if (!user) return location.replace("login.html");
  uid = user.uid;
  const fail = (e) => { console.error("[online]", e.code, e); toast("Gagal memuat data: " + e.code, true); };

  onSnapshot(doc(db, "rooms", CODE), (snap) => {
    if (leaving) return;
    room = snap.data();
    if (!room || !room.playerUids.includes(uid)) return location.replace("lobby.html");
    if (!room.state) return location.replace("room.html?room=" + CODE);
    render();
  }, fail);

  onSnapshot(doc(db, "rooms", CODE, "hands", uid), (snap) => {
    hand = snap.data() || null;
    render();
  }, fail);
});

const person = (u) => room.players.find((p) => p.uid === u) || { name: "Keluar", avatar: "✖" };
const nameOf = (u) => (u === uid ? "Kamu" : person(u).name);
const cardHtml = (id, i, sel) => {
  const c = card(id), red = c.s === "♥" || c.s === "♦";
  return `<div class="pc ${red ? "red" : ""} ${sel ? "sel" : ""}" data-id="${id}" style="--i:${i}"><b>${c.r}<i>${c.s}&#xFE0E;</i></b><span>${c.s}&#xFE0E;</span></div>`;
};

// rapatkan kartu supaya muat selebar layar
function fit(el, n, w, max) {
  const step = n > 1 ? Math.min(max, (el.clientWidth - 24 - w) / (n - 1)) : w;
  el.style.setProperty("--ov", step - w + "px");
}

// ada pemain yang keluar di tengah sesi
const broken = (s) => s.seats.length !== room.players.length || s.seats.some((u) => !room.playerUids.includes(u));

function render() {
  const s = room?.state;
  if (!s) return;
  const ready = hand && hand.session === s.session;
  const cards = ready ? hand.cards : [];
  [...picked].forEach((c) => cards.includes(c) || picked.delete(c));

  const over = s.phase === "ended", lost = broken(s), mine = !over && !lost && s.turn === uid;
  $("sub").textContent = `ROOM ${CODE} · SESI ${s.session}`;

  // kursi lawan, urut searah giliran mulai dari kita
  const at = Math.max(0, s.seats.indexOf(uid));
  const others = s.seats.slice(at + 1).concat(s.seats.slice(0, at));
  const pos = others.length === 1 ? ["top"] : others.length === 2 ? ["right", "left"] : ["right", "top", "left"];
  const note = (u) => (s.done.includes(u) ? "JUARA " + (s.done.indexOf(u) + 1) : s.passed.includes(u) ? "LEWAT" : "");
  $("seats").innerHTML = others.map((u, i) => `
    <div data-uid="${u}" class="seat ${pos[i]}-pos ${s.turn === u ? "turn" : ""}">
      <div class="av">${esc(person(u).avatar || "♠")}</div>
      <div class="nm">${esc(person(u).name)}</div>
      <div class="cnt">${s.counts[u]}</div>
      <div class="note">${note(u)}</div>
    </div>`).join("");

  $("center").innerHTML = s.table.map((c, i) => cardHtml(c, i)).join("");
  fit($("center"), s.table.length, 52, 34);

  const h = $("hand");
  h.classList.toggle("deal", ready && dealt !== s.session);
  h.innerHTML = cards.map((c, i) => cardHtml(c, i, picked.has(c))).join("");
  fit(h, cards.length, 62, 40);
  if (ready) dealt = s.session;

  const a = s.lastAction;
  $("meNote").textContent = over ? "" : note(uid);
  let status;
  if (lost) status = "Ada pemain keluar · host bagi ulang";
  else if (over) status = "Selesai · " + s.done.map((u, i) => `${i + 1}. ${nameOf(u)}`).join("  ");
  else if (mine) status = s.last ? "Giliranmu · lawan atau lewat" : "Giliranmu · buang bebas";
  else status = `Giliran ${nameOf(s.turn)}` + (a.type === "pass" ? ` · ${nameOf(a.uid)} lewat` : a.type === "deal" && a.cards.length === 0 && s.table.length ? " · angka 3 dikumpulkan" : "");
  $("status").textContent = status;

  const loser = over && !lost ? s.done[s.done.length - 1] : null;
  syncRitual(s, loser === uid && ready, cards);
  const busyDeal = loser === uid && !rit?.done; // ritual belum selesai
  $("center").classList.toggle("gone", !!rit?.stop);
  h.classList.toggle("gone", !!rit?.stop);
  if (loser && loser !== uid) $("status").textContent = `${nameOf(loser)} kalah · dia mengumpulkan, mengocok, dan membagi`;
  if (rit?.stop) $("status").textContent = rit.text;

  const again = over || lost;
  const canDeal = lost ? room.hostUid === uid : room.hostUid === uid || s.done[s.done.length - 1] === uid;
  $("btnPass").classList.toggle("gone", again);
  $("btnPass").disabled = busy || !mine || !s.last;
  const label = !canDeal ? "Menunggu dibagi..." : busyDeal ? "Kocok & bagi kartu" : loser && loser !== uid ? "Bagi Langsung" : "Bagi Lagi";
  $("btnPlay").textContent = again ? label : "Buang";
  $("btnPlay").disabled = busy || (again ? !canDeal || busyDeal : !mine);
}

// mulai / hentikan ritual mengikuti keadaan server
function syncRitual(s, mineToDeal, cards) {
  if (rit && (!mineToDeal || rit.session !== s.session)) {
    clearTimeout(rit.timer);
    rit.stop?.();
    rit = null;
  }
  if (!mineToDeal || rit) return;
  const me = (rit = { session: s.session, stop: null, done: false, text: "" });
  // jeda sebentar supaya hasil akhir sempat terlihat
  me.timer = setTimeout(() => {
    const stage = document.querySelector(".stage"), base = stage.getBoundingClientRect();
    const seats = [...stage.querySelectorAll(".seat")].map((el) => {
      const r = el.getBoundingClientRect();
      return { uid: el.dataset.uid, x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
    });
    me.stop = ritual({
      stage, seats, me: uid,
      known: [...(room.state.discard || []), ...cards],
      per: Math.floor(52 / s.seats.length),
      setStatus: (t) => ($("status").textContent = me.text = t),
      onDone: () => { me.done = true; act("startGame", { roomId: CODE }); },
    });
    render();
  }, 2000);
}

async function act(name, data) {
  if (busy) return false;
  busy = true;
  render();
  try {
    await httpsCallable(functions, name)(data);
    return true;
  } catch (e) {
    console.error("[" + name + "]", e.code, e.message, e);
    toast(e.message || "Terjadi kesalahan.", true);
    return false;
  } finally {
    busy = false;
    render();
  }
}

$("hand").onclick = (e) => {
  const el = e.target.closest(".pc");
  if (!el) return;
  const id = el.dataset.id;
  picked.has(id) ? picked.delete(id) : picked.add(id);
  el.classList.toggle("sel", picked.has(id));
};

$("btnPlay").onclick = async () => {
  const s = room?.state;
  if (!s) return;
  if (s.phase === "ended" || broken(s)) {
    const loser = s.done[s.done.length - 1];
    if (!broken(s) && loser !== uid && !confirm(`Bagikan tanpa menunggu ${nameOf(loser)}?`)) return;
    return act("startGame", { roomId: CODE });
  }
  if (!picked.size) return toast("Pilih kartu dulu");
  const combo = TL.parse([...picked].map(card));
  if (!combo) return toast("Kombinasi tidak valid", true);
  if (!TL.beats(combo, s.last)) return toast("Tidak bisa melawan kartu di meja", true);
  if (await act("playCards", { roomId: CODE, cards: [...picked] })) picked.clear();
};

$("btnPass").onclick = () => act("passTurn", { roomId: CODE });
$("btnLobby").onclick = () => (location.href = "lobby.html");
$("btnLeave").onclick = async () => {
  if (!confirm("Keluar dari room? Sesi ini harus dibagi ulang.")) return;
  leaving = true;
  if (await act("leaveRoom", {})) location.replace("lobby.html");
  else leaving = false;
};

window.addEventListener("resize", render);
