// ===== Сервер мультиплеера Burnout.io =====
// На одном сервере 10 комнат, в каждой до 30 игроков. У каждой комнаты свои
// игроки, зоны, аптечки и бесконечная карта (чанки вокруг игроков). Сервер сам
// считает движение, нагрев и бой, а клиентам рассылает состояние 15 раз в секунду.
// Правила совпадают с js/game.js.

const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const SERVER_REGION = process.env.SERVER_REGION || 'eu';

// ===== Правила игры (как в js/game.js) =====
const TICK_RATE = 30;
const DT = 1 / TICK_RATE;
const SEND_EVERY = 2; // состояние уходит 15 раз в секунду

const MAX_HP = 100;
const BURNOUT_TEMP = 100;
const COOL_RATE = 8;
const COOL_ZONE_RATE = 45;
const HEAT_FROM_MOVE = 1.5;
const HEAT_FROM_DASH = 22;
const DASH_COOLDOWN = 1.2;
const DASH_SPEED = 9;
const DASH_DURATION = 0.18;
const CONTACT_DPS = 24;
const MOVE_SPEED = 2.6;
const ZONE_RADIUS = 160;
const MIN_TEMP_DIFF_FOR_DMG = 1;
const RESPAWN_INVULN = 2.5;
const SPAWN_INVULN = 1.5;
const PLAYER_RADIUS = 22;
const HEAL_RADIUS = 12;
const HEAL_PERCENT = 0.25;
const HEAL_RESPAWN_TIME = 5.5;

// ===== Мир и комнаты =====
// Карта бесконечная. Мир строится кусками (чанками) вокруг игроков:
// зоны охлаждения и аптечки появляются при подходе и удаляются, когда игроки
// ушли далеко. У каждой комнаты свой набор чанков.
const CHUNK_SIZE = 900;
const CHUNK_VIEW = 2; // сколько чанков в каждую сторону от игрока держать активными
const WORLD_REFRESH_TICKS = 15; // раз в 0.5 секунды проверяем, какие чанки нужны
const ROOM_COUNT = 10;
const MAX_PLAYERS_PER_ROOM = 30;
const MAX_PLAYERS = ROOM_COUNT * MAX_PLAYERS_PER_ROOM;

const ALLOWED_HEADS = [
  'none', 'hat', 'glasses', 'crown', 'halo', 'ears', 'horns', 'antenna', 'spikes',
  'santa', 'antlers', 'icecrown'
];
const ALLOWED_TRAILS = ['none', 'spark', 'snow', 'fire', 'ice', 'garland'];
const ALLOWED_DASHES = ['none', 'smoke', 'flame', 'sparkle', 'frost'];

// ===== Утилиты =====
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2 = (x1, y1, x2, y2) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
};
const round = (v, p = 1) => {
  const m = Math.pow(10, p);
  return Math.round(v * m) / m;
};

// ===== Комнаты =====
function createRoom(id) {
  return {
    id,
    players: new Map(),
    zones: [],
    heals: [],
    chunks: new Map(),
    tickCounter: 0
  };
}

const rooms = [];
for (let i = 1; i <= ROOM_COUNT; i++) rooms.push(createRoom(i));

let nextId = 1;
let nextWorldId = 1;

// Создаёт один чанк: зону охлаждения (с вероятностью 50%) и до двух аптечек.
// Возвращает новые объекты для рассылки клиентам или null, если чанк уже есть.
function ensureChunk(room, cx, cy) {
  const key = cx + ',' + cy;
  if (room.chunks.has(key)) return null;
  const ch = { key, cx, cy, zones: [], heals: [] };
  room.chunks.set(key, ch);
  const added = { zones: [], heals: [] };
  const x0 = cx * CHUNK_SIZE;
  const y0 = cy * CHUNK_SIZE;
  if (Math.random() < 0.5) {
    const x = x0 + rand(100, CHUNK_SIZE - 100);
    const y = y0 + rand(100, CHUNK_SIZE - 100);
    const z = { id: nextWorldId++, x, y, r: ZONE_RADIUS, chunk: ch };
    room.zones.push(z);
    ch.zones.push(z);
    added.zones.push([z.id, round(x), round(y)]);
  }
  for (let i = 0; i < 2; i++) {
    if (Math.random() >= 0.35) continue;
    const x = x0 + rand(60, CHUNK_SIZE - 60);
    const y = y0 + rand(60, CHUNK_SIZE - 60);
    const h = { id: nextWorldId++, x, y, timer: 0, chunk: ch };
    room.heals.push(h);
    ch.heals.push(h);
    added.heals.push([h.id, round(x), round(y), 0]);
  }
  return added;
}

