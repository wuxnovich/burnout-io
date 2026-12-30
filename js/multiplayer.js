// ===== Мультиплеер: сеть, синхронизация и оверлеи =====
// Сервер: server/server.js. Клиент шлёт ввод 25 раз в секунду и получает
// состояние арены 15 раз в секунду. Свою фишку клиент двигает сам (предсказание),
// а сервер поправляет положение, здоровье, температуру и смерти.
(function () {
  // Адрес сервера. Поменяйте после деплоя, если сервис называется иначе.
  // Можно переопределить без правки кода: ?mp=wss://адрес или
  // localStorage.setItem('burnout_mp_url', 'wss://адрес').
  const DEFAULT_SERVER = 'wss://burnout-io-mp.onrender.com';
  // Сервера по регионам. Пустой url — сервер в этом регионе ещё не развёрнут:
  // кнопка показывается с пометкой «скоро». Чтобы включить регион, впишите сюда
  // адрес WebSocket, например wss://имя.containerapps.ru.
  const REGIONS = [
    { id: 'eu', key: 'regionEu', url: DEFAULT_SERVER },
    { id: 'ru', key: 'regionRu', url: '' },
    { id: 'asia', key: 'regionAsia', url: '' },
    { id: 'na', key: 'regionNa', url: '' },
    { id: 'sa', key: 'regionSa', url: '' },
    { id: 'au', key: 'regionAu', url: '' }
  ];
  const REGION_STORAGE_KEY = 'burnout_mp_region';
  const INPUT_INTERVAL = 40; // мс, 25 пакетов в секунду

  const S = {
    ws: null,
    id: null,
    active: false,
    opts: null,
    region: 'eu',
    room: 0,
    rooms: 0,
    wantRoom: 0,
    remotes: new Map(),
    lastInputAt: 0,
    lastDashSent: false,
    lastHitSoundAt: 0,
    lastRemoteDashSoundAt: 0,
    lastSelf: false,
    wakeTimer: 0,
    connectTimer: 0,
    onlineShown: -1,
    statusMode: null
  };

  const $ = id => document.getElementById(id);

  function tr(key, vars) {
    return window.I18N ? I18N.t(key, vars) : key;
  }

  function regionUrl(regionId) {
    const r = REGIONS.find(x => x.id === regionId);
    return r && r.url ? r.url : '';
  }

  function serverUrl(regionId) {
    try {
      if (window.BURNOUT_MP_URL) return window.BURNOUT_MP_URL;
      const q = new URLSearchParams(location.search).get('mp');
      if (q) return q;
      const saved = localStorage.getItem('burnout_mp_url');
      if (saved) return saved;
    } catch (e) {}
    // Локальный сервер — только для разработки (страница открыта по http с localhost).
    // В Android-приложении Cordova грузит страницу с https://localhost — там нужен
    // боевой сервер. Если index.html открыт с диска (file:), тоже боевой сервер.
    if (location.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      return 'ws://localhost:8080';
    }
    return regionUrl(regionId) || DEFAULT_SERVER;
  }

  function send(obj) {
    const ws = S.ws;
    if (!ws || ws.readyState !== 1) return;
    try { ws.send(JSON.stringify(obj)); } catch (e) {}
  }

  // ===== Оверлеи =====
  function statusText(mode) {
    if (mode === 'connecting') return tr('mpConnecting');
    if (mode === 'waking') return tr('mpWaking');
    if (mode === 'error') return tr('mpError');
    if (mode === 'roomfull') return tr('mpRoomFull');
    if (mode === 'lost') return tr('mpLost');
    return '';
  }

  function showStatus(mode) {
    S.statusMode = mode;
    const box = $('mpStatus');
    const text = $('mpStatusText');
    if (text) text.textContent = statusText(mode);
    const retry = $('mpRetryBtn');
    if (retry) retry.style.display = (mode === 'error' || mode === 'roomfull' || mode === 'lost') ? '' : 'none';
    if (box) box.classList.add('show');
  }

  function hideStatus() {
    S.statusMode = null;
    const box = $('mpStatus');
    if (box) box.classList.remove('show');
  }

  function setBadge(count) {
    const el = $('mpBadge');
    if (!el) return;
    if (!count) {
      el.classList.remove('show');
      el.textContent = '';
      S.onlineShown = 0;
      return;
    }
    if (count === S.onlineShown) return;
    S.onlineShown = count;
    let text = tr('mpOnline', { n: count });
    if (S.room) text = tr('mpRoom', { n: S.room }) + ' · ' + text;
    el.textContent = text;
    el.classList.add('show');
  }

  // ===== Подключение =====
  function start(opts) {
    disconnect();
    S.opts = opts;
    S.region = opts.region && regionUrl(opts.region) ? opts.region : 'eu';
    try { localStorage.setItem(REGION_STORAGE_KEY, S.region); } catch (e) {}
    const wantRoom = Number(opts.room);
    S.wantRoom = Number.isInteger(wantRoom) && wantRoom >= 1 && wantRoom <= 10 ? wantRoom : 0;
    S.room = 0;
    S.rooms = 0;
    S.id = null;
    S.active = false;
    S.remotes.clear();
    S.onlineShown = -1;
    S.lastDashSent = false;
    S.lastSelf = false;

    players = [];
    zones = [];
    heals = [];
    player = new Player(0, 0, true, opts.name, opts.color);
    player.mpControlled = true;
    player.head = opts.head;
    player.trail = opts.trail;
    player.dash = opts.dash;

    setBadge(0);
    showStatus('connecting');
    connect();
  }

  function connect() {
    const url = serverUrl(S.region);
    let ws;
    try {
      ws = new WebSocket(url);
    } catch (e) {
      showStatus('error');
      return;
    }
    S.ws = ws;

    // Бесплатный хостинг засыпает без посетителей: пробуждение идёт до минуты.
    clearTimeout(S.wakeTimer);
    S.wakeTimer = setTimeout(() => {
      if (S.ws === ws && !S.active && S.statusMode === 'connecting') showStatus('waking');
    }, 4500);

    clearTimeout(S.connectTimer);
    S.connectTimer = setTimeout(() => {
      if (S.ws === ws && !S.active) {
        try { ws.close(); } catch (e) {}
      }
    }, 90000);

    ws.onopen = () => {
      if (S.ws !== ws) return;
      clearTimeout(S.wakeTimer);
      const join = { t: 'join', name: S.opts.name, color: S.opts.color, head: S.opts.head, trail: S.opts.trail, dash: S.opts.dash };
      if (S.wantRoom) join.room = S.wantRoom;
      send(join);
    };

    ws.onmessage = ev => {
      if (S.ws !== ws) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (!msg || !msg.t) return;
      if (msg.t === 'welcome') {
        onWelcome(msg);
      } else if (msg.t === 'state') {
        applyState(msg.p);
      } else if (msg.t === 'world') {
        applyWorld(msg);
      } else if (msg.t === 'heal') {
        if (msg.id != null) {
          for (const h of heals) {
            if (h.id === msg.id) { h.timer = HEAL_RESPAWN_TIME; break; }
          }
        } else if (typeof msg.i === 'number' && heals[msg.i]) {
          heals[msg.i].timer = HEAL_RESPAWN_TIME;
        }
      } else if (msg.t === 'death') {
        onDeath(msg);
      } else if (msg.t === 'error') {
        if (msg.code === 'roomfull') {
          showStatus('roomfull');
        } else {
          showStatus('error');
          if (msg.code === 'full') {
            const text = $('mpStatusText');
            if (text) text.textContent = tr('mpServerFull');
          }
        }
      }
    };

    ws.onerror = () => {};

    ws.onclose = () => {
      if (S.ws !== ws) return;
      S.ws = null;
      clearTimeout(S.wakeTimer);
      clearTimeout(S.connectTimer);
      const wasActive = S.active;
      S.active = false;
      setBadge(0);
      if (wasActive) {
        running = false;
        gameEnded = true;
        paused = false;
        const pause = $('pauseModal');
        if (pause) pause.classList.remove('show');
        const result = $('resultModal');
        if (result) result.classList.remove('show');
        Platform.gameplayStop();
        showStatus('lost');
      } else if (S.statusMode !== 'error' && S.statusMode !== 'roomfull') {
        showStatus('error');
      }
    };
  }

  // Добавление и удаление чанков мира (зоны и аптечки) по ходу игры.
  function applyWorld(msg) {
    // Старый сервер этот тип сообщений не шлёт — ничего не делаем.
    if (!Array.isArray(msg.z) && !Array.isArray(msg.h) && !Array.isArray(msg.d)) return;
    if (Array.isArray(msg.d) && msg.d.length) {
      const del = new Set(msg.d);
      zones = zones.filter(z => !del.has(z.id));
      heals = heals.filter(h => !del.has(h.id));
    }
    if (Array.isArray(msg.z)) {
      for (const z of msg.z) {
        const zone = new CoolZone(z[1], z[2]);
        zone.id = z[0];
        zones.push(zone);
      }
    }
    if (Array.isArray(msg.h)) {
      for (const h of msg.h) {
        const orb = new HealOrb(h[1], h[2]);
        orb.id = h[0];
        orb.pickupX = h[1];
        orb.pickupY = h[2];
        orb.timer = h[3] || 0;
        heals.push(orb);
      }
    }
  }

  function disconnect() {
    clearTimeout(S.wakeTimer);
    clearTimeout(S.connectTimer);
    const ws = S.ws;
    S.ws = null;
    S.active = false;
    S.id = null;
    S.statusMode = null;
    S.lastDashSent = false;
    S.room = 0;
    S.remotes.clear();
    if (ws) {
      try { ws.close(1000); } catch (e) {}
    }
    hideStatus();
    setBadge(0);
  }

  function retry() {
    if (!S.opts) return;
    start(S.opts);
  }

  // Возрождение из меню поражения: просим сервер, он переносит фишку в безопасное место.
  function respawn() {
    if (!S.active || !player || !player.dead) return false;
    send({ t: 'respawn' });
    return true;
  }

  function sendNeutralInput() {
    S.lastDashSent = false;
    send({ t: 'input', mx: 0, my: 0, dash: false });
  }

  // ===== Приветствие и мир =====
  function onWelcome(msg) {
    clearTimeout(S.connectTimer);
    clearTimeout(S.wakeTimer);
    S.id = msg.id;
    S.active = true;
    S.remotes.clear();
    S.lastDashSent = false;
    S.lastInputAt = 0;
    S.lastHitSoundAt = 0;
    S.lastRemoteDashSoundAt = 0;
    S.lastSelf = false;

    S.room = msg.room || 1;
    S.rooms = msg.rooms || 1;

    // Мир: новый сервер присылает [id, x, y(, таймер)], старый — [x, y(, таймер)].
    // Поддерживаем оба варианта, пока Render не обновится.
    const w = msg.world || {};
    zones = (w.zones || []).map(z => {
      if (z.length >= 3) {
        const zone = new CoolZone(z[1], z[2]);
        zone.id = z[0];
        return zone;
      }
      const zone = new CoolZone(z[0], z[1]);
      zone.id = z[0] + '_' + z[1];
      return zone;
    });
    heals = (w.heals || []).map(h => {
      if (h.length >= 4) {
        const orb = new HealOrb(h[1], h[2]);
        orb.id = h[0];
        orb.pickupX = h[1];
        orb.pickupY = h[2];
        orb.timer = h[3] || 0;
        return orb;
      }
      const orb = new HealOrb(h[0], h[1]);
      orb.id = h[0] + '_' + h[1];
      orb.pickupX = h[0];
      orb.pickupY = h[1];
      orb.timer = h[2] || 0;
      return orb;
    });

    player = new Player(0, 0, true, S.opts.name, S.opts.color);
    player.mpControlled = true;
    player.head = S.opts.head;
    player.trail = S.opts.trail;
    player.dash = S.opts.dash;
    players.length = 0;
    players.push(player);

    particles = [];
    rings = [];
    flashes = [];
    debris = [];
    dmgNumbers = [];
    deathFeed = [];
    renderDeathFeed();

    applyState(msg.p || [], true);

    running = true;
    paused = false;
    gameEnded = false;
    reviveUsed = true; // возрождение за рекламу в мультиплеере не нужно
    gameStartTime = performance.now();
    lastTime = performance.now();

    hideStatus();
    const icon = $('ingameSettingsIcon');
    if (icon) icon.style.display = 'flex';
    const menu = $('mainMenu');
    if (menu) menu.classList.add('hidden');
    updateSnow();
    Platform.gameplayStart();
    if (typeof syncBackGuard === 'function') syncBackGuard();
    startLoop();
  }

  // ===== Состояние игроков =====
  function applyState(list, instant) {
    if (!Array.isArray(list)) return;
    const seen = new Set();
    for (const s of list) {
      seen.add(s.i);
      if (s.i === S.id) {
        applySelf(s, instant);
        continue;
      }
      let rp = S.remotes.get(s.i);
      if (!rp) {
        rp = new Player(s.x, s.y, false, s.n, s.c);
        rp.remote = true;
        rp.color = s.c;
        rp.head = s.h;
        rp.trail = s.tr;
        rp.dash = s.da;
        rp.botAttackMode = false;
        rp.duelTarget = null;
        rp.tx = s.x;
        rp.ty = s.y;
        rp.ttemp = s.tp;
        rp.temp = s.tp;
        rp.dead = !!s.dead;
        rp.bobPhase = Math.random() * Math.PI * 2;
        S.remotes.set(s.i, rp);
      }
      if (rp.dead && !s.dead) {
        rp.x = s.x;
        rp.y = s.y;
      }
      rp.tx = s.x;
      rp.ty = s.y;
      rp.ttemp = s.tp;
      rp.hp = s.hp;
      rp.dead = !!s.dead;
      rp.invuln = s.iv;
      rp.dashCooldown = s.dc;
      rp.dashTimer = s.dt;
      rp.kills = s.k;

      const dashingNow = s.dt > 0.1 && !rp.wasDashing;
      rp.wasDashing = s.dt > 0.1;
      if (dashingNow && !instant) {
        spawnDashBurst(rp);
        const now = performance.now();
        if (now - S.lastRemoteDashSoundAt > 110) {
          const sv = spatialVolume(rp.x, rp.y);
          if (sv > 0.2) {
            playDashSound(false, sv, false);
            S.lastRemoteDashSoundAt = now;
          }
        }
      }
    }

    for (const id of [...S.remotes.keys()]) {
      if (!seen.has(id)) S.remotes.delete(id);
    }

    players.length = 0;
    players.push(player);
    for (const rp of S.remotes.values()) players.push(rp);
    setBadge(list.length);
  }

  function applySelf(s, instant) {
    if (!player) return;

    if (s.dead) {
      if (!player.dead) {
        player.dead = true;
        player.hp = 0;
        player.vx = 0;
        player.vy = 0;
      }
      player.hp = 0;
      player.kills = s.k;
      if (typeof s.dmg === 'number') player.damageDealt = s.dmg;
      return;
    }

    if (player.dead) {
      // Возрождение после смерти.
      player.dead = false;
      player.deathCause = null;
      player.hp = s.hp;
      player.temp = s.tp;
      player.invuln = s.iv || 2.5;
      player.x = s.x;
      player.y = s.y;
      player.vx = 0;
      player.vy = 0;
      player.tiltX = 0;
      player.tiltY = 0;
      player.dashTimer = 0;
      player.dashCooldown = s.dc;
    } else if (instant || !S.lastSelf) {
      player.x = s.x;
      player.y = s.y;
    } else {
      // Небольшую разницу с сервером плавно выбираем, большую — сразу.
      const dx = s.x - player.x;
      const dy = s.y - player.y;
      const err = Math.hypot(dx, dy);
      if (err > 120) {
        player.x = s.x;
        player.y = s.y;
        player.vx = 0;
        player.vy = 0;
      } else if (err > 3) {
        player.x += dx * 0.22;
        player.y += dy * 0.22;
      }
    }
    S.lastSelf = true;

    const prevHp = player.hp;
    player.hp = s.hp;
    if (!instant && s.hp < prevHp - 0.25) {
      const now = performance.now();
      if (now - S.lastHitSoundAt > 110) {
        S.lastHitSoundAt = now;
        const intensity = clamp((prevHp - s.hp) / 8 + 0.4, 0.4, 1.3);
        playCollisionSound(intensity, false, 1, false);
      }
      spawnDamageNumber(player.x, player.y - player.radius - 10, (prevHp - s.hp) / 10);
    }

    if (Math.abs(s.tp - player.temp) > 6) player.temp = s.tp;
    if (s.iv > player.invuln) player.invuln = s.iv;
    player.dashCooldown = Math.max(player.dashCooldown, s.dc);
    player.kills = s.k;
    if (typeof s.dmg === 'number') player.damageDealt = s.dmg;
  }

  function onDeath(msg) {
    const v = msg.v || {};
    const isSelf = v.i === S.id;
    const killer = msg.k ? { name: msg.k.n, isPlayer: msg.k.i === S.id } : null;

    if (msg.cause === 'burnout') {
      addDeathFeedEntry(`<span class="df-victim">${escapeHtml(v.n)}</span> <span class="df-burn">${t('dfBurned')}</span>`);
    } else {
      const killerName = killer ? escapeHtml(killer.name) : t('dfUnknown');
      addDeathFeedEntry(`<span class="df-killer">${killerName}</span> ${t('dfKilled')} <span class="df-victim">${escapeHtml(v.n)}</span>`);
    }

    spawnDeathEffect(v.x, v.y, hexToRgbStr(v.c), msg.cause);

    if (isSelf) {
      if (!player.dead) {
        player.dead = true;
        player.hp = 0;
        player.vx = 0;
        player.vy = 0;
        player.deathCause = msg.cause === 'burnout' ? 'burnout' : 'combat';
      }
      // Вместо таймера респавна показываем то же меню поражения, что и с ботами.
      if (typeof window.showMpDeath === 'function') {
        window.showMpDeath(killer, msg.cause);
      }
    }

    const vol = isSelf ? 1 : spatialVolume(v.x, v.y);
    if (msg.cause === 'burnout') {
      playBurnoutSound(isSelf, vol, false);
    } else {
      playKillSound(isSelf, !!(msg.k && msg.k.i === S.id), vol, false);
    }
  }

  // ===== Кадр мультиплеера =====
  function frame(dt, time) {
    if (!S.active || !player) return;

    for (const z of zones) z.update(dt);
    for (const h of heals) {
      h.pulse += dt * 2.5;
      if (h.timer > 0) h.timer = Math.max(0, h.timer - dt);
    }

    let inp;
    if (player.dead) {
      inp = { x: 0, y: 0, dash: false };
    } else {
      inp = readLocalInput();
      player.update(dt, zones, heals, inp);
    }

    // Ввод уходит 25 раз в секунду, а нажатие рывка — сразу.
    const dashEdge = inp.dash && !S.lastDashSent;
    if (time - S.lastInputAt >= INPUT_INTERVAL || dashEdge) {
      S.lastInputAt = time;
      S.lastDashSent = inp.dash;
      send({
        t: 'input',
        mx: Math.round(inp.x * 100) / 100,
        my: Math.round(inp.y * 100) / 100,
        dash: !!inp.dash
      });
    }

    // Чужие фишки плавно догоняют позицию из последнего снимка сервера.
    for (const rp of S.remotes.values()) {
      const k = Math.min(1, dt * 14);
      rp.x += (rp.tx - rp.x) * k;
      rp.y += (rp.ty - rp.y) * k;
      rp.temp += (rp.ttemp - rp.temp) * Math.min(1, dt * 10);
      rp.bobPhase += dt * 3;
      const tvx = (rp.tx - rp.x) * 0.15;
      const tvy = (rp.ty - rp.y) * 0.15;
      rp.tiltX += (tvx - rp.tiltX) * Math.min(1, dt * 8);
      rp.tiltY += (tvy - rp.tiltY) * Math.min(1, dt * 8);
      if (rp.invuln > 0) rp.invuln -= dt;
      if (rp.hitAnim > 0) rp.hitAnim -= dt * 4;
    }

    updateEffects(dt);
    render();
    frameCounter++;
    if (!MOBILE && frameCounter % MINIMAP_EVERY === 0) renderMinimap();
    updateHUD(dt);
  }

  function onLanguageChanged() {
    if (S.statusMode) showStatus(S.statusMode);
    if (S.active) {
      S.onlineShown = -1;
      setBadge(players.length);
    }
  }

  // Если вкладка скрыта, фишка игрока останавливается.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && S.active) sendNeutralInput();
  });

  window.Multiplayer = {
    start,
    disconnect,
    retry,
    respawn,
    frame,
    sendNeutralInput,
    onLanguageChanged,
    regions: REGIONS.map(r => ({ id: r.id, key: r.key, url: r.url, available: !!r.url })),
    urlFor: regionId => serverUrl(regionId || 'eu'),
    get active() { return S.active; },
    get id() { return S.id; },
    get region() { return S.region; },
    get room() { return S.room; }
  };
})();
