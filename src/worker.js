import { DurableObject } from "cloudflare:workers";

// Tutti gli importi sono in centesimi interi: niente virgole, niente arrotondamenti nascosti.
const PRIZES = ["ambo", "terno", "quaterna", "cinquina", "tombola", "tombolino"];
const MAX = 100000; // 1000 euro
const MAX_PLAYERS = 50;
const MAX_GAMES = 200;
const KEEP_DAYS = 30; // un tavolo fermo da tanto viene cancellato, numeri di telefono compresi
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // senza I, L, O, 0 e 1, che si confondono
// Il tavolo unico della prima versione, quando i codici non esistevano ancora.
const FIRST = "TAVOLO";

const newCode = () => {
  let c = "";
  while (c.length < 6) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n < 248) c += ALPHABET[n % 31];
  }
  return c;
};
const tableOf = (env, code) => env.TAVOLO.get(env.TAVOLO.idFromName(code === FIRST ? "tavolo" : code));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== url.host) return new Response("Origine non valida", { status: 403 });
    const ip = req.headers.get("cf-connecting-ip") || "locale";
    const slow = () => Response.json({ ok: false, error: "Troppe richieste: aspetta un minuto e riprova." }, { status: 429 });

    if (url.pathname === "/api/nuovo") {
      if (req.method !== "POST") return new Response(null, { status: 405 });
      if (!(await env.LIMITE_TAVOLI.limit({ key: ip })).success) return slow();
      for (let i = 0; i < 5; i++) {
        const code = newCode();
        if (await tableOf(env, code).create()) return Response.json({ ok: true, code });
      }
      return Response.json({ ok: false, error: "Non riesco a creare il tavolo, riprova." }, { status: 500 });
    }
    const m = url.pathname.match(/^\/(api|ws)\/([A-Z0-9]{6})$/);
    if (!m) return new Response("Pagina non trovata", { status: 404 });
    if (!(await env.LIMITE_AZIONI.limit({ key: ip })).success) return slow();
    return tableOf(env, m[2]).fetch(req);
  },
};

class Err extends Error {}
const no = (m) => { throw new Err(m); };
const rnd = () => crypto.randomUUID().replaceAll("-", "");
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const fresh = () => ({ players: [], games: [], host: null, next: 1 });

function cleanName(v) {
  const n = String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
  return n || no("Scrivi il nome.");
}
function cleanPhone(v) {
  let p = String(v ?? "").replace(/[^\d+]/g, "");
  if (p.startsWith("00")) p = "+" + p.slice(2);
  if (!p.startsWith("+")) p = "+39" + p;
  if (!/^\+\d{8,15}$/.test(p) || (p.startsWith("+39") && !/^\+393\d{8,9}$/.test(p))) no("Controlla il numero di cellulare.");
  return p;
}

const pot = (g) => Object.values(g.entries).reduce((a, n) => a + n, 0) * g.price;
// Quote arrotondate per difetto; i centesimi che avanzano vanno alla tombola (o all'ultimo premio).
function amounts(g) {
  const tot = pot(g), out = {};
  let left = tot;
  for (const p of g.prizes) { out[p.key] = Math.floor((tot * p.pct) / 100); left -= out[p.key]; }
  const last = g.prizes.find((p) => p.key === "tombola") || g.prizes.at(-1);
  out[last.key] += left;
  return out;
}
const isDone = (g) => g.phase === "play" && g.prizes.every((p) => g.awards[p.key]);

