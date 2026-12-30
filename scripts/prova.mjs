// A game night at home without the guests: `pnpm prova` serves the built game to every device on the
// local network and fills each new room with bots, so one phone is enough to play. For trying things
// out only: nothing here ships, and the games keep their real minimum of players.
//
//   pnpm prova                three seats filled in each room
//   pnpm prova --players=8    eight
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import net from "node:net";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { OWN_GROUP, pnpmCommand, signalTree } from "./child-processes.mjs";
import { loadPacks } from "./pack-rules.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const WEB_PORT = 5173;
const WORKER_PORT = 8787;
const WORKER = { host: "127.0.0.1", port: WORKER_PORT };
const BOT_NAMES = ["Robo Gino", "Robo Pina", "Robo Ugo", "Robo Lia", "Robo Teo", "Robo Ada", "Robo Leo"];
/** Slow enough for a person to see who is still thinking. */
const BOT_TURN_MS = 2500;
const ROOM_POLL_MS = 1500;
/** Time for friends who scan together to sit down before the bots take the seats left. */
const SEATING_MS = 5000;
const WATCH_ROOM_MS = 30 * 60_000;
/** How long the bots sit on with no person connected. Shorter than the room's 60 s VIP grace. */
const ALONE_MS = 20_000;
/** Longer than that grace, so a bot that somehow got the crown has lost it before bots return. */
const CROWN_BACK_MS = 65_000;

const playersFlag = process.argv.find((arg) => arg.startsWith("--players="));
const SEATS = Math.min(8, Math.max(1, Number(playersFlag?.split("=")[1] ?? 3) || 3));

const packs = loadPacks(ROOT).filter(({ pack }) => pack.language === "it");
const itemsOf = (folder) => packs.filter((entry) => entry.folder === folder).flatMap(({ pack }) => pack.items);
const FACTS = new Map(itemsOf("real-or-nah").map((fact) => [fact.prompt, fact.decoys]));
const SCENES = itemsOf("doodle-bluff").map(({ prompt }) => prompt);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pickFrom = (list) => list[Math.floor(Math.random() * list.length)];

/** The address other devices reach this computer at: a real network card before a virtual one. */
function lanAddress() {
  const cards = Object.entries(networkInterfaces()).flatMap(([name, addresses]) =>
    (addresses ?? []).filter((each) => each.family === "IPv4" && !each.internal).map(({ address }) => ({ name, address })),
  );
  const real = cards.filter(({ name }) => !/vEthernet|WSL|Docker|VirtualBox|VMware/iu.test(name));
  return (real.find(({ address }) => address.startsWith("192.168.")) ?? real[0] ?? cards[0])?.address ?? "localhost";
}

const PUBLIC_URL = `http://${lanAddress()}:${WEB_PORT}`;

// ---------- The door: one port open to the network, passing everything on to the Worker ----------

const seenDevices = new Set();

function noteDevice(address) {
  const device = (address ?? "").replace(/^::ffff:/u, "");
  if (seenDevices.has(device)) return;
  seenDevices.add(device);
  console.log(`dispositivo collegato: ${device}`);
}

function serve(request, response) {
  noteDevice(request.socket.remoteAddress);
  // A room opened from "localhost" would print a QR code that sends each phone to itself.
  if (/^(?:localhost|127\.0\.0\.1)(?::|$)/u.test(request.headers.host ?? "") && !request.url?.startsWith("/api/")) {
    response.writeHead(302, { Location: `${PUBLIC_URL}${request.url}` }).end();
    return;
  }
  const upstream = http.request({ ...WORKER, method: request.method, path: request.url, headers: request.headers }, (reply) => {
    response.writeHead(reply.statusCode ?? 502, reply.headers);
    reply.pipe(response);
  });
  upstream.on("error", () => {
    if (!response.headersSent) response.writeHead(502);
    response.end("Il server si sta avviando: ricarica tra qualche secondo.");
  });
  request.pipe(upstream);
}

