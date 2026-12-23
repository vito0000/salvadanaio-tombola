// Gioca serate intere su tre tavoli insieme (10, 15 e 50 persone) e rifà ogni conto da zero,
// senza usare il codice del sito. Avvia da sola il server locale: basta "npm test".
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const PORT = 8799, BASE = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "dev", "--port", PORT, "--persist-to", mkdtempSync(join(tmpdir(), "tombola-"))], { stdio: "ignore", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
process.on("exit", () => srv.kill());
for (let i = 0; ; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} if (i > 60) throw new Error("Il server non parte"); await new Promise((r) => setTimeout(r, 500)); }

let seed = 7, checks = 0;
const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
const ok = (a, m) => { checks++; assert.ok(a, m); };
const eq = (a, b, m) => { checks++; assert.deepEqual(a, b, m); };
const post = async (path, body) => { const r = await fetch(BASE + path, { method: "POST", body: JSON.stringify(body ?? {}) }); return { status: r.status, ...(await r.json()) }; };
const KEYS = ["ambo", "terno", "quaterna", "cinquina", "tombola"];

function settled(moves, nets, where) {
  const left = { ...nets };
  for (const m of moves) {
    ok(m.amount > 0 && nets[m.from] < 0 && nets[m.to] > 0, `${where}: paga solo chi ha perso, riceve solo chi ha vinto`);
    left[m.from] += m.amount; left[m.to] -= m.amount;
  }
  ok(Object.values(left).every((v) => v === 0), `${where}: dopo i pagamenti sono tutti pari`);
  ok(moves.length < Object.keys(nets).length, `${where}: pochi passaggi`);
}

async function evening(N, games) {
  const { code } = await post("/api/nuovo"), api = (action, token, b) => post(`/api/${code}`, { action, token, ...b });
  const P = [];
  for (let i = 0; i < N; i++) {
    const budget = 500 + rnd(20) * 100, r = await api("join", null, { name: `Giocatore ${i}`, phone: `333${1000000 + i}`, budget });
    ok(r.ok, r.error); P.push({ token: r.token, id: r.state.me, budget, net: 0 });
  }
  if (N === 50) ok(/pieno/.test((await api("join", null, { name: "Il 51", phone: "3339999999", budget: 500 })).error), "la persona numero 51 resta fuori");
  let host = P[0];
  ok((await api("host", P[1].token, { id: host.id })).ok);
  for (let n = 0; n < games; n++) {
    const price = [10, 15, 25, 50, 100][rnd(5)], a = rnd(20), b = rnd(20), c = rnd(20), d = rnd(20), pct = [a, b, c, d, 100 - a - b - c - d];
    ok((await api("newGame", host.token, { price, prizes: Object.fromEntries(KEYS.map((k, i) => [k, pct[i]])) })).ok);
    ok(!(await api("start", P.find((p) => p !== host).token)).ok, "solo il gestore fa partire");
    const cards = new Map();
    // tutti insieme, comprese richieste sbagliate che non devono toccare quelle giuste
    await Promise.all(P.map(async (p, i) => {
      if (i > 1 && rnd(8) === 0) return;
      if (p.budget + p.net < price) { ok((await api("topup", p.token, { amount: 1000 })).ok); p.budget += 1000; }
      const k = Math.min(1 + rnd(6), Math.floor((p.budget + p.net) / price));
      cards.set(p, k);
      const [bad, good] = await Promise.all([api("cards", p.token, { n: 0.5 }), api("cards", p.token, { n: k })]);
      ok(!bad.ok && good.ok, good.error);
    }));
    const pot = [...cards.values()].reduce((x, y) => x + y, 0) * price, won = new Map();
    let s = (await api("start", host.token)).state, g = s.games.at(-1);
    eq(g.pot, pot, "montepremi");
    const prize = KEYS.map((k, i) => Math.floor((pot * pct[i]) / 100)); prize[4] += pot - prize.reduce((x, y) => x + y, 0);
    for (const [i, k] of KEYS.entries()) {
      if (!pct[i]) continue;
      const pool = [...cards.keys()], w = [...new Set(Array.from({ length: 1 + rnd(3) }, () => pool[rnd(pool.length)]))];
      ok((await api("award", host.token, { game: g.id, prize: k, winners: w.map((p) => p.id) })).ok);
      ok(!(await api("award", host.token, { game: g.id, prize: k, winners: [w[0].id] })).ok, "un premio si dà una volta sola");
      w.forEach((p, j) => won.set(p, (won.get(p) || 0) + Math.floor(prize[i] / w.length) + (j < prize[i] % w.length ? 1 : 0)));
    }
    const one = {}, all = {};
    for (const p of P) { const x = (won.get(p) || 0) - (cards.get(p) || 0) * price; p.net += x; one[p.id] = x; all[p.id] = p.net; }
    eq(Object.values(one).reduce((x, y) => x + y, 0), 0, "la partita è a somma zero");
    s = (await api("state", P[rnd(N)].token)).state;
    for (const p of P) eq(s.players.find((x) => x.id === p.id).balance, p.budget + p.net, "saldo");
    settled(s.games.at(-1).settle.moves, one, "partita"); settled(s.settle.moves, all, "serata");
    const next = P[rnd(N)];
    ok((await api("host", host.token, { id: next.id })).ok, "a fine partita il tabellone può cambiare, o restare"); host = next;
  }
  const seen = (await api("state", P.find((p) => p !== host).token)).state;
  ok(!/"phone":"|"token"/.test(JSON.stringify(seen)), "i numeri li vede solo il gestore");
  console.log(`Tavolo ${code}: ${N} persone, ${games} partite, conti giusti`);
  return { code, P };
}

try {
  const [x, y] = await Promise.all([evening(10, 4), evening(15, 4), evening(50, 4)]);
  ok(x.code !== y.code);
  eq((await post(`/api/${y.code}`, { action: "state", token: x.P[0].token })).state.me, null, "l'accesso di un tavolo non vale in un altro");
  eq((await post("/api/ZZZZZZ", { action: "state" })).status, 404, "un codice inventato non apre niente");
  eq((await fetch(`${BASE}/api/${x.code}`, { method: "POST", headers: { origin: "https://altrosito.example" }, body: "{}" })).status, 403);
  eq((await fetch(`${BASE}/api/${x.code}`, { method: "POST", body: "ciao" })).status, 400);
  console.log(`Tutto a posto: ${checks} controlli.`);
  process.exit(0);
} catch (e) { console.error(e); process.exit(1); }
