// ===== Сервер мультиплеера Burnout.io =====
// Одна общая арена. Сервер сам считает движение, нагрев, бой и возрождение,
// а клиентам рассылает состояние 15 раз в секунду. Правила совпадают с js/game.js.

const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;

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

// ===== Арена =====
const ARENA_RADIUS = 3600;
const ZONE_COUNT = 30;
const HEAL_COUNT = 60;
const RESPAWN_TIME = 3;
const MAX_PLAYERS = 16;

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

function randomPointInDisk(radius) {
  const angle = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * radius;
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}

// ===== Мир =====
const zones = [];
for (let i = 0; i < ZONE_COUNT; i++) {
  const pt = randomPointInDisk(ARENA_RADIUS - 300);
  zones.push({ x: pt.x, y: pt.y, r: ZONE_RADIUS });
}

const heals = [];
for (let i = 0; i < HEAL_COUNT; i++) {
  const pt = randomPointInDisk(ARENA_RADIUS - 120);
  heals.push({ x: pt.x, y: pt.y, timer: 0 });
}

// ===== Игроки =====
const players = new Map();
let nextId = 1;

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

function spawnPoint() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const pt = randomPointInDisk(ARENA_RADIUS * 0.72);
    let ok = true;
    for (const p of players.values()) {
      if (!p.dead && dist2(pt.x, pt.y, p.x, p.y) < 300 * 300) { ok = false; break; }
    }
    if (ok) return pt;
  }
  return randomPointInDisk(ARENA_RADIUS * 0.72);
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
    rt: round(Math.max(0, p.respawnTimer), 1)
  };
}

function send(ws, obj) {
  if (!ws || ws.readyState !== 1) return;
  try { ws.send(JSON.stringify(obj)); } catch (e) {}
}

function broadcast(obj) {
  const data = JSON.stringify(obj);
  for (const p of players.values()) {
    if (p.ws.readyState !== 1) continue;
    try { p.ws.send(data); } catch (e) {}
  }
}

function broadcastState() {
  broadcast({ t: 'state', p: [...players.values()].map(stateOf) });
}

function respawn(p) {
  const pt = spawnPoint();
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

function killPlayer(p, killer, cause) {
  p.dead = true;
  p.hp = 0;
  p.deaths++;
  p.respawnTimer = RESPAWN_TIME;
  p.vx = 0;
  p.vy = 0;
  p.dashTimer = 0;
  p.invuln = 0;
  p.lastAttacker = null;
  broadcast({
    t: 'death',
    cause,
    v: { i: p.id, n: p.name, c: p.color, x: round(p.x), y: round(p.y) },
    k: killer ? { i: killer.id, n: killer.name, c: killer.color } : null
  });
}

// ===== Логика тика =====
function tick() {
  const dt = DT;
  for (const h of heals) {
    if (h.timer > 0) h.timer = Math.max(0, h.timer - dt);
  }

  const healRange = PLAYER_RADIUS + HEAL_RADIUS;
  const healRange2 = healRange * healRange;

  for (const p of players.values()) {
    if (p.dead) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) respawn(p);
      continue;
    }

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

    // Граница арены.
    const dc = Math.hypot(p.x, p.y);
    const maxDist = ARENA_RADIUS - PLAYER_RADIUS;
    if (dc > maxDist) {
      p.x = (p.x / dc) * maxDist;
      p.y = (p.y / dc) * maxDist;
    }

    if (p.temp >= BURNOUT_TEMP) {
      killPlayer(p, null, 'burnout');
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
        broadcast({ t: 'heal', i });
      }
    }
  }

  // Столкновения: горячий ранит холодного.
  const list = [...players.values()];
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
      colder.lastAttacker = hotter;
      if (colder.hp <= 0) {
        // Убийство засчитываем сразу, чтобы не потерять атакующего.
        let killer = colder.lastAttacker;
        if (killer === colder || (killer && !players.has(killer.id))) killer = null;
        colder.hp = 0;
        if (killer) killer.kills++;
        killPlayer(colder, killer, 'combat');
        if (colder === a) { /* a мёртв, дальше пары с ним пропустятся */ }
      }
    }
  }

  if (tickCounter % SEND_EVERY === 0) broadcastState();
}

// ===== HTTP + WebSocket =====
const httpServer = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({
    ok: true,
    name: 'burnout-io-mp',
    players: players.size,
    online: [...players.values()].filter(p => !p.dead).length,
    uptime: Math.round(process.uptime())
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
      if (players.size >= MAX_PLAYERS) {
        send(ws, { t: 'error', code: 'full' });
        try { ws.close(); } catch (e) {}
        return;
      }
      const pt = spawnPoint();
      const p = {
        id: nextId++,
        ws,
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
        respawnTimer: 0,
        lastAttacker: null,
        input: { mx: 0, my: 0, dash: false }
      };
      ws.player = p;
      players.set(p.id, p);
      send(ws, {
        t: 'welcome',
        id: p.id,
        world: {
          r: ARENA_RADIUS,
          zones: zones.map(z => [round(z.x), round(z.y)]),
          heals: heals.map(h => [round(h.x), round(h.y), round(h.timer, 2)])
        },
        p: [...players.values()].map(stateOf)
      });
      return;
    }

    const p = ws.player;
    if (!p) return;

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
    players.delete(p.id);
    broadcast({ t: 'left', id: p.id, n: p.name });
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

let tickCounter = 0;
setInterval(() => {
  tickCounter++;
  tick();
}, 1000 / TICK_RATE);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Burnout.io multiplayer server on port ${PORT}`);
});