function serveSocket(request, socket, head) {
  const code = /^\/ws\/([A-Z]{4})\b/u.exec(request.url ?? "")?.[1];
  if (code !== undefined) deviceArrived(code);
  const upstream = net.connect(WORKER.port, WORKER.host, () => {
    const headers = [];
    for (let at = 0; at < request.rawHeaders.length; at += 2) headers.push(`${request.rawHeaders[at]}: ${request.rawHeaders[at + 1]}`);
    upstream.write(`${request.method} ${request.url} HTTP/1.1\r\n${headers.join("\r\n")}\r\n\r\n`);
    upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
  socket.on("close", () => upstream.destroy());
  upstream.on("close", () => socket.destroy());
}

// ---------- The guests ----------

/** What the guests write in the newer games, by the action it goes in. */
const LINES = {
  answer: ["Mia suocera", "Un piccione laureato", "Il commercialista", "Due etti di prosciutto", "Chiedilo al gatto", "Una ciabatta volante"],
  reply: ["La domenica mangio lasagne fredde sul divano", "Il mio vicino canta sotto la doccia", "Un cane vestito da idraulico", "Dormo con i calzini anche ad agosto", "La nonna guida il trattore di notte", "Un bicchiere di acqua e tanta paura"],
  done: ["Calzinator 3000", "Il Dormiglione", "Radar per Zie", "Turbo Ciabatta", "Cucchiaio Muto"],
};

/** The games' own bots write test English; this swaps in words worth reading on the TV. */
function inItalian(action, view, seat) {
  if (action.type === "lie") {
    const decoys = FACTS.get(view.prompt) ?? [];
    return { ...action, text: decoys[seat % Math.max(1, decoys.length)] ?? `${pickFrom(["un cugino", "una zia", "un piccione"])} ${seat}` };
  }
  const lines = LINES[action.type];
  if (lines !== undefined) return { ...action, [action.type === "done" ? "name" : "text"]: pickFrom(lines) };
  if (action.type === "title" || action.type === "words") return { ...action, text: pickFrom(SCENES) };
  return action;
}

/** code -> the bots of that room: { bots, leaving, returning, notBefore }. */
const tables = new Map();

/** Which bots sit in which room, kept beside the rooms themselves so both survive a restart. */
const TABLES_FILE = new URL("../apps/worker/.wrangler/prova-tables.json", import.meta.url);

function readSavedTables() {
  try {
    return JSON.parse(readFileSync(TABLES_FILE, "utf8"));
  } catch {
    return {};
  }
}

const savedTables = readSavedTables();

function saveTable({ code, bots }) {
  savedTables[code] = bots.map(({ seat, token }) => ({ seat, token }));
  mkdirSync(new URL(".", TABLES_FILE), { recursive: true });
  writeFileSync(TABLES_FILE, JSON.stringify(savedTables));
}

const isBot = ({ name }) => BOT_NAMES.includes(name);

function clearLeaving(table) {
  clearTimeout(table.leaving);
  table.leaving = null;
}

function leaveTable(table) {
  clearLeaving(table);
  for (const bot of table.bots) {
    const { socket } = bot;
    // Free at once: the close itself takes 15 s, and a phone that arrives meanwhile must find them gone.
    bot.socket = null;
    socket?.close();
  }
}

function returnToTable(table, wait) {
  const delay = Math.max(wait, table.notBefore - Date.now());
  clearTimeout(table.returning);
  table.returning = setTimeout(() => {
    for (const bot of table.bots) if (bot.socket === null) sitDown(table, bot);
  }, delay);
}

/** Bots never hurry a reveal, but once a person votes to move on they agree, or the vote could never pass. */
function agreeToMoveOn(room, say) {
  const votes = room?.game?.nextVotes;
  const wanted = votes?.playerIds.some((id) => room.players.some((player) => player.id === id && !isBot(player)));
  if (wanted && !votes.playerIds.includes(room.you)) say({ t: "vote-next", phaseStartedAt: room.game.timerStartedAt });
}

/** Only a person may lead the room: a bot can neither pick a game nor hand the crown on. */
function keepCrownWithPeople(table, view) {
  const personHere = view.players.some((player) => player.connected && !isBot(player));
  const leader = view.players.find(({ id }) => id === view.vipId);
  if (leader !== undefined && isBot(leader)) {
    leaveTable(table);
    table.notBefore = Date.now() + CROWN_BACK_MS;
    if (personHere) returnToTable(table, CROWN_BACK_MS);
  } else if (personHere) {
    clearLeaving(table);
  } else {
    table.leaving ??= setTimeout(() => leaveTable(table), ALONE_MS);
  }
}

/** A device opened a socket to this room: if the bots had left, they come back after it. */
function deviceArrived(code) {
  const table = tables.get(code);
  if (table?.bots.some(({ socket }) => socket === null)) returnToTable(table, SEATING_MS);
}

function sitDown(table, bot) {
  const { code, games } = table;
  const { seat, rng } = bot;
  const socket = new WebSocket(`ws://${WORKER.host}:${WORKER.port}/ws/${code}`);
  bot.socket = socket;
  let room = null;
  const say = (message) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message));
  const turn = setInterval(() => {
    if (bot.socket !== socket) return;
    const running = room?.game;
    const game = games.find(({ id }) => id === running?.id);
    if (!game || !running.view) return;
    const action = game.bot(running.view, rng);
    if (action !== null) say({ t: "game-action", action: inItalian(action, running.view, seat) });
  }, BOT_TURN_MS + seat * 400);
  const ping = setInterval(() => socket.readyState === WebSocket.OPEN && socket.send("ping"), 20_000);
  socket.addEventListener("open", () => say({ t: "join", name: BOT_NAMES[seat], ...(bot.token && { token: bot.token }) }));
  socket.addEventListener("message", ({ data }) => {
    if (data === "pong" || bot.socket !== socket) return;
    const message = JSON.parse(data);
    if (message.t === "welcome") {
      bot.token = message.token;
      saveTable(table);
    }
    if (message.t === "state") {
      room = message.view;
      keepCrownWithPeople(table, room);
      agreeToMoveOn(room, say);
    }
    if (message.t === "kicked") {
      table.bots = table.bots.filter((each) => each !== bot);
      saveTable(table);
      socket.close();
    }
  });
  socket.addEventListener("error", () => {});
  socket.addEventListener("close", () => {
    clearInterval(turn);
    clearInterval(ping);
    if (bot.socket === socket) bot.socket = null;
  });
}