function totals(s, onlyDone) {
  const t = Object.fromEntries(s.players.map((p) => [p.id, { spent: 0, won: 0 }]));
  for (const g of s.games) {
    if (onlyDone && !isDone(g)) continue;
    for (const [id, n] of Object.entries(g.entries)) t[id].spent += n * g.price;
    for (const a of Object.values(g.awards)) for (const w of a.winners) t[w.id].won += w.amount;
  }
  return t;
}
function settle(s) {
  const t = totals(s, true);
  const nets = s.players.map((p) => ({ id: p.id, net: t[p.id].won - t[p.id].spent }));
  const plus = nets.filter((n) => n.net > 0).map((n) => ({ ...n })).sort((a, b) => b.net - a.net);
  const minus = nets.filter((n) => n.net < 0).map((n) => ({ id: n.id, net: -n.net })).sort((a, b) => b.net - a.net);
  const moves = [];
  while (plus.length && minus.length) {
    const m = Math.min(plus[0].net, minus[0].net);
    moves.push({ from: minus[0].id, to: plus[0].id, amount: m });
    plus[0].net -= m; minus[0].net -= m;
    if (!plus[0].net) plus.shift();
    if (!minus[0].net) minus.shift();
  }
  return { nets, moves };
}

export class Tavolo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => { 
      this.s = (await ctx.storage.get("s")) || null;
      if (this.s && !(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + KEEP_DAYS * 86400000);
    });
  }

  // I tavoli esistono solo se creati: un codice a caso non occupa spazio.
  async create() {
    if (this.s) return false;
    this.s = fresh();
    await this.save();
    return true;
  }
  async save() {
    await this.ctx.storage.put("s", this.s);
    await this.ctx.storage.setAlarm(Date.now() + KEEP_DAYS * 86400000);
  }
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) try { ws.close(1000, "tavolo scaduto"); } catch {}
    await this.ctx.storage.deleteAll();
    this.s = null;
  }

  who(b) {
    const s = this.s;
    const me = (b.token && s.players.find((p) => p.token === b.token)) || null;
    return { me, admin: !!me && me.id === s.host, gone: b.token && !me ? b.token : undefined }; // gestisce solo chi tiene il tabellone
  }
  // La parte uguale per tutti si calcola una volta sola, poi si aggiunge chi guarda.
  shared() {
    const s = this.s, t = totals(s);
    return {
      max: MAX_PLAYERS,
      host: s.players.some((p) => p.id === s.host) ? s.host : null,
      players: s.players.map((p) => ({
        id: p.id, name: p.name, deposited: p.deposited, balance: p.deposited - t[p.id].spent + t[p.id].won,
        ...(p.phone ? {} : { phone: null }),
      })),
      games: s.games.map((g) => ({ ...g, pot: pot(g), amounts: amounts(g), done: isDone(g), settle: isDone(g) ? settle({ players: s.players, games: [g] }) : null })),
      settle: settle(s),
    };
  }
  view({ me, admin, gone }, shared) {
    const base = { admin, me: me?.id || null, gone };
    if (!me) return base; // chi non è entrato non vede nulla
    shared ??= this.shared();
    if (!admin) return { ...base, ...shared };
    const played = new Set(this.s.games.flatMap((g) => Object.keys(g.entries)));
    const phone = Object.fromEntries(this.s.players.map((p) => [p.id, p.phone]));
    return { ...base, ...shared, players: shared.players.map((p) => ({ ...p, phone: phone[p.id], played: played.has(p.id) })) };
  }

  async fetch(req) {
    if (!this.s) return Response.json({ ok: false, missing: true, error: "Questo tavolo non esiste." }, { status: 404 });
    if (new URL(req.url).pathname.startsWith("/ws/")) {
      if (req.headers.get("upgrade") !== "websocket") return new Response("ws", { status: 426 });
      const { 0: client, 1: server } = new WebSocketPair();
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (req.method !== "POST") return new Response("no", { status: 405 });
    if (Number(req.headers.get("content-length") || 0) > 4096) return new Response("Richiesta troppo grande", { status: 413 });
    let b;
    try { b = await req.json(); } catch { return new Response("Richiesta non valida", { status: 400 }); }
    if (!b || typeof b !== "object") return new Response("Richiesta non valida", { status: 400 });
    if (!this.s) return Response.json({ ok: false, missing: true, error: "Questo tavolo non esiste." }, { status: 404 });
    if (b.action === "state") return Response.json({ ok: true, state: this.view(this.who(b)) });

    // Da qui alla fine di act() non ci sono attese: due richieste insieme non possono mescolarsi.
    const before = structuredClone(this.s);
    let extra;
    try { extra = this.act(b, this.who(b)) || {}; } catch (e) {
      this.s = before;
      if (e instanceof Err) return Response.json({ ok: false, error: e.message });
      console.error(e);
      return Response.json({ ok: false, error: "Qualcosa è andato storto, riprova." }, { status: 500 });
    }
    const state = this.view(this.who({ token: extra.token || b.token }));
    await this.save();
    this.broadcast();
    return Response.json({ ok: true, ...extra, state });
  }
  webSocketMessage(ws, msg) {
    if (!this.s) return;
    try {
      const { token } = JSON.parse(msg);
      ws.serializeAttachment({ token: token || null });
      ws.send(JSON.stringify(this.view(this.who({ token }))));
    } catch {}
  }
  webSocketClose(ws) { try { ws.close(); } catch {} }
  broadcast() {
    if (!this.s) return;
    const shared = this.shared();
    for (const ws of this.ctx.getWebSockets()) {
      // Chi si sta ancora collegando non ha detto chi è: riceverà lo stato appena si presenta.
      const a = ws.deserializeAttachment();
      if (a) try { ws.send(JSON.stringify(this.view(this.who(a), shared))); } catch {}
    }
  }

  // Ogni azione controlla tutto PRIMA di modificare lo stato.
  act(b, { me, admin }) {
    const s = this.s, g = s.games.at(-1);
    const needAdmin = () => admin || (!me && no("Ricarica la pagina e rientra con lo stesso nome e numero.")) || no("Lo può fare solo chi tiene il tabellone.");
    const player = (id) => s.players.find((p) => p.id === id) || no("Giocatore non trovato.");
    const balance = (p) => { const t = totals(s)[p.id]; return p.deposited - t.spent + t.won; };
    const add = (name, phone, deposited) => {
      if (s.players.length >= MAX_PLAYERS) no(`Il tavolo è pieno: massimo ${MAX_PLAYERS} persone.`);
      if (s.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) no("C'è già qualcuno con questo nome: aggiungi l'iniziale del cognome.");
      const p = { id: "p" + s.next++, name, phone, deposited, token: rnd() };
      s.players.push(p);
      return p;
    };

    switch (b.action) {
      case "join": {
        const name = cleanName(b.name), phone = cleanPhone(b.phone);
        const old = s.players.find((p) => p.phone === phone);
        if (old) {
          if (old.name.toLowerCase() !== name.toLowerCase()) no("Questo numero è già dentro con un altro nome. Usa lo stesso nome di prima.");
          return { token: old.token, back: true };
        }
        if (this.ctx.id.equals(this.env.TAVOLO.idFromName("tavolo"))) no("Questo tavolo è della prima versione: può rientrare solo chi c'era già.");
        if (!isInt(b.budget, 1, MAX)) no("Scrivi quanto vuoi mettere nel budget.");
        return { token: add(name, phone, b.budget).token };
      }
      case "topup":
        if (!me) no("Rientra con nome e numero.");
        if (!isInt(b.amount, 1, MAX) || me.deposited + b.amount > MAX) no("Importo non valido.");
        me.deposited += b.amount;
        return;
      case "cards": {
        const p = b.id && b.id !== me?.id ? (needAdmin(), player(b.id)) : me || no("Rientra con nome e numero.");
        if (!g || g.phase !== "sale") no("Le cartelle non sono in vendita adesso.");
        if (!isInt(b.n, 0, 200)) no("Numero di cartelle non valido.");
        const free = balance(p) + (g.entries[p.id] || 0) * g.price;
        if (b.n * g.price > free) no("Il budget non basta per queste cartelle.");
        if (b.n) g.entries[p.id] = b.n; else delete g.entries[p.id];
        return;
      }
      case "host": {
        if (!me) no("Rientra con nome e numero.");
        const p = player(b.id);
        // La prima scelta la fa chiunque al tavolo; poi solo chi gestisce può passare il ruolo.
        if (s.players.some((x) => x.id === s.host) && !admin) no("Il tabellone ce l'ha già " + s.players.find((x) => x.id === s.host).name + ".");
        if (!p.phone) no("Chi gestisce deve entrare col suo telefono.");
        s.host = p.id;
        return;
      }
      case "addPlayer": {
        needAdmin();
        const name = cleanName(b.name), phone = b.phone ? cleanPhone(b.phone) : null;
        if (phone && s.players.some((p) => p.phone === phone)) no("Questo numero è già registrato.");
        if (!isInt(b.budget, 1, MAX)) no("Scrivi il budget.");
        add(name, phone, b.budget);
        return;
      }
      case "budget": {
        needAdmin();
        const p = player(b.id);
        if (!isInt(b.amount, -MAX, MAX) || !b.amount) no("Importo non valido.");
        if (balance(p) + b.amount < 0) no("Non puoi togliere più di quanto ha.");
        if (p.deposited + b.amount < 0 || p.deposited + b.amount > MAX) no("Puoi togliere al massimo il budget che ha messo, non le vincite.");
        p.deposited += b.amount;
        return;
      }
      case "removePlayer": {
        needAdmin();
        const p = player(b.id);
        if (p.id === s.host) no("Tiene il tabellone: prima passalo a un altro.");
        if (s.games.some((x) => x.entries[p.id])) no("Ha già giocato: serve per i conti finali.");
        s.players = s.players.filter((x) => x !== p);
        return;
      }
      case "newGame": {
        needAdmin();
        if (g && !isDone(g)) no("Prima finisci o annulla la partita in corso.");
        if (s.games.length >= MAX_GAMES) no("Avete fatto tantissime partite: createne un altro, di tavolo.");
        if (!isInt(b.price, 1, 10000)) no("Scrivi il prezzo di una cartella.");
        const prizes = PRIZES.map((key) => ({ key, pct: b.prizes?.[key] || 0 }));
        if (prizes.some((p) => !isInt(p.pct, 0, 100)) || prizes.reduce((a, p) => a + p.pct, 0) !== 100) no("Le quote dei premi devono fare 100%.");
        s.games.push({ id: rnd(), n: (g?.n || 0) + 1, price: b.price, prizes: prizes.filter((p) => p.pct), entries: {}, awards: {}, phase: "sale" });
        return;
      }
      case "start":
        needAdmin();
        if (!g || g.phase !== "sale") no("Nessuna vendita aperta.");
        if (Object.keys(g.entries).length < 2) no("Servono almeno due giocatori con le cartelle.");
        g.phase = "play";
        return;
      case "reopen":
        needAdmin();
        if (!g || g.phase !== "play" || Object.keys(g.awards).length) no("Hai già assegnato dei premi: annullali prima.");
        g.phase = "sale";
        return;
      case "award": {
        needAdmin();
        if (!g || g.phase !== "play" || g.id !== b.game) no("Nessuna partita in corso.");
        if (!g.prizes.some((p) => p.key === b.prize)) no("Premio non previsto.");
        if (g.awards[b.prize]) no("Premio già assegnato.");
        const ids = [...new Set(Array.isArray(b.winners) ? b.winners : [])];
        if (!ids.length || ids.some((id) => !g.entries[id])) no("Scegli chi ha vinto.");
        const tot = amounts(g)[b.prize], each = Math.floor(tot / ids.length), rest = tot - each * ids.length;
        g.awards[b.prize] = { id: rnd(), winners: ids.map((id, i) => ({ id, amount: each + (i < rest ? 1 : 0) })) };
        return;
      }
      case "unaward":
        needAdmin();
        if (!g?.awards[b.prize]) no("Premio non assegnato.");
        delete g.awards[b.prize];
        return;
      case "cancelGame":
        needAdmin();
        if (!g || isDone(g)) no("Nessuna partita da annullare.");
        s.games.pop();
        return;
      case "reset":
        needAdmin();
        this.s = { ...fresh(), next: s.next };
        return;
      default: no("Azione sconosciuta.");
    }
  }
}