// Держит активными чанки вокруг всех игроков комнаты и рассылает изменения.
function refreshWorld(room, skipWs) {
  if (room.players.size === 0) {
    room.zones.length = 0;
    room.heals.length = 0;
    room.chunks.clear();
    return;
  }
  const need = new Set();
  for (const p of room.players.values()) {
    const pcx = Math.floor(p.x / CHUNK_SIZE);
    const pcy = Math.floor(p.y / CHUNK_SIZE);
    for (let dx = -CHUNK_VIEW; dx <= CHUNK_VIEW; dx++) {
      for (let dy = -CHUNK_VIEW; dy <= CHUNK_VIEW; dy++) {
        if (dx * dx + dy * dy > CHUNK_VIEW * CHUNK_VIEW + 1) continue;
        need.add((pcx + dx) + ',' + (pcy + dy));
      }
    }
  }
  const addZ = [];
  const addH = [];
  for (const key of need) {
    if (room.chunks.has(key)) continue;
    const i = key.indexOf(',');
    const cx = Number(key.slice(0, i));
    const cy = Number(key.slice(i + 1));
    const added = ensureChunk(room, cx, cy);
    if (!added) continue;
    for (const z of added.zones) addZ.push(z);
    for (const h of added.heals) addH.push(h);
  }
  const del = [];
  for (const ch of [...room.chunks.values()]) {
    if (need.has(ch.key)) continue;
    room.chunks.delete(ch.key);
    for (const z of ch.zones) del.push(z.id);
    for (const h of ch.heals) del.push(h.id);
  }
  if (del.length) {
    const delSet = new Set(del);
    room.zones = room.zones.filter(z => !delSet.has(z.id));
    room.heals = room.heals.filter(h => !delSet.has(h.id));
  }
  if (!addZ.length && !addH.length && !del.length) return;
  const msg = { t: 'world', z: addZ, h: addH, d: del };
  const data = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.ws === skipWs || p.ws.readyState !== 1) continue;
    try { p.ws.send(data); } catch (e) {}
  }
}

// Сначала заполняем первую комнату до 30 человек, потом следующую.
// Если игрок сам попросил комнату (msg.room), пробуем её.
function pickRoom(requested, ws) {
  const want = Number(requested);
  if (Number.isInteger(want) && want >= 1 && want <= ROOM_COUNT) {
    const room = rooms[want - 1];
    if (room.players.size < MAX_PLAYERS_PER_ROOM) return room;
    return null;
  }
  for (const room of rooms) {
    if (room.players.size < MAX_PLAYERS_PER_ROOM) return room;
  }
  return null;
}

function cleanName(raw) {
  const s = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, 14);
  return s || 'Player';
}

function cleanColor(raw) {
  return /^#[0-9a-fA-F]{6}$/.test(String(raw || '')) ? String(raw) : '#00e5ff';
}

function cleanFromList(raw, list, fallback) {
  return list.indexOf(raw) !== -1 ? raw : fallback;
}