async function playersIn(code) {
  try {
    const reply = await fetch(`http://${WORKER.host}:${WORKER.port}/api/rooms/${code}`);
    return reply.ok ? (await reply.json()).playerCount : 0;
  } catch {
    return 0;
  }
}

/** True once someone has sat down; false when nobody has come in time. */
async function firstArrival(code, giveUp) {
  if ((await playersIn(code)) > 0) return true;
  if (Date.now() > giveUp) return false;
  await sleep(ROOM_POLL_MS);
  return firstArrival(code, giveUp);
}

/** Waits for the first person, who becomes the VIP, then seats bots in what is left. */
async function fillRoom(code, games, createRng) {
  if (!(await firstArrival(code, Date.now() + WATCH_ROOM_MS))) return;
  await sleep(SEATING_MS);
  const missing = Math.min(BOT_NAMES.length, Math.max(0, SEATS - (await playersIn(code))));
  const seats = savedTables[code] ?? BOT_NAMES.slice(0, missing).map((_, seat) => ({ seat, token: null }));
  const bots = seats.map(({ seat, token }) => ({ seat, token, rng: createRng(Date.now() + seat), socket: null }));
  const table = { code, games, bots, leaving: null, returning: null, notBefore: 0 };
  tables.set(code, table);
  for (const bot of bots) sitDown(table, bot);
  console.log(`stanza ${code}: ${bots.length} giocatori finti in arrivo`);
}

// ---------- Opening night ----------

async function loadGames() {
  const { createServer } = createRequire(new URL("../apps/web/package.json", import.meta.url))("vite");
  const vite = await createServer({ root: ROOT, configFile: false, logLevel: "error", server: { middlewareMode: true, ws: false }, appType: "custom" });
  const { GAMES } = await vite.ssrLoadModule("/apps/worker/src/games.ts");
  const { createRng } = await vite.ssrLoadModule("/packages/sdk/src/rng.ts");
  await vite.close();
  return { games: GAMES, createRng };
}

const { games, createRng } = await loadGames();
const knownRooms = new Set();
const [command, args] = pnpmCommand(["--filter", "@opg/worker", "dev"]);
const worker = spawn(command, args, { cwd: ROOT, detached: OWN_GROUP, stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, NO_COLOR: "1", WRANGLER_SEND_METRICS: "false" } });

worker.stdout.on("data", (chunk) => {
  const text = String(chunk);
  if (text.includes("Ready on")) console.log(`\nPronto. Sulla TV e sui telefoni: ${PUBLIC_URL}\n`);
  for (const [, code] of text.matchAll(/\/ws\/([A-Z]{4})\b/gu)) {
    if (knownRooms.has(code)) continue;
    knownRooms.add(code);
    void fillRoom(code, games, createRng);
  }
});
worker.on("exit", (status) => process.exit(status ?? 1));

const door = http.createServer(serve);
door.on("upgrade", serveSocket);
door.listen(WEB_PORT, "0.0.0.0");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (worker.pid !== undefined) signalTree(worker.pid, "SIGTERM");
    process.exit(0);
  });
}