// Точка появления: рядом с одним из живых игроков комнаты.
// Если живых нет — недалеко от начала координат.
function spawnPoint(room) {
  const alive = [...room.players.values()].filter(p => !p.dead);
  const anchor = alive.length ? alive[Math.floor(Math.random() * alive.length)] : { x: 0, y: 0 };
  for (let attempt = 0; attempt < 20; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 500 + Math.random() * 1200;
    const x = anchor.x + Math.cos(angle) * r;
    const y = anchor.y + Math.sin(angle) * r;
    let ok = true;
    for (const p of room.players.values()) {
      if (!p.dead && dist2(x, y, p.x, p.y) < 300 * 300) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  return { x: anchor.x + rand(-1000, 1000), y: anchor.y + rand(-1000, 1000) };
}

function stateOf(p) {
  return {
    i: p.id,
    n: p.name,
    c: p.color,
    h: p.head,
    tr: p.trail,
    da: p.dash,
    x: round(p.x),
    y: round(p.y),
    tp: round(p.temp),
    hp: round(p.hp),
    dead: p.dead ? 1 : 0,
    iv: round(Math.max(0, p.invuln), 2),
    dc: round(Math.max(0, p.dashCooldown), 2),
    dt: round(Math.max(0, p.dashTimer), 2),
    k: p.kills,
    d: p.deaths,
    dmg: round(p.damageDealt || 0),
    rt: round(Math.max(0, p.respawnTimer), 1)
  };
}

function send(ws, obj) {
  if (!ws || ws.readyState !== 1) return;
  try { ws.send(JSON.stringify(obj)); } catch (e) {}
}

function broadcast(room, obj) {
  const data = JSON.stringify(obj);
  for (const p of room.players.values()) {
    if (p.ws.readyState !== 1) continue;
    try { p.ws.send(data); } catch (e) {}
  }
}

function broadcastState(room) {
  broadcast(room, { t: 'state', p: [...room.players.values()].map(stateOf) });
}

function respawn(room, p) {
  const pt = spawnPoint(room);
  p.x = pt.x;
  p.y = pt.y;
  p.vx = 0;
  p.vy = 0;
  p.hp = MAX_HP;
  p.temp = 0;
  p.dead = false;
  p.respawnTimer = 0;
  p.invuln = RESPAWN_INVULN;
  p.dashTimer = 0;
  p.dashCooldown = 0;
  p.lastAttacker = null;
}

function killPlayer(room, p, killer, cause) {
  p.dead = true;
  p.hp = 0;
  p.deaths++;
  // Автоматического возрождения нет: игрок сам нажимает «Играть снова».
  p.respawnTimer = 0;
  p.vx = 0;
  p.vy = 0;
  p.dashTimer = 0;
  p.invuln = 0;
  p.lastAttacker = null;
  broadcast(room, {
    t: 'death',
    cause,
    v: { i: p.id, n: p.name, c: p.color, x: round(p.x), y: round(p.y) },
    k: killer ? { i: killer.id, n: killer.name, c: killer.color } : null
  });
}

// ===== Логика тика комнаты =====
function tickRoom(room) {
  const dt = DT;
  const zones = room.zones;
  const heals = room.heals;

  for (const h of heals) {
    if (h.timer > 0) h.timer = Math.max(0, h.timer - dt);
  }

  const healRange = PLAYER_RADIUS + HEAL_RADIUS;
  const healRange2 = healRange * healRange;

  for (const p of room.players.values()) {
    // Мёртвый игрок ждёт, пока клиент пришлёт respawn.
    if (p.dead) continue;

    if (p.invuln > 0) p.invuln -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;

    const inp = p.input;
    const mx = inp.mx;
    const my = inp.my;

    if (inp.dash && (mx !== 0 || my !== 0) && p.dashCooldown <= 0) {
      p.dashTimer = DASH_DURATION;
      p.dashCooldown = DASH_COOLDOWN;
      p.temp = clamp(p.temp + HEAT_FROM_DASH, 0, BURNOUT_TEMP);
      p.vx = mx * DASH_SPEED;
      p.vy = my * DASH_SPEED;
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      // В клиенте затухание 0.9 за кадр при 60 fps.
      const decay = Math.pow(0.9, dt * 60);
      p.vx *= decay;
      p.vy *= decay;
    } else {
      const heatRatio = clamp(p.temp / BURNOUT_TEMP, 0, 1);
      const speed = MOVE_SPEED * (1 + heatRatio * 0.45);
      p.vx = mx * speed;
      p.vy = my * speed;
      if (mx !== 0 || my !== 0) {
        p.temp = clamp(p.temp + HEAT_FROM_MOVE * dt, 0, BURNOUT_TEMP);
      }
    }

    p.x += p.vx * dt * 60;
    p.y += p.vy * dt * 60;

    if (p.temp >= BURNOUT_TEMP) {
      killPlayer(room, p, null, 'burnout');
      continue;
    }

    let coolRate = COOL_RATE;
    for (const z of zones) {
      if (dist2(p.x, p.y, z.x, z.y) < z.r * z.r) {
        coolRate = COOL_ZONE_RATE;
        break;
      }
    }
    p.temp = clamp(p.temp - coolRate * dt, 0, BURNOUT_TEMP);

    for (let i = 0; i < heals.length; i++) {
      const h = heals[i];
      if (h.timer > 0) continue;
      if (dist2(p.x, p.y, h.x, h.y) < healRange2) {
        if (p.hp < MAX_HP) {
          p.hp = Math.min(MAX_HP, p.hp + (MAX_HP - p.hp) * HEAL_PERCENT);
        }
        h.timer = HEAL_RESPAWN_TIME;
        broadcast(room, { t: 'heal', id: h.id });
      }
    }
  }

  // Столкновения: горячий ранит холодного.
  const list = [...room.players.values()];
  const minDist = PLAYER_RADIUS * 2;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.dead || a.invuln > 0) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.dead || b.invuln > 0) continue;

      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d >= minDist) continue;

      const overlap = minDist - d;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dd = Math.hypot(dx, dy) || 1;
      const pushX = (dx / dd) * (overlap / 2);
      const pushY = (dy / dd) * (overlap / 2);
      a.x -= pushX; a.y -= pushY;
      b.x += pushX; b.y += pushY;

      const tempDiff = a.temp - b.temp;
      if (Math.abs(tempDiff) < MIN_TEMP_DIFF_FOR_DMG) continue;

      const hotter = tempDiff > 0 ? a : b;
      const colder = tempDiff > 0 ? b : a;
      const dmg = CONTACT_DPS * dt * (1 + Math.abs(tempDiff) / 60);
      colder.hp -= dmg;
      hotter.damageDealt = (hotter.damageDealt || 0) + dmg;
      colder.lastAttacker = hotter;
      if (colder.hp <= 0) {
        // Убийство засчитываем сразу, чтобы не потерять атакующего.
        let killer = colder.lastAttacker;
        if (killer === colder || (killer && !room.players.has(killer.id))) killer = null;
        colder.hp = 0;
        if (killer) killer.kills++;
        killPlayer(room, colder, killer, 'combat');
        if (colder === a) { /* a мёртв, дальше пары с ним пропустятся */ }
      }
    }
  }

  if (room.tickCounter % SEND_EVERY === 0) broadcastState(room);
  if (room.tickCounter % WORLD_REFRESH_TICKS === 0) refreshWorld(room);
  room.tickCounter++;
}

// ===== HTTP + WebSocket =====
function totalPlayers() {
  let n = 0;
  for (const room of rooms) n += room.players.size;
  return n;
}

const httpServer = http.createServer((req, res) => {
  let online = 0;
  for (const room of rooms) {
    for (const p of room.players.values()) if (!p.dead) online++;
  }
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify({
    ok: true,
    name: 'burnout-io-mp',
    region: SERVER_REGION,
    players: totalPlayers(),
    online,
    uptime: Math.round(process.uptime()),
    rooms: ROOM_COUNT,
    maxPerRoom: MAX_PLAYERS_PER_ROOM,
    roomList: rooms.map(room => ({ id: room.id, players: room.players.size }))
  }));
});

const wss = new WebSocketServer({ server: httpServer });

wss.on('connection', ws => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.player = null;

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'join') {
      if (ws.player) return;
      const want = Number(msg.room);
      const askedRoom = Number.isInteger(want) && want >= 1 && want <= ROOM_COUNT;
      const room = pickRoom(msg.room, ws);
      if (!room) {
        send(ws, { t: 'error', code: askedRoom ? 'roomfull' : 'full', room: askedRoom ? want : 0 });
        try { ws.close(); } catch (e) {}
        return;
      }
      const pt = spawnPoint(room);
      const p = {
        id: nextId++,
        ws,
        room,
        name: cleanName(msg.name),
        color: cleanColor(msg.color),
        head: cleanFromList(msg.head, ALLOWED_HEADS, 'none'),
        trail: cleanFromList(msg.trail, ALLOWED_TRAILS, 'none'),
        dash: cleanFromList(msg.dash, ALLOWED_DASHES, 'none'),
        x: pt.x,
        y: pt.y,
        vx: 0,
        vy: 0,
        temp: 0,
        hp: MAX_HP,
        dead: false,
        dashTimer: 0,
        dashCooldown: 0,
        invuln: SPAWN_INVULN,
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        respawnTimer: 0,
        lastAttacker: null,
        input: { mx: 0, my: 0, dash: false }
      };
      ws.player = p;
      room.players.set(p.id, p);
      // Создаём чанки вокруг нового игрока. Ему всё придёт в welcome,
      // остальным — сообщением world.
      refreshWorld(room, ws);
      send(ws, {
        t: 'welcome',
        id: p.id,
        room: room.id,
        rooms: ROOM_COUNT,
        roomPlayers: room.players.size,
        world: {
          zones: room.zones.map(z => [z.id, round(z.x), round(z.y)]),
          heals: room.heals.map(h => [h.id, round(h.x), round(h.y), round(h.timer, 2)])
        },
        p: [...room.players.values()].map(stateOf)
      });
      return;
    }

    const p = ws.player;
    if (!p) return;

    // Возрождение по кнопке «Играть снова» из меню поражения.
    if (msg.t === 'respawn') {
      if (p.dead) {
        respawn(p.room, p);
        broadcastState(p.room);
      }
      return;
    }

    if (msg.t === 'input') {
      let mx = Number(msg.mx);
      let my = Number(msg.my);
      if (!isFinite(mx)) mx = 0;
      if (!isFinite(my)) my = 0;
      mx = clamp(mx, -1, 1);
      my = clamp(my, -1, 1);
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      p.input.mx = mx;
      p.input.my = my;
      p.input.dash = !!msg.dash;
    }
  });

  ws.on('close', () => {
    const p = ws.player;
    if (!p) return;
    const room = p.room;
    room.players.delete(p.id);
    broadcast(room, { t: 'left', id: p.id, n: p.name });
  });

  ws.on('error', () => {});
});

// Проверка живых соединений.
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { try { ws.terminate(); } catch (e) {} continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch (e) {}
  }
}, 25000);

setInterval(() => {
  for (const room of rooms) {
    if (room.players.size > 0) tickRoom(room);
  }
}, 1000 / TICK_RATE);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Burnout.io multiplayer server on port ${PORT} (${ROOM_COUNT} rooms x ${MAX_PLAYERS_PER_ROOM})`);
});
