// ===== Основная игра Burnout.io =====
// Порядок загрузки: snow.js, yandex.js, mobile.js, game.js

// ===== Константы =====
const IS_TOUCH = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
  ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

const MOBILE = IS_TOUCH || window.innerWidth < 900;

const BOT_COUNT = MOBILE ? 14 : 20;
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
const BOT_MOVE_SPEED = 2.4;
const ZONE_RADIUS = 160;
const ZONE_MIN_DIST = 600;
const RESPAWN_INVULN = 1.5;
const TEMP_DIFF_FOR_FIGHT = 10;
const BOT_AGGRESSION = 0.3;
// Часть ботов не ищет охлаждение вовремя, поэтому сгорает сама.
const BOT_RECKLESS_CHANCE = 0.25;
const BOT_START_TEMP_MAX = 15;
const MIN_TEMP_DIFF_FOR_DMG = 1;

const HEAL_RADIUS = 12;
const HEAL_PERCENT = 0.25;
const HEAL_RESPAWN_TIME = 5.5;
const HEAL_RESPAWN_MIN_DIST = 180;
const HEAL_RESPAWN_MAX_DIST = 650;

const INITIAL_WORLD_RADIUS = 9000;
const INITIAL_ZONES = MOBILE ? 80 : 120;
const INITIAL_HEALS = MOBILE ? 170 : 300;
const STREAM_RADIUS = 4200;
const EXTRA_SPAWN_RADIUS = 2600;

const MINIMAP_SIZE = 180;
const MINIMAP_RANGE = 2200;
const MINIMAP_EVERY = MOBILE ? 3 : 2; // как часто перерисовывать мини-карту (в кадрах)

// Лимит частиц: на телефоне их меньше, чтобы не терять кадры.
const MAX_PARTICLES = MOBILE ? 220 : 420;

const PLAYER_COLORS = [
  '#00e5ff', '#ff2e63', '#ffd600', '#a855f7',
  '#00e676', '#ff7a00', '#ff4fd8', '#b4ff2e', '#3d5afe'
];

const BOT_COLORS = [
  '#ff3355', '#ffb000', '#33ff99', '#33aaff', '#7a7aff',
  '#ff6644', '#ffff33', '#88ffcc', '#55e0ff', '#b366ff',
  '#ff9966', '#e066ff', '#ffbb33', '#00ffd5', '#ff66cc'
];

// Косметика для головы.
const HEAD_ITEMS = [
  'none', 'hat', 'glasses', 'crown', 'halo', 'ears', 'horns', 'antenna', 'spikes',
  'santa', 'antlers', 'icecrown'
];
const HEAD_POOL = [
  'none', 'none', 'hat', 'glasses', 'crown', 'halo', 'ears', 'horns',
  'antenna', 'spikes', 'santa', 'antlers', 'icecrown'
];
// Ключи переводов для косметики головы: js/i18n.js.
const HEAD_LABEL_KEYS = {
  none: 'accNone',
  hat: 'accHat',
  glasses: 'accGlasses',
  crown: 'accCrown',
  halo: 'accHalo',
  ears: 'accEars',
  horns: 'accHorns',
  antenna: 'accAntenna',
  spikes: 'accSpikes',
  santa: 'accSanta',
  antlers: 'accAntlers',
  icecrown: 'accIceCrown'
};

// Шлейфы: стиль, цвета, размер и форма частиц.
const TRAILS = ['none', 'spark', 'snow', 'fire', 'ice', 'garland'];
const TRAIL_POOL = ['none', 'none', 'spark', 'snow', 'fire', 'ice', 'garland'];
const TRAIL_LABEL_KEYS = {
  none: 'trailNone',
  spark: 'trailSpark',
  snow: 'trailSnow',
  fire: 'trailFire',
  ice: 'trailIce',
  garland: 'trailGarland'
};
// Эффекты рывка: вспышка частиц в момент рывка.
const DASHES = ['none', 'smoke', 'flame', 'sparkle', 'frost'];
const DASH_POOL = ['none', 'none', 'smoke', 'flame', 'sparkle', 'frost'];
const DASH_LABEL_KEYS = {
  none: 'dashNone',
  smoke: 'dashSmoke',
  flame: 'dashFlame',
  sparkle: 'dashSparkle',
  frost: 'dashFrost'
};
// Иконки карточек косметики.
const COS_ICONS = {
  none: '✕',
  hat: '🎩',
  glasses: '🕶️',
  crown: '👑',
  halo: '😇',
  ears: '🐱',
  horns: '😈',
  antenna: '📡',
  // Шипы: звёздочка-воротник из треугольников (как у аксессуара).
  spikes: '<svg class="cos-ico-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.2l2.1 4.5 3.3-2.9-.6 4.4 4.5-.6-2.9 3.3L23 12l-4.6 2.1 2.9 3.3-4.5-.6.6 4.4-3.3-2.9L12 22.8l-2.1-4.5-3.3 2.9.6-4.4-4.5.6 2.9-3.3L1 12l4.6-2.1L2.7 6.6l4.5.6-.6-4.4 3.3 2.9z" fill="#e9f4ff" stroke="#8fa6c4" stroke-width="1" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.3" fill="#8fa6c4"/></svg>',
  santa: '🎅',
  antlers: '🦌',
  icecrown: '🧊',
  spark: '✨',
  snow: '❄️',
  fire: '🔥',
  ice: '🧊',
  garland: '🎄',
  smoke: '💨',
  flame: '🔥',
  sparkle: '✨',
  frost: '❄️'
};

function cosItemHTML(item, label) {
  const icon = COS_ICONS[item] || '•';
  return '<span class="cos-ico" aria-hidden="true">' + icon + '</span>' +
    '<span class="cos-ico-label">' + label + '</span>';
}

const DASH_STYLES = {
  smoke: { colors: ['150, 150, 170', '110, 110, 135', '190, 190, 210'], r: [4, 9], count: 9, speed: 1.1, life: 0.55, shape: 'circle' },
  flame: { colors: ['255, 140, 50', '255, 90, 30', '255, 210, 90'], r: [2, 6], count: 14, speed: 2.4, life: 0.45, shape: 'circle' },
  sparkle: { colors: ['255, 240, 150', '255, 255, 255', '150, 220, 255'], r: [1.5, 4], count: 12, speed: 2.8, life: 0.55, shape: 'diamond' },
  frost: { colors: ['180, 235, 255', '120, 200, 255', '255, 255, 255'], r: [2, 5], count: 12, speed: 2.2, life: 0.65, shape: 'flake' }
};
const TRAIL_STYLES = {
  spark: { colors: ['255, 235, 120', '255, 200, 60'], r: [2, 4.5], life: 0.5, shape: 'circle' },
  snow: { colors: ['235, 245, 255', '255, 255, 255', '190, 225, 255'], r: [1.8, 4], life: 0.8, shape: 'flake' },
  fire: { colors: ['255, 130, 40', '255, 90, 30', '255, 200, 70'], r: [2.5, 5.5], life: 0.45, shape: 'circle' },
  ice: { colors: ['130, 220, 255', '200, 240, 255', '90, 190, 255'], r: [2.2, 4.6], life: 0.7, shape: 'diamond' },
  garland: { colors: ['255, 90, 90', '255, 210, 80', '90, 230, 140', '100, 190, 255', '230, 130, 255'], r: [2, 4], life: 0.65, shape: 'circle' }
};

const DEFAULT_SETTINGS = {
  lang: 'en',
  controls: IS_TOUCH ? 'joystick' : 'mouse',
  fullscreen: false,
  volClick: 0.7,
  volDash: 0.8,
  volCollision: 0.7,
  volKill: 0.85,
  volBurnout: 0.8,
  botSounds: true,
  collisions: true,
  deaths: true,
  dmgNumbers: true,
  grid: true,
  bob: true,
  color: PLAYER_COLORS[0],
  head: 'none',
  trail: 'none',
  dash: 'none'
};

// ===== Утилиты =====
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Math.hypot медленнее обычного корня, а вызывается очень часто.
const dist = (x1, y1, x2, y2) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
};
// Квадрат расстояния: без корня там, где хватает сравнения.
const dist2 = (x1, y1, x2, y2) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
};
const fmtTime = (s) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
};

function hexToRgbStr(hex) {
  if (!hex || !hex.startsWith('#')) return '255, 255, 255';
  return `${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}`;
}

// Цвет с прозрачностью в виде строки. Строка кэшируется: в кадре сотни
// частиц, и создавать «rgba(...)» заново для каждой — лишняя работа.
const rgbaCache = new Map();
function rgbaCached(rgb, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const bucket = Math.round(a * 20);
  if (bucket <= 0) return `rgba(${rgb}, 0)`;
  const key = rgb + '|' + bucket;
  let s = rgbaCache.get(key);
  if (!s) {
    s = `rgba(${rgb}, ${(bucket / 20).toFixed(2)})`;
    if (rgbaCache.size > 600) rgbaCache.clear();
    rgbaCache.set(key, s);
  }
  return s;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// ===== Настройки =====
let settings = { ...DEFAULT_SETTINGS };
let settingsOpenedFrom = 'menu';

// На телефоне доступны только сенсорные способы: джойстик или касание.
const CONTROL_OPTIONS_TOUCH = [
  { value: 'joystick', key: 'ctrlJoystick' },
  { value: 'tap', key: 'ctrlTap' }
];
const CONTROL_OPTIONS_DESKTOP = [
  { value: 'mouse', key: 'ctrlMouse' },
  { value: 'keyboard', key: 'ctrlKeyboard' }
];

function initControlSelect() {
  const select = document.getElementById('controlSelect');
  if (!select) return;
  const list = IS_TOUCH ? CONTROL_OPTIONS_TOUCH : CONTROL_OPTIONS_DESKTOP;
  select.innerHTML = list.map(o => `<option value="${o.value}">${t(o.key)}</option>`).join('');
  select.value = settings.controls;
}

function initLangSelect() {
  const select = document.getElementById('langSelect');
  if (!select || !window.I18N) return;
  select.innerHTML = I18N.languages
    .map(l => `<option value="${l.code}">${l.label}</option>`)
    .join('');
  select.value = settings.lang;
}

function normalizeControls() {
  const allowed = IS_TOUCH ? ['joystick', 'tap'] : ['mouse', 'keyboard'];
  if (allowed.indexOf(settings.controls) === -1) {
    settings.controls = allowed[0];
  }
}

// ===== Полноэкранный режим (в настройках на телефоне) =====
// Доступен не во всех браузерах: на iPhone Safari его нет, поэтому строку прячем.
function fullscreenSupported() {
  const root = document.documentElement;
  return !!(root.requestFullscreen || root.webkitRequestFullscreen) &&
    !!(document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen);
}

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function lockLandscapeInFullscreen() {
  try {
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
      const p = screen.orientation.lock('landscape');
      if (p && p.catch) p.catch(() => {});
    }
  } catch (e) {}
}

function enterFullscreen() {
  if (!fullscreenSupported() || isFullscreen()) return;
  const root = document.documentElement;
  const req = root.requestFullscreen || root.webkitRequestFullscreen;
  try {
    const p = req.call(root);
    if (p && typeof p.then === 'function') {
      p.then(lockLandscapeInFullscreen).catch(() => syncFullscreenUI());
    } else {
      setTimeout(lockLandscapeInFullscreen, 100);
    }
  } catch (e) {
    syncFullscreenUI();
  }
}

function exitFullscreen() {
  if (!isFullscreen()) return;
  const exit = document.exitFullscreen || document.webkitExitFullscreen || document.webkitCancelFullScreen;
  if (!exit) return;
  try {
    const p = exit.call(document);
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}

function syncFullscreenUI() {
  settings.fullscreen = isFullscreen();
  const toggle = document.getElementById('toggleFullscreen');
  if (toggle) toggle.classList.toggle('on', settings.fullscreen);
}

// Вызывается по нажатию на переключатель в настройках.
function toggleFullscreen() {
  if (isFullscreen()) {
    exitFullscreen();
  } else {
    enterFullscreen();
  }
}

// Android-приложение (Cordova) грузит игру с https://localhost.
// Там окно и так полноэкранное, переключатель в настройках не нужен.
function inAndroidApp() {
  return typeof window.cordova !== 'undefined' ||
    (location.protocol === 'https:' && location.hostname === 'localhost');
}

function initFullscreenSetting() {
  const row = document.getElementById('fullscreenRow');
  if (row) row.hidden = !(IS_TOUCH && fullscreenSupported()) || inAndroidApp();
  const evt = 'onfullscreenchange' in document ? 'fullscreenchange' : 'webkitfullscreenchange';
  document.addEventListener(evt, () => {
    syncFullscreenUI();
    saveSettings();
  });
  // Если игрок включил полный экран раньше, включаем его снова при первом касании.
  // Браузер разрешает это только после действия пользователя.
  if (IS_TOUCH && settings.fullscreen && fullscreenSupported() && !inAndroidApp()) {
    window.addEventListener('pointerdown', () => {
      if (settings.fullscreen && !isFullscreen()) enterFullscreen();
    }, { once: true });
  }
}

// Короткая обёртка над словарём. Если i18n.js нет, вернётся ключ.
function t(key, vars) {
  return window.I18N ? I18N.t(key, vars) : key;
}

// Применяет объект настроек (из localStorage или из облака Яндекс Игр)
// и проверяет, что все значения допустимы.
function normalizeSettings(parsed) {
  let parsedLegacyAccessory = null;
  if (parsed && typeof parsed === 'object') {
    settings = { ...DEFAULT_SETTINGS, ...parsed };
    parsedLegacyAccessory = parsed.accessory || null;
    if (IS_TOUCH && ['mouse', 'keyboard', 'touch'].indexOf(parsed.controls) !== -1) {
      settings.controls = 'joystick';
    }
    if (parsed.sound === false) {
      settings.volClick = 0;
      settings.volDash = 0;
      settings.volCollision = 0;
      settings.volKill = 0;
      settings.volBurnout = 0;
    }
  } else {
    settings = { ...DEFAULT_SETTINGS };
  }
  normalizeControls();
  if (settings.lang !== 'ru' && settings.lang !== 'en') settings.lang = DEFAULT_SETTINGS.lang;
  // Старые настройки хранили аксессуар в accessory. Переносим его.
  if (parsedLegacyAccessory) {
    if (parsedLegacyAccessory === 'trail') {
      settings.head = 'none';
      settings.trail = 'spark';
    } else {
      settings.head = parsedLegacyAccessory;
    }
    delete settings.accessory;
  }
  if (PLAYER_COLORS.indexOf(settings.color) === -1) settings.color = PLAYER_COLORS[0];
  if (HEAD_ITEMS.indexOf(settings.head) === -1) settings.head = 'none';
  if (TRAILS.indexOf(settings.trail) === -1) settings.trail = 'none';
  if (DASHES.indexOf(settings.dash) === -1) settings.dash = 'none';
}

function readStoredSettings() {
  try {
    const raw = localStorage.getItem('burnout_settings');
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  // Запасной вариант — cookie: localStorage может быть запрещён в рамке игры.
  try {
    const m = document.cookie.match(/(?:^|; )burnout_settings=([^;]*)/);
    if (m) return JSON.parse(decodeURIComponent(m[1]));
  } catch (e) {}
  return null;
}

function loadSettings() {
  normalizeSettings(readStoredSettings());
}

function writeStoredSettings() {
  const json = JSON.stringify(settings);
  let saved = false;
  try {
    localStorage.setItem('burnout_settings', json);
    saved = true;
  } catch (e) {}
  if (!saved) {
    try {
      document.cookie = 'burnout_settings=' + encodeURIComponent(json) +
        '; max-age=31536000; path=/; SameSite=Lax';
    } catch (e) {}
  }
}

function saveSettings() {
  settings.updatedAt = Date.now();
  writeStoredSettings();
  // Запасное хранилище: облако площадки (профиль игрока в Яндекс Играх).
  // Нужно, если браузер запрещает localStorage внутри рамки игры или очищает его.
  Platform.savePlayerData({ settings });
}

// Настройки из облака Яндекс Игр: берём их, если локальных нет или они старше.
function applyCloudSettings(cloud) {
  if (!cloud || typeof cloud !== 'object') return;
  const local = readStoredSettings();
  const cloudAt = Number(cloud.updatedAt) || 0;
  const localAt = local ? (Number(local.updatedAt) || 0) : -1;
  if (local && cloudAt <= localAt) return;
  normalizeSettings(cloud);
  writeStoredSettings();
  initLangSelect();
  initControlSelect();
  if (window.I18N) I18N.setLang(settings.lang);
  applySettingsToUI();
}

function updateSliderUI(id, value) {
  const slider = document.getElementById(id);
  const label = document.getElementById(id + 'Val');
  const pct = Math.round(value * 100);
  if (slider) slider.value = pct;
  if (label) label.textContent = pct + '%';
}

function applySettingsToUI() {
  const controlSelect = document.getElementById('controlSelect');
  if (controlSelect) controlSelect.value = settings.controls;
  const langSelect = document.getElementById('langSelect');
  if (langSelect) langSelect.value = settings.lang;
  updateSliderUI('volClick', settings.volClick);
  updateSliderUI('volDash', settings.volDash);
  updateSliderUI('volCollision', settings.volCollision);
  updateSliderUI('volKill', settings.volKill);
  updateSliderUI('volBurnout', settings.volBurnout);

  document.getElementById('toggleBotSounds').classList.toggle('on', settings.botSounds);
  document.getElementById('toggleCollisions').classList.toggle('on', settings.collisions);
  document.getElementById('toggleDeaths').classList.toggle('on', settings.deaths);
  document.getElementById('toggleDamageNumbers').classList.toggle('on', settings.dmgNumbers);
  document.getElementById('toggleGrid').classList.toggle('on', settings.grid);
  document.getElementById('toggleBob').classList.toggle('on', settings.bob);
  const fullscreenToggle = document.getElementById('toggleFullscreen');
  if (fullscreenToggle) fullscreenToggle.classList.toggle('on', !!settings.fullscreen);

  document.querySelectorAll('.color-swatch').forEach(el => {
    el.classList.toggle('selected', el.dataset.color === settings.color);
  });

  document.querySelectorAll('.head-btn').forEach(el => {
    el.classList.toggle('selected', el.dataset.head === settings.head);
  });
  document.querySelectorAll('.trail-btn').forEach(el => {
    el.classList.toggle('selected', el.dataset.trail === settings.trail);
  });
  document.querySelectorAll('.dash-btn').forEach(el => {
    el.classList.toggle('selected', el.dataset.dash === settings.dash);
  });
}

// Косметика: вкладки — голова, шлейф и эффект рывка.
const COS_TABS = ['head', 'trail', 'dash'];
let currentCosTab = 'head';

function switchCosTab(tab) {
  const active = COS_TABS.indexOf(tab) === -1 ? 'head' : tab;
  currentCosTab = active;
  COS_TABS.forEach(kind => {
    const pane = document.getElementById('cosPane' + kind[0].toUpperCase() + kind.slice(1));
    if (pane) pane.hidden = kind !== active;
  });
  document.querySelectorAll('.cos-tab').forEach(el => {
    el.classList.toggle('selected', el.dataset.tab === active);
  });
  cosUpdatePreviewName();
  cosPreviewPulse();
}

function toggleSetting(el, key) {
  settings[key] = !settings[key];
  el.classList.toggle('on', settings[key]);
  saveSettings();
}

function resetSettings() {
  exitFullscreen();
  settings = { ...DEFAULT_SETTINGS };
  saveSettings();
  if (window.I18N) I18N.setLang(settings.lang);
  applySettingsToUI();
}

document.addEventListener('change', e => {
  if (e.target.id === 'controlSelect') {
    settings.controls = e.target.value;
    settings.controlsTouched = true;
    saveSettings();
  }
  if (e.target.id === 'langSelect') {
    settings.lang = e.target.value === 'en' ? 'en' : 'ru';
    saveSettings();
    if (window.I18N) I18N.setLang(settings.lang);
  }
});

const sliderIds = ['volClick', 'volDash', 'volCollision', 'volKill', 'volBurnout'];
sliderIds.forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', () => {
    const val = parseInt(el.value, 10) / 100;
    settings[id] = val;
    document.getElementById(id + 'Val').textContent = Math.round(val * 100) + '%';
    saveSettings();
  });
});

function initColorPicker() {
  const picker = document.getElementById('colorPicker');
  picker.innerHTML = '';
  PLAYER_COLORS.forEach(color => {
    const swatch = document.createElement('div');
    swatch.className = 'color-swatch';
    swatch.style.background = color;
    swatch.dataset.color = color;
    if (color === settings.color) swatch.classList.add('selected');
    swatch.onclick = () => {
      settings.color = color;
      saveSettings();
      applySettingsToUI();
    };
    picker.appendChild(swatch);
  });
}

// ===== Косметика: карусель-барабан =====
// Карточки расположены на вертикальном барабане. Их можно листать свайпом
// вверх-вниз, колесом мыши, стрелками на экране и клавиатуре или нажатием
// на соседнюю карточку. Центральная карточка становится выбранной.
const COS_KINDS = {
  head: { items: HEAD_ITEMS, labels: HEAD_LABEL_KEYS, cls: 'head-btn' },
  trail: { items: TRAILS, labels: TRAIL_LABEL_KEYS, cls: 'trail-btn' },
  dash: { items: DASHES, labels: DASH_LABEL_KEYS, cls: 'dash-btn' }
};
const COS_PICKERS = {};
let lastCosSoundAt = 0;

function cosPlaySound() {
  const now = performance.now();
  if (now - lastCosSoundAt < 70) return;
  lastCosSoundAt = now;
  playUiClickSound();
}

function setCosmeticValue(kind, item) {
  if (settings[kind] === item) return;
  settings[kind] = item;
  saveSettings();
  cosPlaySound();
}

function cosItemText(kind, item) {
  const conf = COS_KINDS[kind];
  return t(conf.labels[item]);
}

function cosUpdatePreviewName() {
  const el = document.getElementById('cosPreviewName');
  if (!el) return;
  const conf = COS_KINDS[currentCosTab];
  if (!conf) return;
  el.textContent = cosItemText(currentCosTab, settings[currentCosTab]);
}

function syncCosPicker(kind) {
  const picker = COS_PICKERS[kind];
  if (!picker) return;
  const cur = settings[kind];
  picker.conf.items.forEach(item => {
    const btn = picker.buttons[item];
    if (btn) btn.classList.toggle('selected', item === cur);
  });
}

function buildCosPicker(kind) {
  const conf = COS_KINDS[kind];
  const holder = document.getElementById(kind + 'Picker');
  if (!holder || !conf) return null;
  holder.innerHTML = '';
  const buttons = {};
  COS_PICKERS[kind] = { kind, conf, holder, buttons };
  conf.items.forEach(item => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cos-item ' + conf.cls;
    btn.dataset[kind] = item;
    btn.innerHTML = cosItemHTML(item, t(conf.labels[item]));
    btn.addEventListener('click', () => {
      if (settings[kind] === item) {
        cosPlaySound();
        return;
      }
      settings[kind] = item;
      saveSettings();
      cosPlaySound();
      syncCosPicker(kind);
      cosUpdatePreviewName();
      cosPreviewPulse();
    });
    holder.appendChild(btn);
    buttons[item] = btn;
  });
  syncCosPicker(kind);
  return COS_PICKERS[kind];
}

function cosStep(dir) {
  const kind = currentCosTab;
  const conf = COS_KINDS[kind];
  if (!conf) return;
  const items = conf.items;
  let idx = items.indexOf(settings[kind]);
  if (idx < 0) idx = 0;
  idx = (idx + dir + items.length) % items.length;
  const item = items[idx];
  if (settings[kind] === item) return;
  settings[kind] = item;
  saveSettings();
  cosPlaySound();
  syncCosPicker(kind);
  cosUpdatePreviewName();
  cosPreviewPulse();
}

// ===== Живое превью косметики =====
// Небольшой холст в окне косметики: фишка игрока в выбранном цвете
// показывает аксессуар, шлейф или вспышку рывка в движении.
const COS_PREV_MAX_PARTICLES = 120;
const cosPreview = {
  canvas: null,
  c: null,
  w: 0,
  h: 0,
  dpr: 1,
  bg: null,
  raf: 0,
  last: 0,
  t: 0,
  running: false,
  particles: [],
  dashAt: 0.6,
  dashDir: 1,
  pulse: 0
};

function cosPreviewPulse() { cosPreview.pulse = 1; }

function cosPreviewResize() {
  const cv = cosPreview.canvas;
  if (!cv) return false;
  const rect = cv.getBoundingClientRect();
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  if (w < 8 || h < 8) return false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (w === cosPreview.w && h === cosPreview.h && dpr === cosPreview.dpr) return true;
  cosPreview.w = w;
  cosPreview.h = h;
  cosPreview.dpr = dpr;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const c = cosPreview.c;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#1a2340');
  g.addColorStop(0.55, '#111526');
  g.addColorStop(1, '#0a0a14');
  cosPreview.bg = g;
  return true;
}

function cosPreviewParticle(color, x, y, vx, vy, r, life, shape) {
  if (cosPreview.particles.length >= COS_PREV_MAX_PARTICLES) return;
  cosPreview.particles.push({
    color, x, y, vx, vy, r, life, maxLife: life, shape: shape || 'circle'
  });
}

// Фишка превью рисуется теми же спрайтами, что и в игре.
function drawCosPreviewChip(x, y, r, color, head, glow) {
  const c = cosPreview.c;
  const mainCtx = ctx;
  ctx = c;
  try {
    c.beginPath();
    c.ellipse(x, y + r * 0.92 + 5, r * 1.05, r * 0.5, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fill();
    if (glow > 0) {
      const spr = getGlowSprite(Math.min(5, Math.max(1, Math.round(glow))));
      const gr = r + 10 + glow * 14;
      c.drawImage(spr, x - gr, y - gr, gr * 2, gr * 2);
    }
    const bodySpr = getBodySprite(color, 0, true);
    const bs = r / BODY_BASE_R;
    c.drawImage(bodySpr, x - (BODY_SPR / 2) * bs, y - (BODY_SPR / 2) * bs, BODY_SPR * bs, BODY_SPR * bs);
    if (head && head !== 'none') {
      const mainCtx2 = ctx;
      ctx = c;
      drawAccessory({ head, bobPhase: 0 }, x, y, r);
      ctx = mainCtx2;
    }
  } finally {
    ctx = mainCtx;
  }
}

function cosPreviewFrame(time) {
  if (!cosPreview.running) return;
  cosPreview.raf = requestAnimationFrame(cosPreviewFrame);
  if (!cosPreviewResize()) return;
  const dt = cosPreview.last ? Math.min((time - cosPreview.last) / 1000, 0.05) : 0.016;
  cosPreview.last = time;
  cosPreview.t += dt;
  if (cosPreview.pulse > 0) cosPreview.pulse = Math.max(0, cosPreview.pulse - dt * 2.2);

  const c = cosPreview.c;
  const w = cosPreview.w;
  const h = cosPreview.h;
  const tnow = cosPreview.t;
  const r = Math.max(13, Math.min(w, h) * 0.16);
  const cx = w / 2;
  const cy = h / 2 - (h > 150 ? 6 : 2);
  const kind = currentCosTab;

  c.fillStyle = cosPreview.bg || '#0d1020';
  c.fillRect(0, 0, w, h);

  // Мягкое кольцо вокруг фишки.
  c.beginPath();
  c.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  c.strokeStyle = 'rgba(78,205,196,0.18)';
  c.lineWidth = 1.5;
  c.stroke();
  if (cosPreview.pulse > 0) {
    c.beginPath();
    c.arc(cx, cy, r * (2.1 + (1 - cosPreview.pulse) * 1.3), 0, Math.PI * 2);
    c.strokeStyle = 'rgba(127,240,231,' + (cosPreview.pulse * 0.5).toFixed(2) + ')';
    c.lineWidth = 2;
    c.stroke();
  }

  let x = cx;
  let y = cy;
  let vx = 0;
  let vy = 0;
  let dashFlash = 0;
  const orbit = Math.min(w * 0.26, r * 3.2);

  if (kind === 'trail') {
    const a = tnow * 1.5;
    x = cx + Math.cos(a) * orbit;
    y = cy + Math.sin(a * 2) * r * 0.5;
    vx = -Math.sin(a) * orbit * 1.5;
    vy = Math.cos(a * 2) * r * 0.5 * 3;
  } else if (kind === 'dash') {
    if (tnow >= cosPreview.dashAt) {
      cosPreview.dashAt = tnow + 1.5;
      cosPreview.dashDir = Math.random() < 0.5 ? -1 : 1;
      const style = DASH_STYLES[settings.dash];
      if (style) {
        for (let i = 0; i < 16; i++) {
          const ang = Math.random() * Math.PI * 2;
          const sp = rand(style.speed * 18, style.speed * 52);
          cosPreviewParticle(
            style.colors[(Math.random() * style.colors.length) | 0],
            x + Math.cos(ang) * r * 0.4,
            y + Math.sin(ang) * r * 0.4,
            Math.cos(ang) * sp,
            Math.sin(ang) * sp,
            rand(style.r[0], style.r[1]) * 1.5,
            style.life * 1.3,
            style.shape
          );
        }
      }
    }
    const phase = tnow - (cosPreview.dashAt - 1.5);
    const lunge = Math.sin(Math.min(1, phase / 0.35) * Math.PI) * cosPreview.dashDir;
    x = cx + lunge * Math.min(w * 0.2, r * 2.6) + Math.sin(tnow * 1.2) * r * 0.3;
    y = cy + Math.sin(tnow * 2.2) * r * 0.25;
    dashFlash = Math.min(1, Math.max(0, 1 - phase / 0.5));
  } else {
    const sway = Math.min(w * 0.14, r * 2);
    x = cx + Math.sin(tnow * 1.1) * sway;
    y = cy + Math.sin(tnow * 2.2) * r * 0.28;
    vx = Math.cos(tnow * 1.1) * sway * 1.1;
    vy = Math.cos(tnow * 2.2) * r * 0.28 * 2.2;
  }

  // Шлейф: частицы появляются за движущейся фишкой.
  if (kind === 'trail' && settings.trail !== 'none') {
    const style = TRAIL_STYLES[settings.trail];
    if (style) {
      const sp0 = Math.hypot(vx, vy) || 1;
      const bx = x - (vx / sp0) * r * 1.05;
      const by = y - (vy / sp0) * r * 1.05;
      for (let k = 0; k < 2; k++) {
        cosPreviewParticle(
          style.colors[(Math.random() * style.colors.length) | 0],
          bx + rand(-r * 0.25, r * 0.25),
          by + rand(-r * 0.25, r * 0.25),
          (Math.random() - 0.5) * 24,
          (Math.random() - 0.5) * 24 - 6,
          rand(style.r[0], style.r[1]) * 1.5,
          style.life * 1.2,
          style.shape
        );
      }
    }
  }

  for (let i = cosPreview.particles.length - 1; i >= 0; i--) {
    const p = cosPreview.particles[i];
    p.life -= dt;
    if (p.life <= 0) { cosPreview.particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }

  // Частицы под фишкой, затем сама фишка с аксессуаром.
  for (const p of cosPreview.particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    const pr = p.r * alpha;
    c.fillStyle = rgbaCached(p.color, alpha);
    if (p.shape === 'flake') {
      c.strokeStyle = rgbaCached(p.color, alpha);
      c.lineWidth = Math.max(1, pr * 0.4);
      c.beginPath();
      for (let a = 0; a < 3; a++) {
        const ang = (a / 3) * Math.PI;
        c.moveTo(p.x - Math.cos(ang) * pr, p.y - Math.sin(ang) * pr);
        c.lineTo(p.x + Math.cos(ang) * pr, p.y + Math.sin(ang) * pr);
      }
      c.stroke();
    } else if (p.shape === 'diamond') {
      const d = pr * 1.4142;
      c.beginPath();
      c.moveTo(p.x, p.y - d);
      c.lineTo(p.x + d, p.y);
      c.lineTo(p.x, p.y + d);
      c.lineTo(p.x - d, p.y);
      c.closePath();
      c.fill();
    } else {
      c.beginPath();
      c.arc(p.x, p.y, pr, 0, Math.PI * 2);
      c.fill();
    }
  }

  drawCosPreviewChip(x, y, r, settings.color, settings.head, dashFlash > 0 ? 1 + dashFlash * 3 : 0);
}

function startCosPreview() {
  if (!cosPreview.canvas) {
    cosPreview.canvas = document.getElementById('cosPreview');
    if (cosPreview.canvas) cosPreview.c = cosPreview.canvas.getContext('2d');
  }
  if (!cosPreview.canvas || !cosPreview.c) return;
  cosPreview.t = 0;
  cosPreview.last = 0;
  cosPreview.dashAt = 0.6;
  cosPreview.dashDir = 1;
  cosPreview.pulse = 0;
  cosPreview.particles.length = 0;
  cosPreview.w = 0;
  cosPreview.h = 0;
  cosPreviewResize();
  if (cosPreview.running) return;
  cosPreview.running = true;
  cosPreview.raf = requestAnimationFrame(cosPreviewFrame);
}

function stopCosPreview() {
  cosPreview.running = false;
  if (cosPreview.raf) cancelAnimationFrame(cosPreview.raf);
  cosPreview.raf = 0;
}

function initCosmeticsPickers() {
  COS_TABS.forEach(kind => buildCosPicker(kind));
  switchCosTab(currentCosTab);
  cosUpdatePreviewName();
}

// ===== Аудио =====
let audioCtx = null;
let audioMaster = null;
let noiseBuffer = null;
let lastBotDashSound = 0;

function initAudio() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    audioCtx = new AudioCtx();

    audioMaster = audioCtx.createGain();
    audioMaster.gain.value = 1;
    audioMaster.connect(audioCtx.destination);

    const bufferSize = Math.floor(audioCtx.sampleRate * 1.5);
    noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function muteAudio() {
  try {
    if (audioMaster) audioMaster.gain.value = 0;
    if (audioCtx && audioCtx.state === 'running') audioCtx.suspend();
  } catch (e) {}
}

function unmuteAudio() {
  try {
    if (audioMaster) audioMaster.gain.value = 1;
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  } catch (e) {}
}

window.addEventListener('pointerdown', initAudio);
window.addEventListener('keydown', initAudio);

function spatialVolume(x, y, maxDist = 1600) {
  if (!player || player.dead) return 0;
  return clamp(1 - dist(x, y, player.x, player.y) / maxDist, 0, 1);
}

function playDashSound(isPlayer = false, volume = 1, isBot = false) {
  if (!audioCtx || !audioMaster || volume <= 0.01) return;
  if (isBot && !settings.botSounds) return;
  if (settings.volDash <= 0.01) return;
  const now = audioCtx.currentTime;
  const vol = (isPlayer ? 0.24 : 0.15) * settings.volDash * volume;

  const master = audioCtx.createGain();
  master.gain.setValueAtTime(vol, now);
  master.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  master.connect(audioMaster);

  const osc = audioCtx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.13);
  osc.connect(master);
  osc.start(now);
  osc.stop(now + 0.16);

  if (noiseBuffer) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(2000, now + 0.12);
    filter.Q.value = 1.2;
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.55 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(audioMaster);
    noise.start(now);
    noise.stop(now + 0.15);
  }
}

function playCollisionSound(intensity = 0.6, isHot = true, volume = 1, isBot = false) {
  if (!audioCtx || !audioMaster || volume <= 0.01) return;
  if (isBot && !settings.botSounds) return;
  if (settings.volCollision <= 0.01) return;

  const now = audioCtx.currentTime;
  const vol = Math.min(0.35, 0.18 * intensity * volume * settings.volCollision);

  const master = audioCtx.createGain();
  master.gain.setValueAtTime(vol, now);
  master.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  master.connect(audioMaster);

  const osc = audioCtx.createOscillator();
  osc.type = isHot ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(isHot ? 190 : 140, now);
  osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
  osc.connect(master);
  osc.start(now);
  osc.stop(now + 0.14);

  if (noiseBuffer) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isHot ? 1300 : 800, now);
    filter.Q.value = 1.2;
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(vol * 0.8, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(audioMaster);
    noise.start(now);
    noise.stop(now + 0.1);
  }
}

function playKillSound(victimIsPlayer = false, killerIsPlayer = false, volume = 1, isBot = false) {
  if (!audioCtx || !audioMaster || volume <= 0.01) return;
  if (isBot && !settings.botSounds) return;
  if (settings.volKill <= 0.01) return;

  const now = audioCtx.currentTime;
  const vol = (victimIsPlayer ? 1.2 : (killerIsPlayer ? 1.0 : 0.65)) * volume * settings.volKill;

  const master = audioCtx.createGain();
  master.gain.setValueAtTime(0.3 * vol, now);
  master.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
  master.connect(audioMaster);

  const osc = audioCtx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(victimIsPlayer ? 420 : 680, now);
  osc.frequency.exponentialRampToValueAtTime(victimIsPlayer ? 60 : 110, now + 0.3);
  osc.connect(master);
  osc.start(now);
  osc.stop(now + 0.35);

  if (noiseBuffer) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2500, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.3);
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.25 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(audioMaster);
    noise.start(now);
    noise.stop(now + 0.32);
  }
}

function playBurnoutSound(victimIsPlayer = false, volume = 1, isBot = false) {
  if (!audioCtx || !audioMaster || volume <= 0.01) return;
  if (isBot && !settings.botSounds) return;
  if (settings.volBurnout <= 0.01) return;

  const now = audioCtx.currentTime;
  const vol = (victimIsPlayer ? 1.3 : 0.75) * volume * settings.volBurnout;

  if (noiseBuffer) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3500, now);
    filter.frequency.exponentialRampToValueAtTime(400, now + 0.55);
    filter.Q.value = 2.0;
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.4 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(audioMaster);
    noise.start(now);
    noise.stop(now + 0.65);
  }

  const osc = audioCtx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(45, now + 0.45);
  const oGain = audioCtx.createGain();
  oGain.gain.setValueAtTime(0.22 * vol, now);
  oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  osc.connect(oGain);
  oGain.connect(audioMaster);
  osc.start(now);
  osc.stop(now + 0.52);
}

// Короткий звук нажатия кнопок меню и переключателей.
function playUiClickSound() {
  if (!audioCtx || !audioMaster) return;
  if (settings.volClick <= 0.01) return;
  const now = audioCtx.currentTime;
  const vol = 0.2 * settings.volClick;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(vol, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
  osc.connect(gain);
  gain.connect(audioMaster);
  osc.start(now);
  osc.stop(now + 0.09);

  const osc2 = audioCtx.createOscillator();
  const gain2 = audioCtx.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(1320, now);
  gain2.gain.setValueAtTime(vol * 0.35, now);
  gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  osc2.connect(gain2);
  gain2.connect(audioMaster);
  osc2.start(now);
  osc2.stop(now + 0.05);
}

// Один обработчик на все кнопки интерфейса: звук играет до их действия.
let lastUiClickAt = 0;
document.addEventListener('click', e => {
  const target = e.target;
  if (!target || !target.closest) return;
  const el = target.closest('button, .color-swatch, .settings-icon, #ingameSettingsIcon, .toggle, .cos-item, select, input[type="range"]');
  if (!el || el.id === 'dashBtn') return;
  // У карусели свой звук: он играет только при смене выбранной карточки.
  if (el.closest && el.closest('.cos-grid')) return;
  const now = performance.now();
  if (now - lastUiClickAt < 50) return;
  lastUiClickAt = now;
  initAudio();
  playUiClickSound();
}, true);

// ===== Имена ботов =====

const NAME_SYLLABLES_START = [
  'ka', 'zo', 've', 'mi', 'ra', 'te', 'lu', 'no', 'si', 'da', 'fe', 'gu', 'hi', 'jo',
  'ko', 'le', 'mo', 'na', 'pe', 'qi', 'ru', 'sa', 'tu', 'vi', 'wa', 'xe', 'ya', 'ze',
  'bru', 'dri', 'gra', 'kro', 'pra', 'ski', 'sne', 'tra', 'vla'
];
const NAME_SYLLABLES_END = [
  'x', 'r', 'n', 's', 'k', 'l', 't', 'z', 'm', 'v', 'p', 'd',
  'on', 'er', 'ix', 'ar', 'ex', 'or', 'us', 'is', 'an', 'en', 'ik', 'ok'
];

function generateRandomName(usedNames) {
  let name;
  let attempts = 0;
  do {
    const s1 = NAME_SYLLABLES_START[Math.floor(Math.random() * NAME_SYLLABLES_START.length)];
    const s2 = NAME_SYLLABLES_END[Math.floor(Math.random() * NAME_SYLLABLES_END.length)];
    let base = s1 + s2;
    if (Math.random() < 0.4) {
      base += NAME_SYLLABLES_END[Math.floor(Math.random() * NAME_SYLLABLES_END.length)];
    }
    base = base.charAt(0).toUpperCase() + base.slice(1);

    const roll = Math.random();
    if (roll < 0.5) {
      name = base;
    } else if (roll < 0.8) {
      name = base + Math.floor(rand(10, 999));
    } else {
      const extra = NAME_SYLLABLES_START[Math.floor(Math.random() * NAME_SYLLABLES_START.length)];
      name = base + '_' + extra;
    }
    attempts++;
  } while (usedNames.has(name) && attempts < 40);
  usedNames.add(name);
  return name;
}

// ===== Canvas =====
const canvas = document.getElementById('canvas');
// alpha: false — холст всегда залит фоном целиком, так браузеру проще его выводить.
let ctx = canvas.getContext('2d', { alpha: false });
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');
let W = window.innerWidth;
let H = window.innerHeight;
let DPR = 1;
// Итоговый масштаб канваса: DPR * qualityScale. qualityScale снижается сам,
// если телефон не успевает рисовать кадры.
let PIXEL_RATIO = 1;
const qualityScale = 1;

function viewportSize() {
  // visualViewport точнее: он не учитывает панели браузера и рамки Яндекс Игр.
  const vv = window.visualViewport;
  const w = vv && vv.width ? vv.width : window.innerWidth;
  const h = vv && vv.height ? vv.height : window.innerHeight;
  return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
}

function resize() {
  const maxDpr = IS_TOUCH ? 1.5 : 2;
  const newDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const vp = viewportSize();
  const newPr = newDpr * qualityScale;
  // Если размер и масштаб не изменились, не трогаем канвас: пересоздание
  // холста каждый кадр (из-за частых resize на Android) сильно ломает плавность.
  if (vp.w === W && vp.h === H && newDpr === DPR && newPr === PIXEL_RATIO) return;
  DPR = newDpr;
  W = vp.w;
  H = vp.h;
  PIXEL_RATIO = newPr;
  canvas.width = Math.round(W * PIXEL_RATIO);
  canvas.height = Math.round(H * PIXEL_RATIO);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(PIXEL_RATIO, 0, 0, PIXEL_RATIO, 0, 0);

  minimapCanvas.width = Math.round(MINIMAP_SIZE * DPR);
  minimapCanvas.height = Math.round(MINIMAP_SIZE * DPR);
  minimapCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 150));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();

// ===== Мышь и клавиатура =====
const mouse = { x: W / 2, y: H / 2 };

canvas.addEventListener('mousemove', e => {
  if (e.pointerType === 'touch') return;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

const keys = {};

function isTypingTarget(el) {
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

window.addEventListener('keydown', e => {
  const inNick = document.activeElement === document.getElementById('nickInput');
  if (e.code === 'Space' && !inNick) e.preventDefault();
  if (isTypingTarget(document.activeElement) && e.code !== 'Escape') return;

  keys[e.code] = true;

  const resultOpen = document.getElementById('resultModal').classList.contains('show');
  const rulesOpen = document.getElementById('rulesModal').classList.contains('show');
  const settingsOpenNow = document.getElementById('settingsModal').classList.contains('show');
  const cosmeticsOpenNow = document.getElementById('cosmeticsModal').classList.contains('show');
  const mpRegionOpenNow = document.getElementById('mpRegionModal').classList.contains('show');

  if (mpRegionOpenNow) {
    if (e.code === 'Escape') {
      e.preventDefault();
      closeMpRegionModal();
      return;
    }
  }

  if (cosmeticsOpenNow) {
    if (e.code === 'Escape') {
      e.preventDefault();
      closeCosmetics();
      return;
    }
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      cosStep((e.code === 'ArrowUp' || e.code === 'ArrowLeft') ? -1 : 1);
      return;
    }
  }

  // Enter работает только в окне поражения. В остальных местах — только Esc.
  if (rulesOpen) {
    if (e.code === 'Escape') {
      e.preventDefault();
      closeRules();
      return;
    }
  }

  if (settingsOpenNow) {
    // Esc — закрыть настройки и вернуться туда, откуда их открыли.
    if (e.code === 'Escape') {
      e.preventDefault();
      closeSettings();
      return;
    }
  }

  if (resultOpen) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      onRestartFromResult();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      exitToMainMenu();
      return;
    }
  }

  if (e.code === 'Escape' && running && !gameEnded) {
    const pauseOpen = document.getElementById('pauseModal').classList.contains('show');
    if (pauseOpen) {
      closePauseMenu();
    } else {
      openPauseMenu();
    }
  }
});

window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});

// ===== Ввод с сенсора (joystick / drag по экрану) =====
function touchMoveVector() {
  if (typeof getTouchMove === 'function') return getTouchMove();
  return { x: 0, y: 0, active: false };
}

function dashPressed() {
  const requested = typeof consumeDashRequest === 'function' && consumeDashRequest();
  return !!keys['Space'] || !!requested;
}

// Ввод игрока одним объектом. Нужен мультиплееру: тот же ввод идёт на сервер.
function readLocalInput() {
  let moveX = 0, moveY = 0;
  if (settings.controls === 'keyboard') {
    let kx = 0, ky = 0;
    if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) ky += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      moveX = kx / len;
      moveY = ky / len;
    }
  } else if (settings.controls === 'joystick' || settings.controls === 'tap') {
    const t = touchMoveVector();
    if (t.active) { moveX = t.x; moveY = t.y; }
  } else {
    const dx = mouse.x - W / 2;
    const dy = mouse.y - H / 2;
    const d = Math.hypot(dx, dy);
    if (d > 3) { moveX = dx / d; moveY = dy / d; }
  }
  const edge = typeof consumeDashRequest === 'function' && consumeDashRequest();
  return { x: moveX, y: moveY, dash: !!keys['Space'] || !!edge };
}

// ===== Эффекты =====
let particles = [];
let rings = [];
let flashes = [];
let debris = [];
let dmgNumbers = [];

function spawnCollisionEffect(x, y, tempDiff) {
  if (!settings.collisions) return;
  const intensity = clamp(Math.abs(tempDiff) / 40, 0.4, 1.3);
  rings.push({
    x, y, r: 10, maxR: 55 + intensity * 25,
    life: 0.35, maxLife: 0.35,
    color: tempDiff > 0 ? '255, 180, 80' : '180, 220, 255',
    lineWidth: 3 + intensity * 2
  });
  flashes.push({
    x, y, r: 18 + intensity * 12,
    life: 0.15, maxLife: 0.15,
    color: tempDiff > 0 ? '255, 140, 50' : '150, 210, 255'
  });
  const sparkCount = Math.floor(5 + intensity * 8);
  for (let i = 0; i < sparkCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = rand(80, 260) * intensity;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: rand(2, 4.5),
      life: rand(0.25, 0.55),
      maxLife: 0.55,
      color: tempDiff > 0 ? `255, ${Math.floor(rand(120, 200))}, 50` : `160, 220, 255`
    });
  }
}

function spawnDeathEffect(x, y, colorRGB, cause) {
  if (!settings.deaths) return;
  rings.push({
    x, y, r: 20, maxR: 140, life: 0.6, maxLife: 0.6,
    color: cause === 'burnout' ? '255, 90, 50' : colorRGB,
    lineWidth: 5
  });
  rings.push({
    x, y, r: 10, maxR: 90, life: 0.45, maxLife: 0.45,
    color: '255, 255, 255', lineWidth: 2
  });
  flashes.push({
    x, y, r: 55, life: 0.25, maxLife: 0.25,
    color: cause === 'burnout' ? '255, 120, 40' : colorRGB
  });
  const count = MOBILE ? 18 : 26;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
    const speed = rand(120, 420);
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: rand(2.5, 6),
      life: rand(0.5, 1.0),
      maxLife: 1.0,
      color: cause === 'burnout'
        ? `${Math.floor(rand(200, 255))}, ${Math.floor(rand(70, 140))}, 40`
        : colorRGB
    });
  }
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = rand(20, 90);
    debris.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: rand(6, 12),
      life: rand(0.8, 1.4),
      maxLife: 1.4,
      color: cause === 'burnout' ? '60, 50, 50' : '80, 80, 95'
    });
  }
}

function spawnDamageNumber(x, y, amount) {
  if (!settings.dmgNumbers) return;
  dmgNumbers.push({
    x: x + rand(-10, 10),
    y: y + rand(-10, 10),
    vy: -60,
    life: 0.7,
    maxLife: 0.7,
    text: '-' + Math.max(1, Math.round(amount * 10))
  });
}

function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life -= dt;
    if (r.life <= 0) { rings.splice(i, 1); continue; }
    const t = 1 - r.life / r.maxLife;
    r.r = 10 + (r.maxR - 10) * t;
  }
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    f.life -= dt;
    if (f.life <= 0) flashes.splice(i, 1);
  }
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.life -= dt;
    if (d.life <= 0) { debris.splice(i, 1); continue; }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.9;
    d.vy *= 0.9;
    d.r += dt * 6;
  }
  for (let i = dmgNumbers.length - 1; i >= 0; i--) {
    const n = dmgNumbers[i];
    n.life -= dt;
    if (n.life <= 0) { dmgNumbers.splice(i, 1); continue; }
    n.y += n.vy * dt;
    n.vy *= 0.95;
  }
}

function inView(x, y, left, right, top, bottom, margin) {
  const m = margin || 0;
  return x + m >= left && x - m <= right && y + m >= top && y - m <= bottom;
}

// Вспышка: цветной круг со свечением. Спрайт кэшируется по цвету.
const flashSprites = new Map();
function getFlashSprite(color) {
  let spr = flashSprites.get(color);
  if (spr) return spr;
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const cc = c.getContext('2d');
  const half = size / 2;
  const g = cc.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, `rgba(${color}, 1)`);
  g.addColorStop(1, `rgba(${color}, 0)`);
  cc.fillStyle = g;
  cc.beginPath();
  cc.arc(half, half, half, 0, Math.PI * 2);
  cc.fill();
  flashSprites.set(color, c);
  return c;
}

function renderEffects(left, right, top, bottom) {
  const l = left === undefined ? -Infinity : left;
  const r = right === undefined ? Infinity : right;
  const t = top === undefined ? -Infinity : top;
  const b = bottom === undefined ? Infinity : bottom;

  for (const d of debris) {
    if (!inView(d.x, d.y, l, r, t, b, d.r + 4)) continue;
    const alpha = clamp(d.life / d.maxLife, 0, 1) * 0.5;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = rgbaCached(d.color, alpha);
    ctx.fill();
  }
  for (const f of flashes) {
    if (!inView(f.x, f.y, l, r, t, b, f.r * 2)) continue;
    const alpha = clamp(f.life / f.maxLife, 0, 1);
    const rr = f.r * (1.5 - alpha * 0.5);
    ctx.globalAlpha = alpha * 0.8;
    ctx.drawImage(getFlashSprite(f.color), f.x - rr, f.y - rr, rr * 2, rr * 2);
  }
  if (flashes.length) ctx.globalAlpha = 1;
  for (const ring of rings) {
    if (!inView(ring.x, ring.y, l, r, t, b, ring.r + 6)) continue;
    const alpha = clamp(ring.life / ring.maxLife, 0, 1);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = rgbaCached(ring.color, alpha);
    ctx.lineWidth = ring.lineWidth * alpha;
    ctx.stroke();
  }
  for (const p of particles) {
    if (!inView(p.x, p.y, l, r, t, b, p.r + 4)) continue;
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    const pr = p.r * alpha;
    const fill = rgbaCached(p.color, alpha);
    if (p.shape === 'flake') {
      // Снежинка: три пересечённые линии.
      ctx.strokeStyle = fill;
      ctx.lineWidth = Math.max(1, pr * 0.45);
      ctx.beginPath();
      for (let a = 0; a < 3; a++) {
        const ang = (a / 3) * Math.PI;
        ctx.moveTo(p.x - Math.cos(ang) * pr, p.y - Math.sin(ang) * pr);
        ctx.lineTo(p.x + Math.cos(ang) * pr, p.y + Math.sin(ang) * pr);
      }
      ctx.stroke();
    } else if (p.shape === 'diamond') {
      // Ледяной осколок: ромб без поворота контекста.
      const d = pr * 1.4142;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - d);
      ctx.lineTo(p.x + d, p.y);
      ctx.lineTo(p.x, p.y + d);
      ctx.lineTo(p.x - d, p.y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const n of dmgNumbers) {
    if (!inView(n.x, n.y, l, r, t, b, 40)) continue;
    const alpha = clamp(n.life / n.maxLife, 0, 1);
    ctx.font = 'bold 15px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(0,0,0,${alpha * 0.7})`;
    ctx.strokeText(n.text, n.x, n.y);
    ctx.fillStyle = `rgba(255, 90, 70, ${alpha})`;
    ctx.fillText(n.text, n.x, n.y);
  }
}

// ===== Аксессуары =====
function getAccessoryTop(accessory, r) {
  switch (accessory) {
    case 'hat': return r * 2.0;
    case 'crown': return r * 1.85;
    case 'halo': return r * 1.5;
    case 'ears': return r * 1.78;
    case 'horns': return r * 1.88;
    case 'antenna': return r * 1.9;
    case 'spikes': return r * 1.46;
    case 'santa': return r * 1.98;
    case 'antlers': return r * 2.1;
    case 'icecrown': return r * 2.1;
    default: return r;
  }
}

// Корона: обод повторяет круг фишки, зубцы стоят на верхней кромке обода.
function drawCrownShape(x, y, r, style) {
  const rx = r * 0.92;
  const baseY = y - r * 0.44;
  const topY = y - r * 1.0;
  const ryBase = r * 0.27;
  const ryTop = r * 0.12;
  const spikes = style.spikes || 5;
  const spikeH = r * style.height;
  const half = r * 0.13;

  if (style.glow) {
    ctx.shadowColor = style.glow;
    ctx.shadowBlur = 10;
  }
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = style.stroke;

  // Обод: нижний край идёт по краю фишки, поэтому углы не висят в воздухе.
  ctx.beginPath();
  ctx.ellipse(x, baseY, rx, ryBase, 0, Math.PI, 0, true);
  ctx.lineTo(x + rx, topY);
  ctx.ellipse(x, topY, rx, ryTop, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fillStyle = style.fill;
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < spikes; i++) {
    const t = (i + 0.5) / spikes;
    const px = x - rx + 2 * rx * t;
    const edgeY = topY + ryTop * Math.sin(t * Math.PI);
    const h = spikeH * (i % 2 === 0 ? 1 : 0.72);
    ctx.beginPath();
    ctx.moveTo(px - half, edgeY + 1);
    ctx.lineTo(px, edgeY - h);
    ctx.lineTo(px + half, edgeY + 1);
    ctx.closePath();
    ctx.fillStyle = style.fill;
    ctx.fill();
    ctx.stroke();
    if (style.tipColor) {
      ctx.beginPath();
      ctx.arc(px, edgeY - h + r * 0.04, r * 0.07, 0, Math.PI * 2);
      ctx.fillStyle = style.tipColor;
      ctx.fill();
    }
  }

  // Камни по ободу.
  if (style.gems) {
    const midY = (baseY + topY) / 2;
    style.gems.forEach((gem, i) => {
      const px = x + (i - (style.gems.length - 1) / 2) * r * 0.42;
      const t = (px - (x - rx)) / (2 * rx);
      const gy = midY + ryBase * 0.35 * Math.sin(t * Math.PI);
      ctx.beginPath();
      ctx.arc(px, gy, r * 0.075, 0, Math.PI * 2);
      ctx.fillStyle = gem;
      ctx.fill();
    });
  }
  ctx.shadowBlur = 0;
}

// Общая отрисовка аксессуара в текущий ctx. Вызывается только при создании спрайта.
function paintAccessory(p, x, y, r) {
  if (!p.head || p.head === 'none') return;
  ctx.save();
  ctx.lineJoin = 'round';
  switch (p.head) {
    case 'hat': {
      // Цилиндр: высокий, с узкой прямой тульёй, тонкими полями, лентой и пряжкой.
      const brimY = y - r * 0.68;
      const brimRx = r * 0.92;
      const brimRy = r * 0.15;
      const crownTop = y - r * 1.86;
      const bodyHalf = r * 0.5;
      const topHalf = bodyHalf * 1.04;

      // Поля шляпы.
      const brimGrad = ctx.createLinearGradient(x - brimRx, 0, x + brimRx, 0);
      brimGrad.addColorStop(0, '#14131f');
      brimGrad.addColorStop(0.35, '#3d3a5c');
      brimGrad.addColorStop(0.65, '#26243c');
      brimGrad.addColorStop(1, '#0f0e18');
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.ellipse(x, brimY, brimRx, brimRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = brimGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Тулово цилиндра.
      const bodyGrad = ctx.createLinearGradient(x - bodyHalf, 0, x + bodyHalf, 0);
      bodyGrad.addColorStop(0, '#161522');
      bodyGrad.addColorStop(0.3, '#45416a');
      bodyGrad.addColorStop(0.55, '#2a2742');
      bodyGrad.addColorStop(0.8, '#1b192b');
      bodyGrad.addColorStop(1, '#0d0c15');
      ctx.beginPath();
      ctx.moveTo(x - bodyHalf, brimY);
      ctx.lineTo(x - topHalf, crownTop);
      ctx.lineTo(x + topHalf, crownTop);
      ctx.lineTo(x + bodyHalf, brimY);
      ctx.ellipse(x, brimY, bodyHalf, brimRy, 0, 0, Math.PI, false);
      ctx.closePath();
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Верхнее дно цилиндра.
      ctx.beginPath();
      ctx.ellipse(x, crownTop, topHalf, r * 0.12, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#282540';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Вертикальный блик на тулье.
      const shine = ctx.createLinearGradient(x - topHalf * 0.7, 0, x - bodyHalf * 0.3, 0);
      shine.addColorStop(0, 'rgba(255,255,255,0)');
      shine.addColorStop(0.5, 'rgba(255,255,255,0.3)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.moveTo(x - bodyHalf * 0.62, brimY - r * 0.08);
      ctx.lineTo(x - topHalf * 0.72, crownTop + r * 0.14);
      ctx.lineTo(x - topHalf * 0.48, crownTop + r * 0.14);
      ctx.lineTo(x - bodyHalf * 0.36, brimY - r * 0.08);
      ctx.closePath();
      ctx.fillStyle = shine;
      ctx.fill();

      // Красная лента.
      const bandTop = brimY - r * 0.4;
      const bandBot = brimY - r * 0.1;
      const bandGrad = ctx.createLinearGradient(x - bodyHalf, 0, x + bodyHalf, 0);
      bandGrad.addColorStop(0, '#7d1022');
      bandGrad.addColorStop(0.35, '#ff5268');
      bandGrad.addColorStop(0.65, '#e02a42');
      bandGrad.addColorStop(1, '#7d1022');
      ctx.beginPath();
      ctx.moveTo(x - bodyHalf, bandTop);
      ctx.lineTo(x - bodyHalf, bandBot);
      ctx.quadraticCurveTo(x, bandBot + r * 0.14, x + bodyHalf, bandBot);
      ctx.lineTo(x + bodyHalf, bandTop);
      ctx.quadraticCurveTo(x, bandTop + r * 0.14, x - bodyHalf, bandTop);
      ctx.closePath();
      ctx.fillStyle = bandGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,0,15,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Пряжка.
      const bx = x;
      const by = (bandTop + bandBot) / 2 + r * 0.07;
      ctx.fillStyle = '#ffd76a';
      ctx.strokeStyle = '#8a5a00';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.rect(bx - r * 0.11, by - r * 0.1, r * 0.22, r * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6b4200';
      ctx.fillRect(bx - r * 0.05, by - r * 0.045, r * 0.1, r * 0.09);
      break;
    }
    case 'glasses': {
      // Стильные тёмные очки: прямоугольные линзы, золотая оправа и блик.
      const yy = y - r * 0.3;
      const lensW = r * 0.8;
      const lensH = r * 0.54;
      const gap = r * 0.1;
      const cxL = x - gap / 2 - lensW / 2;
      const cxR = x + gap / 2 + lensW / 2;
      const rad = r * 0.16;
      const rrect = (cx, cy, w, h, rr) => {
        ctx.beginPath();
        ctx.moveTo(cx - w / 2 + rr, cy - h / 2);
        ctx.lineTo(cx + w / 2 - rr, cy - h / 2);
        ctx.quadraticCurveTo(cx + w / 2, cy - h / 2, cx + w / 2, cy - h / 2 + rr);
        ctx.lineTo(cx + w / 2, cy + h / 2 - rr);
        ctx.quadraticCurveTo(cx + w / 2, cy + h / 2, cx + w / 2 - rr, cy + h / 2);
        ctx.lineTo(cx - w / 2 + rr, cy + h / 2);
        ctx.quadraticCurveTo(cx - w / 2, cy + h / 2, cx - w / 2, cy + h / 2 - rr);
        ctx.lineTo(cx - w / 2, cy - h / 2 + rr);
        ctx.quadraticCurveTo(cx - w / 2, cy - h / 2, cx - w / 2 + rr, cy - h / 2);
        ctx.closePath();
      };
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 5;

      // Дужки.
      ctx.strokeStyle = '#d8b25a';
      ctx.lineWidth = r * 0.07;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cxL - lensW / 2 + 2, yy - r * 0.08);
      ctx.lineTo(x - r * 1.0, yy - r * 0.2);
      ctx.moveTo(cxR + lensW / 2 - 2, yy - r * 0.08);
      ctx.lineTo(x + r * 1.0, yy - r * 0.2);
      ctx.stroke();

      const drawLens = (cx) => {
        // Чёрная рамка.
        rrect(cx, yy, lensW, lensH, rad);
        ctx.fillStyle = '#0c0d16';
        ctx.fill();
        ctx.shadowBlur = 0;
        // Тёмная линза с синим отливом.
        const lensGrad = ctx.createLinearGradient(cx, yy - lensH / 2, cx, yy + lensH / 2);
        lensGrad.addColorStop(0, '#2c4a7a');
        lensGrad.addColorStop(0.45, '#141a2e');
        lensGrad.addColorStop(1, '#07080f');
        rrect(cx, yy, lensW - r * 0.12, lensH - r * 0.12, rad * 0.8);
        ctx.fillStyle = lensGrad;
        ctx.fill();
        // Диагональный блик.
        ctx.save();
        rrect(cx, yy, lensW - r * 0.12, lensH - r * 0.12, rad * 0.8);
        ctx.clip();
        ctx.fillStyle = 'rgba(120, 200, 255, 0.35)';
        ctx.beginPath();
        ctx.moveTo(cx - lensW * 0.42, yy + lensH * 0.42);
        ctx.lineTo(cx - lensW * 0.08, yy - lensH * 0.42);
        ctx.lineTo(cx + lensW * 0.06, yy - lensH * 0.42);
        ctx.lineTo(cx - lensW * 0.28, yy + lensH * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        // Золотой кант.
        rrect(cx, yy, lensW, lensH, rad);
        ctx.strokeStyle = '#d8b25a';
        ctx.lineWidth = r * 0.055;
        ctx.stroke();
      };
      drawLens(cxL);
      drawLens(cxR);

      // Переносица.
      ctx.beginPath();
      ctx.moveTo(cxL + lensW / 2 - 2, yy - r * 0.12);
      ctx.quadraticCurveTo(x, yy - r * 0.24, cxR - lensW / 2 + 2, yy - r * 0.12);
      ctx.strokeStyle = '#d8b25a';
      ctx.lineWidth = r * 0.07;
      ctx.stroke();
      break;
    }
    case 'crown': {
      drawCrownShape(x, y, r, {
        fill: '#ffd32a',
        stroke: 'rgba(90, 60, 0, 0.55)',
        height: 0.62,
        spikes: 5,
        gems: ['#ff4757', '#54a0ff', '#ff4757']
      });
      break;
    }
    case 'halo': {
      const yy = y - r * 1.1;
      const glow = 0.75 + Math.sin(p.bobPhase || 0) * 0.15;
      // Внешнее свечение.
      ctx.beginPath();
      ctx.ellipse(x, yy, r * 0.72, r * 0.24, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 230, 90, ${0.22 * glow})`;
      ctx.lineWidth = 9;
      ctx.shadowColor = '#ffe93b';
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Основное кольцо.
      const haloGrad = ctx.createLinearGradient(x - r * 0.65, yy - r * 0.2, x + r * 0.65, yy + r * 0.2);
      haloGrad.addColorStop(0, '#fff7b0');
      haloGrad.addColorStop(0.5, '#ffe93b');
      haloGrad.addColorStop(1, '#f5b800');
      ctx.beginPath();
      ctx.ellipse(x, yy, r * 0.66, r * 0.2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = haloGrad;
      ctx.lineWidth = 3.6;
      ctx.shadowColor = '#ffe93b';
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Внутренний блик.
      ctx.beginPath();
      ctx.ellipse(x, yy - r * 0.02, r * 0.54, r * 0.15, 0, Math.PI * 1.05, Math.PI * 1.75);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Искры вокруг нимба.
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const sx = x + Math.cos(a) * r * 0.95;
        const sy = yy + Math.sin(a) * r * 0.3;
        const size = r * (i % 2 === 0 ? 0.09 : 0.065) * (0.75 + 0.25 * Math.sin((p.bobPhase || 0) + i * 1.7));
        ctx.fillStyle = 'rgba(255, 245, 170, 0.9)';
        ctx.beginPath();
        ctx.moveTo(sx, sy - size);
        ctx.lineTo(sx + size * 0.35, sy - size * 0.35);
        ctx.lineTo(sx + size, sy);
        ctx.lineTo(sx + size * 0.35, sy + size * 0.35);
        ctx.lineTo(sx, sy + size);
        ctx.lineTo(sx - size * 0.35, sy + size * 0.35);
        ctx.lineTo(sx - size, sy);
        ctx.lineTo(sx - size * 0.35, sy - size * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'ears': {
      // Кошачьи ушки: широкие треугольники с розовой серединой.
      const drawEar = (side) => {
        const innerX = x + side * r * 0.16;
        const innerY = y - r * 0.82;
        const outerX = x + side * r * 0.94;
        const outerY = y - r * 0.4;
        const tipX = x + side * r * 0.62;
        const tipY = y - r * 1.44;
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 5;
        const earGrad = ctx.createLinearGradient(tipX, tipY, x + side * r * 0.55, y - r * 0.5);
        earGrad.addColorStop(0, '#ffc09a');
        earGrad.addColorStop(0.5, '#ff8a5c');
        earGrad.addColorStop(1, '#d95a36');
        ctx.beginPath();
        ctx.moveTo(innerX, innerY);
        ctx.quadraticCurveTo(x + side * r * 0.34, y - r * 1.16, tipX, tipY);
        ctx.quadraticCurveTo(x + side * r * 0.9, y - r * 1.02, outerX, outerY);
        ctx.quadraticCurveTo(x + side * r * 0.55, y - r * 0.58, innerX, innerY);
        ctx.closePath();
        ctx.fillStyle = earGrad;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(90, 25, 10, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Розовая внутренняя часть.
        const innerGrad = ctx.createLinearGradient(tipX, tipY, x + side * r * 0.5, y - r * 0.55);
        innerGrad.addColorStop(0, '#ffe3dc');
        innerGrad.addColorStop(1, '#ff8fa3');
        ctx.beginPath();
        ctx.moveTo(x + side * r * 0.3, y - r * 0.82);
        ctx.quadraticCurveTo(x + side * r * 0.44, y - r * 1.1, x + side * r * 0.6, y - r * 1.28);
        ctx.quadraticCurveTo(x + side * r * 0.78, y - r * 1.0, x + side * r * 0.82, y - r * 0.55);
        ctx.quadraticCurveTo(x + side * r * 0.56, y - r * 0.7, x + side * r * 0.3, y - r * 0.82);
        ctx.closePath();
        ctx.fillStyle = innerGrad;
        ctx.fill();

        // Блик на кончике.
        ctx.beginPath();
        ctx.arc(tipX - side * r * 0.04, tipY + r * 0.16, r * 0.045, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fill();
      };
      drawEar(-1);
      drawEar(1);
      break;
    }
    case 'horns': {
      // Рога дьявола: толстые у основания, растут вверх и наружу.
      for (const side of [-1, 1]) {
        const bx1 = x + side * r * 0.26;
        const bx2 = x + side * r * 0.62;
        const by = y - r * 0.74;
        const tipX = x + side * r * 0.88;
        const tipY = y - r * 1.74;
        const c1x = x + side * r * 0.3;
        const c1y = y - r * 1.38;
        const c2x = x + side * r * 1.02;
        const c2y = y - r * 1.26;
        const hornGrad = ctx.createLinearGradient(bx1, by, tipX, tipY);
        hornGrad.addColorStop(0, '#3a0d14');
        hornGrad.addColorStop(0.45, '#9c1f2e');
        hornGrad.addColorStop(0.85, '#ff6b3d');
        hornGrad.addColorStop(1, '#ffd166');
        ctx.shadowColor = 'rgba(255, 70, 40, 0.45)';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.moveTo(bx1, by);
        ctx.quadraticCurveTo(c1x, c1y, tipX, tipY);
        ctx.quadraticCurveTo(c2x, c2y, bx2, by);
        ctx.quadraticCurveTo(x + side * r * 0.44, y - r * 0.64, bx1, by);
        ctx.closePath();
        ctx.fillStyle = hornGrad;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(30, 5, 10, 0.6)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Рёбра поперёк рога.
        ctx.strokeStyle = 'rgba(255, 190, 140, 0.4)';
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        const qp = (p0, c, p1, t) => {
          const u = 1 - t;
          return u * u * p0 + 2 * u * t * c + t * t * p1;
        };
        for (const t of [0.3, 0.55, 0.78]) {
          ctx.beginPath();
          ctx.moveTo(qp(bx1, c1x, tipX, t), qp(by, c1y, tipY, t));
          ctx.lineTo(qp(bx2, c2x, tipX, t), qp(by, c2y, tipY, t));
          ctx.stroke();
        }

        // Раскалённый кончик.
        ctx.beginPath();
        ctx.arc(tipX - side * r * 0.02, tipY + r * 0.08, r * 0.06, 0, Math.PI * 2);
        ctx.fillStyle = '#fff0b0';
        ctx.fill();
      }
      break;
    }
    case 'antenna': {
      // Антенна: металлический штырь с витками и светящимся шаром.
      const yy = y - r * 0.7;
      const tipY = yy - r * 0.8;
      // Основание.
      ctx.beginPath();
      ctx.ellipse(x, yy + r * 0.02, r * 0.24, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#5d6478';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Штырь.
      const stemGrad = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
      stemGrad.addColorStop(0, '#6b7280');
      stemGrad.addColorStop(0.45, '#e8edf7');
      stemGrad.addColorStop(1, '#495066');
      ctx.strokeStyle = stemGrad;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x, tipY);
      ctx.stroke();
      // Витки пружины.
      ctx.strokeStyle = '#394055';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const py = yy - r * (0.16 + i * 0.14);
        ctx.beginPath();
        ctx.moveTo(x - r * 0.1, py + r * 0.04);
        ctx.lineTo(x + r * 0.1, py);
        ctx.stroke();
      }
      // Свечение шара.
      const orbGrad = ctx.createRadialGradient(x - r * 0.06, tipY - r * 0.07, 1, x, tipY, r * 0.23);
      orbGrad.addColorStop(0, '#fff0f0');
      orbGrad.addColorStop(0.35, '#ff6b7a');
      orbGrad.addColorStop(1, '#c1122b');
      ctx.shadowColor = '#ff4757';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, tipY, r * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Блик.
      ctx.beginPath();
      ctx.arc(x - r * 0.06, tipY - r * 0.07, r * 0.05, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fill();
      // Кольцо сигнала.
      ctx.beginPath();
      ctx.arc(x, tipY, r * 0.32 + Math.sin(p.bobPhase || 0) * r * 0.03, -0.8, 0.8);
      ctx.strokeStyle = 'rgba(255, 120, 130, 0.5)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, tipY, r * 0.44 + Math.sin(p.bobPhase || 0) * r * 0.05, -0.65, 0.65);
      ctx.strokeStyle = 'rgba(255, 120, 130, 0.25)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      break;
    }
    case 'spikes': {
      // Стальной воротник из шипов вокруг фишки.
      const count = 10;
      // Ободок у основания.
      ctx.beginPath();
      ctx.arc(x, y, r * 0.94, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(190, 210, 235, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = 'rgba(150, 210, 255, 0.6)';
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.shadowBlur = 0;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        const bx = x + Math.cos(a) * r * 0.9;
        const by = y + Math.sin(a) * r * 0.9;
        const tx = x + Math.cos(a) * r * 1.34;
        const ty = y + Math.sin(a) * r * 1.34;
        const nx = Math.cos(a + Math.PI / 2);
        const ny = Math.sin(a + Math.PI / 2);
        const w = r * 0.15;
        const spikeGrad = ctx.createLinearGradient(bx, by, tx, ty);
        spikeGrad.addColorStop(0, '#8fa6c4');
        spikeGrad.addColorStop(0.55, '#e9f4ff');
        spikeGrad.addColorStop(1, '#ffffff');
        ctx.beginPath();
        ctx.moveTo(bx + nx * w, by + ny * w);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx - nx * w, by - ny * w);
        ctx.closePath();
        ctx.fillStyle = spikeGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(40, 55, 85, 0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Блик на шипе.
        ctx.beginPath();
        ctx.moveTo(bx + nx * w * 0.35, by + ny * w * 0.35);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      break;
    }
    // ===== Новогодняя косметика =====
    case 'santa': {
      const brimY = y - r * 0.6;
      const tipX = x + r * 0.62;
      const tipY = y - r * 1.38;
      // Красный колпак с градиентом.
      const capGrad = ctx.createLinearGradient(x - r * 0.8, y - r * 1.6, x + r * 0.7, brimY);
      capGrad.addColorStop(0, '#ff5c6c');
      capGrad.addColorStop(0.45, '#e0313f');
      capGrad.addColorStop(1, '#9e1424');
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.8, brimY + r * 0.04);
      ctx.bezierCurveTo(x - r * 0.84, y - r * 1.22, x - r * 0.48, y - r * 1.62, x - r * 0.04, y - r * 1.64);
      ctx.bezierCurveTo(x + r * 0.28, y - r * 1.66, x + r * 0.5, y - r * 1.52, tipX, tipY);
      ctx.bezierCurveTo(x + r * 0.44, y - r * 1.22, x + r * 0.72, y - r * 0.86, x + r * 0.8, brimY + r * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(90, 10, 20, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Блик на колпаке.
      ctx.beginPath();
      ctx.moveTo(x - r * 0.58, y - r * 0.92);
      ctx.bezierCurveTo(x - r * 0.56, y - r * 1.24, x - r * 0.36, y - r * 1.46, x - r * 0.12, y - r * 1.52);
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = r * 0.12;
      ctx.lineCap = 'round';
      ctx.stroke();
      // Складка у кончика.
      ctx.beginPath();
      ctx.moveTo(x + r * 0.28, y - r * 1.22);
      ctx.quadraticCurveTo(x + r * 0.46, y - r * 1.36, tipX - r * 0.06, tipY + r * 0.1);
      ctx.strokeStyle = 'rgba(90, 10, 20, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Белая пушистая опушка с объёмом.
      const trimGrad = ctx.createLinearGradient(x - r * 0.84, 0, x + r * 0.84, 0);
      trimGrad.addColorStop(0, '#cfd8ee');
      trimGrad.addColorStop(0.35, '#ffffff');
      trimGrad.addColorStop(0.7, '#eaf0ff');
      trimGrad.addColorStop(1, '#b9c5e0');
      ctx.fillStyle = trimGrad;
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.4, r * 0.84, r * 0.25, 0, Math.PI, 0, true);
      ctx.lineTo(x + r * 0.84, y - r * 0.7);
      ctx.ellipse(x, y - r * 0.7, r * 0.84, r * 0.18, 0, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(110, 125, 160, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Мягкий блик на опушке.
      ctx.beginPath();
      ctx.ellipse(x - r * 0.2, y - r * 0.72, r * 0.42, r * 0.06, 0, Math.PI, 0, true);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Помпон с бликом.
      const pomGrad = ctx.createRadialGradient(tipX - r * 0.08, tipY - r * 0.09, 1, tipX, tipY, r * 0.28);
      pomGrad.addColorStop(0, '#ffffff');
      pomGrad.addColorStop(0.6, '#eef2ff');
      pomGrad.addColorStop(1, '#b8c4e0');
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(tipX, tipY, r * 0.27, 0, Math.PI * 2);
      ctx.fillStyle = pomGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(110, 125, 160, 0.4)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      break;
    }
    case 'antlers': {
      // Рога оленя: тёмная обводка, градиент и снежные шапки.
      const drawBranch = (side, x1, y1, x2, y2, w) => {
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(35, 18, 6, 0.65)';
        ctx.lineWidth = w + 2.4;
        ctx.beginPath();
        ctx.moveTo(x + side * r * x1, y + r * y1);
        ctx.lineTo(x + side * r * x2, y + r * y2);
        ctx.stroke();
        const woodGrad = ctx.createLinearGradient(x + side * r * x1, y + r * y1, x + side * r * x2, y + r * y2);
        woodGrad.addColorStop(0, '#5b3518');
        woodGrad.addColorStop(0.5, '#9a6432');
        woodGrad.addColorStop(1, '#d19a55');
        ctx.strokeStyle = woodGrad;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x + side * r * x1, y + r * y1);
        ctx.lineTo(x + side * r * x2, y + r * y2);
        ctx.stroke();
        // Тонкий блик вдоль рога.
        ctx.strokeStyle = 'rgba(255, 225, 170, 0.35)';
        ctx.lineWidth = Math.max(1, w * 0.28);
        ctx.beginPath();
        ctx.moveTo(x + side * r * (x1 + 0.02), y + r * (y1 - 0.02));
        ctx.lineTo(x + side * r * (x2 + 0.02), y + r * (y2 - 0.02));
        ctx.stroke();
      };
      for (const side of [-1, 1]) {
        drawBranch(side, 0.45, -0.75, 0.85, -1.6, r * 0.14);
        drawBranch(side, 0.62, -1.15, 0.3, -1.5, r * 0.11);
        drawBranch(side, 0.76, -1.4, 1.05, -1.82, r * 0.11);
      }
      // Снег на кончиках.
      const snowTips = [
        [0.85, -1.6, 0.14],
        [1.05, -1.82, 0.12],
        [0.3, -1.5, 0.1]
      ];
      for (const side of [-1, 1]) {
        for (const [tx, ty, tr] of snowTips) {
          const sx = x + side * r * tx;
          const sy = y + r * ty;
          const snowGrad = ctx.createRadialGradient(sx - r * tr * 0.3, sy - r * tr * 0.3, 1, sx, sy, r * tr * 1.25);
          snowGrad.addColorStop(0, '#ffffff');
          snowGrad.addColorStop(1, '#cfe4ff');
          ctx.beginPath();
          ctx.arc(sx, sy, r * tr, 0, Math.PI * 2);
          ctx.fillStyle = snowGrad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(130, 170, 220, 0.5)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      break;
    }
    case 'icecrown': {
      drawCrownShape(x, y, r, {
        fill: 'rgba(150, 230, 255, 0.92)',
        stroke: 'rgba(235, 252, 255, 0.95)',
        glow: '#7fe4ff',
        height: 0.85,
        spikes: 5,
        tipColor: '#ffffff',
        gems: ['#ffffff', '#bfefff', '#ffffff']
      });
      break;
    }
  }
  ctx.restore();
}

// ===== Спрайты: рисуем сложные вещи один раз и вставляем картинкой =====
// Тени (shadowBlur) и градиенты очень дорогие на телефоне, поэтому аксессуары,
// тела фишек, свечение и имена кэшируются в маленькие холсты.
const ACC_BASE_R = 22;
const ACC_SPR_W = 108;
const ACC_SPR_H = 112;
const ACC_ANCHOR_X = 54;
const ACC_ANCHOR_Y = 72;
const accSprites = new Map();

function getAccessorySprite(head) {
  let spr = accSprites.get(head);
  if (spr) return spr;
  const scale = 2;
  const c = document.createElement('canvas');
  c.width = ACC_SPR_W * scale;
  c.height = ACC_SPR_H * scale;
  const cc = c.getContext('2d');
  const mainCtx = ctx;
  ctx = cc;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.lineJoin = 'round';
  try {
    paintAccessory({ head, bobPhase: 0 }, ACC_ANCHOR_X, ACC_ANCHOR_Y, ACC_BASE_R);
  } catch (e) {}
  ctx = mainCtx;
  accSprites.set(head, c);
  return c;
}

function drawAccessory(p, x, y, r) {
  if (!p.head || p.head === 'none') return;
  let spr = p._accSpr;
  if (!spr || p._accHead !== p.head) {
    spr = getAccessorySprite(p.head);
    p._accSpr = spr;
    p._accHead = p.head;
  }
  const s = r / ACC_BASE_R;
  ctx.drawImage(spr, x - ACC_ANCHOR_X * s, y - ACC_ANCHOR_Y * s, ACC_SPR_W * s, ACC_SPR_H * s);
}

const BODY_BASE_R = 22;
const BODY_SPR = 56;
const BODY_SPR_SCALE = IS_TOUCH ? 1.5 : 2;
const bodySprites = new Map();
const glowSprites = new Map();
const nameSprites = new Map();

// Тело фишки при заданном цвете и шаге нагрева (0..8).
function getBodySprite(color, heatBucket, human) {
  const key = color + '|' + heatBucket + '|' + (human ? 1 : 0);
  let spr = bodySprites.get(key);
  if (spr) return spr;
  const heatRatio = heatBucket / 8;
  let baseR = 78, baseG = 205, baseB = 196;
  if (color && color.charAt(0) === '#' && color.length === 7) {
    baseR = parseInt(color.slice(1, 3), 16);
    baseG = parseInt(color.slice(3, 5), 16);
    baseB = parseInt(color.slice(5, 7), 16);
  }
  const rCol = Math.floor(baseR + (255 - baseR) * heatRatio * 0.85);
  const gCol = Math.floor(baseG + (80 - baseG) * heatRatio * 0.85);
  const bCol = Math.floor(baseB + (40 - baseB) * heatRatio * 0.85);

  const r = BODY_BASE_R;
  const c = document.createElement('canvas');
  c.width = BODY_SPR * BODY_SPR_SCALE;
  c.height = BODY_SPR * BODY_SPR_SCALE;
  const cc = c.getContext('2d');
  const mainCtx = ctx;
  ctx = cc;
  ctx.setTransform(BODY_SPR_SCALE, 0, 0, BODY_SPR_SCALE, 0, 0);
  const cx = BODY_SPR / 2;
  const cy = BODY_SPR / 2;

  // Нижний тёмный край.
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.15, r * 1.02, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgb(${Math.floor(rCol * 0.72)}, ${Math.floor(gCol * 0.72)}, ${Math.floor(bCol * 0.72)})`;
  ctx.fill();

  // Тело с радиальным градиентом.
  const bodyGrad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r * 1.1);
  bodyGrad.addColorStop(0, `rgb(${Math.min(255, rCol + 60)}, ${Math.min(255, gCol + 60)}, ${Math.min(255, bCol + 60)})`);
  bodyGrad.addColorStop(0.5, `rgb(${rCol}, ${gCol}, ${bCol})`);
  bodyGrad.addColorStop(1, `rgb(${Math.floor(rCol * 0.75)}, ${Math.floor(gCol * 0.75)}, ${Math.floor(bCol * 0.75)})`);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.95, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = human ? 3 : 1.5;
  ctx.strokeStyle = human ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.45)';
  ctx.stroke();

  // Блики.
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.32, cy - r * 0.38, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.45, cy - r * 0.15, r * 0.1, r * 0.06, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fill();

  ctx = mainCtx;
  bodySprites.set(key, c);
  return c;
}

// Свечение вокруг горячей фишки (шаг 1..5).
function getGlowSprite(bucket) {
  let spr = glowSprites.get(bucket);
  if (spr) return spr;
  const hr = Math.min(1, Math.max(0.1, bucket / 5));
  const size = 120;
  const scale = 2;
  const c = document.createElement('canvas');
  c.width = size * scale;
  c.height = size * scale;
  const cc = c.getContext('2d');
  const mainCtx = ctx;
  ctx = cc;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const cx = size / 2;
  const glowR = 22 + 10 + hr * 25;
  const grad = ctx.createRadialGradient(cx, cx, 22 * cx / glowR, cx, cx, cx);
  grad.addColorStop(0, `rgba(255, ${Math.floor(100 - hr * 100)}, 50, ${0.35 * hr})`);
  grad.addColorStop(1, 'rgba(255, 100, 50, 0)');
  ctx.beginPath();
  ctx.arc(cx, cx, cx, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx = mainCtx;
  glowSprites.set(bucket, c);
  return c;
}

// Имя игрока с обводкой: тоже картинкой, чтобы не рисовать текст каждый кадр.
function getNameSprite(name) {
  let spr = nameSprites.get(name);
  if (spr) return spr;
  const font = 'bold 13px Inter, Arial, sans-serif';
  const mainCtx = ctx;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = font;
  const tw = Math.ceil(measure.measureText(name).width);
  const lw = tw + 12;
  const lh = 22;
  const scale = 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(lw * scale);
  c.height = Math.ceil(lh * scale);
  const cc = c.getContext('2d');
  ctx = cc;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(name, lw / 2, lh / 2);
  ctx.fillStyle = '#fff';
  ctx.fillText(name, lw / 2, lh / 2);
  ctx = mainCtx;
  spr = { canvas: c, w: lw, h: lh };
  if (nameSprites.size > 200) nameSprites.clear();
  nameSprites.set(name, spr);
  return spr;
}

// Когда шрифт Inter догрузился, имена перерисуются с ним.
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => nameSprites.clear()).catch(() => {});
}

// Частицы шлейфа за игроком или ботом.
function spawnTrailParticles(p) {
  const style = TRAIL_STYLES[p.trail];
  if (!style) return;
  if (particles.length > MAX_PARTICLES) return;
  // На телефоне шлейфы ботов реже: частиц и так много.
  if (!p.isPlayer && MOBILE && particles.length > 80) return;
  const count = p.isPlayer ? 2 : 1;
  // Частицы появляются за фишкой, а не в её центре.
  const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
  const backX = p.x - (p.vx / speed) * p.radius * 0.95;
  const backY = p.y - (p.vy / speed) * p.radius * 0.95;
  for (let k = 0; k < count; k++) {
    const color = style.colors[(Math.random() * style.colors.length) | 0];
    particles.push({
      x: backX + rand(-7, 7),
      y: backY + rand(-7, 7),
      vx: -p.vx * 18 + rand(-10, 10),
      vy: -p.vy * 18 + rand(-10, 10),
      r: rand(style.r[0], style.r[1]),
      life: style.life,
      maxLife: style.life,
      color,
      shape: style.shape
    });
  }
}

// Вспышка частиц при рывке.
function spawnDashBurst(p) {
  const style = DASH_STYLES[p.dash];
  if (!style) return;
  if (particles.length > MAX_PARTICLES) return;
  const count = MOBILE ? Math.ceil(style.count * 0.6) : style.count;
  for (let k = 0; k < count; k++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rand(style.speed * 40, style.speed * 110);
    particles.push({
      x: p.x + Math.cos(a) * p.radius * 0.5,
      y: p.y + Math.sin(a) * p.radius * 0.5,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: rand(style.r[0], style.r[1]),
      life: style.life,
      maxLife: style.life,
      color: style.colors[(Math.random() * style.colors.length) | 0],
      shape: style.shape
    });
  }
}

// ===== Игрок =====
class Player {
  constructor(x, y, isPlayer = false, name = '', customColor = null) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.hp = MAX_HP;
    this.temp = 0;
    this.isPlayer = isPlayer;
    this.name = name;
    this.dead = false;

    if (isPlayer) {
      this.color = customColor || settings.color;
    } else {
      this.color = customColor || BOT_COLORS[Math.floor(Math.random() * BOT_COLORS.length)];
    }

    this.head = isPlayer
      ? settings.head
      : HEAD_POOL[Math.floor(Math.random() * HEAD_POOL.length)];
    this.trail = isPlayer
      ? settings.trail
      : (Math.random() < 0.22 ? TRAIL_POOL[Math.floor(Math.random() * TRAIL_POOL.length)] : 'none');
    this.dash = isPlayer
      ? settings.dash
      : (Math.random() < 0.22 ? DASH_POOL[Math.floor(Math.random() * DASH_POOL.length)] : 'none');

    this.radius = 22;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invuln = 0;
    this.thinkTimer = 0;
    this.targetX = x;
    this.targetY = y;
    this.botWantDash = false;
    this.botAttackMode = false;
    this.remote = false;
    this.mpControlled = false;
    this.tx = x;
    this.ty = y;
    this.ttemp = 0;
    this.wasDashing = false;

    this.interestAngle = Math.random() * Math.PI * 2;
    this.interestTimer = rand(2, 5);

    this.overheatThreshold = isPlayer ? 95 : rand(86, 97);
    this.reckless = !isPlayer && Math.random() < BOT_RECKLESS_CHANCE;
    this.duelTarget = null;
    this.duelTimer = 0;

    this.damageDealt = 0;
    this.kills = 0;
    this.maxTemp = 0;
    this.timeInZone = 0;
    this.survivalTime = 0;
    this.deathCause = null;
    this.lastAttacker = null;
    this.healedTotal = 0;

    this.hitAnim = 0;
    this.tiltX = 0;
    this.tiltY = 0;
    this.bobPhase = Math.random() * Math.PI * 2;

    this.combatAura = null;
    this.dmgPopupCooldown = 0;
    this.removeTimer = 1.2;
    this.inZone = false;
  }

  get speed() {
    const base = this.isPlayer ? MOVE_SPEED : BOT_MOVE_SPEED;
    const heatRatio = clamp(this.temp / BURNOUT_TEMP, 0, 1);
    return base * (1 + heatRatio * 0.45);
  }

  update(dt, zones, heals, inputOverride) {
    if (this.dead) return;
    this.survivalTime += dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.hitAnim > 0) this.hitAnim -= dt * 4;
    if (this.dmgPopupCooldown > 0) this.dmgPopupCooldown -= dt;
    this.bobPhase += dt * 3;

    let moveX = 0, moveY = 0;
    let wantDash = false;

    if (this.isPlayer) {
      if (inputOverride) {
        // Готовый ввод: его же отправляем на сервер мультиплеера.
        moveX = inputOverride.x;
        moveY = inputOverride.y;
        wantDash = !!inputOverride.dash;
      } else {
        if (settings.controls === 'keyboard') {
          let kx = 0, ky = 0;
          if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
          if (keys['KeyS'] || keys['ArrowDown']) ky += 1;
          if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
          if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
          if (kx !== 0 || ky !== 0) {
            const len = Math.hypot(kx, ky);
            moveX = kx / len;
            moveY = ky / len;
          }
        } else if (settings.controls === 'joystick' || settings.controls === 'tap') {
          const t = touchMoveVector();
          if (t.active) {
            moveX = t.x;
            moveY = t.y;
          }
        } else {
          const dx = mouse.x - W / 2;
          const dy = mouse.y - H / 2;
          const d = Math.hypot(dx, dy);
          if (d > 3) { moveX = dx / d; moveY = dy / d; }
        }
        wantDash = dashPressed();
      }
    } else {
      this.thinkTimer -= dt;
      this.interestTimer -= dt;
      if (this.interestTimer <= 0) {
        this.interestAngle = Math.random() * Math.PI * 2;
        this.interestTimer = rand(2, 5);
      }
      if (this.thinkTimer <= 0) {
        this.thinkTimer = rand(0.3, 0.8);
        this.chooseBotAction(zones, heals);
      }
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 5) { moveX = dx / d; moveY = dy / d; }
      if (this.botWantDash && this.dashCooldown <= 0) {
        wantDash = true;
        this.botWantDash = false;
      }
    }

    // Рывок без направления не тратит тепло и не срабатывает.
    if (wantDash && (moveX !== 0 || moveY !== 0) && this.dashCooldown <= 0) {
      this.dashTimer = DASH_DURATION;
      this.dashCooldown = DASH_COOLDOWN;
      this.temp = clamp(this.temp + HEAT_FROM_DASH, 0, BURNOUT_TEMP);
      this.vx = moveX * DASH_SPEED;
      this.vy = moveY * DASH_SPEED;
      spawnDashBurst(this);

      if (this.isPlayer) {
        playDashSound(true, 1, false);
      } else {
        const now = performance.now();
        if (now - lastBotDashSound > 90) {
          const sv = spatialVolume(this.x, this.y);
          if (sv > 0.15) {
            playDashSound(false, sv, true);
            lastBotDashSound = now;
          }
        }
      }
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx *= 0.9;
      this.vy *= 0.9;
    } else {
      this.vx = moveX * this.speed;
      this.vy = moveY * this.speed;
      if (moveX !== 0 || moveY !== 0) {
        this.temp = clamp(this.temp + HEAT_FROM_MOVE * dt, 0, BURNOUT_TEMP);
      }
    }

    this.tiltX += (this.vx * 0.04 - this.tiltX) * Math.min(1, dt * 8);
    this.tiltY += (this.vy * 0.04 - this.tiltY) * Math.min(1, dt * 8);

    if (this.temp > this.maxTemp) {
      this.maxTemp = this.temp;
    }

    this.x += this.vx * dt * 60;
    this.y += this.vy * dt * 60;

    if (this.trail !== 'none' && (Math.abs(this.vx) > 0.5 || Math.abs(this.vy) > 0.5)) {
      spawnTrailParticles(this);
    }

    if (this.temp >= BURNOUT_TEMP) {
      if (this.mpControlled) {
        // В мультиплеере смерть решает сервер.
        this.temp = BURNOUT_TEMP;
      } else {
        this.dead = true;
        this.deathCause = 'burnout';
        onPlayerDeath(this, 'burnout', null);
        return;
      }
    }

    let coolRate = COOL_RATE;
    let inZone = false;
    for (const z of zones) {
      if (dist2(this.x, this.y, z.x, z.y) < z.r * z.r) {
        coolRate = COOL_ZONE_RATE;
        inZone = true;
        break;
      }
    }
    this.temp = clamp(this.temp - coolRate * dt, 0, BURNOUT_TEMP);
    this.inZone = inZone;
    if (inZone) this.timeInZone += dt;

    const healRange = this.radius + HEAL_RADIUS;
    const healRange2 = healRange * healRange;
    for (const h of heals) {
      if (h.timer > 0) continue;
      if (dist2(this.x, this.y, h.x, h.y) < healRange2) {
        if (this.hp < MAX_HP) {
          const missing = MAX_HP - this.hp;
          const healAmount = missing * HEAL_PERCENT;
          this.hp = Math.min(MAX_HP, this.hp + healAmount);
          this.healedTotal += healAmount;
        }
        h.timer = HEAL_RESPAWN_TIME;
        h.pickupX = h.x;
        h.pickupY = h.y;
      }
    }
  }

  chooseBotAction(zones, heals) {
    if (this.duelTimer > 0) this.duelTimer -= 0.5;
    if (this.duelTarget && (this.duelTarget.dead || this.duelTimer <= 0)) this.duelTarget = null;

    // Перегретый бот ищет охлаждение. Бесшабашные боты часто не успевают и сгорают.
    if (this.temp > this.overheatThreshold) {
      const shouldCool = !this.reckless || Math.random() < 0.45;
      let best = null, bestD = Infinity;
      if (shouldCool) {
        for (const z of zones) {
          const d = dist(this.x, this.y, z.x, z.y);
          if (d < bestD) { bestD = d; best = z; }
        }
      }
      if (best) {
        this.targetX = best.x;
        this.targetY = best.y;
        this.botAttackMode = false;
        return;
      }
    }

    if (this.hp < MAX_HP * (this.reckless ? 0.22 : 0.35)) {
      let best = null, bestD = Infinity;
      for (const h of heals) {
        if (h.timer > 0) continue;
        const d = dist(this.x, this.y, h.x, h.y);
        if (d < bestD) { bestD = d; best = h; }
      }
      if (best) {
        this.targetX = best.x;
        this.targetY = best.y;
        this.botAttackMode = false;
        return;
      }
    }

    // Цель боя: ближайший враг. Иногда бот крепко цепляется за одну цель.
    let nearestEnemy = null, nearestD = Infinity;
    if (this.duelTarget) {
      nearestEnemy = this.duelTarget;
      nearestD = dist(this.x, this.y, nearestEnemy.x, nearestEnemy.y);
    } else {
      const searchRange = this.reckless ? 620 : 520;
      for (const p of players) {
        if (p === this || p.dead) continue;
        const d = dist(this.x, this.y, p.x, p.y);
        if (d < searchRange && d < nearestD) { nearestD = d; nearestEnemy = p; }
      }
    }

    if (nearestEnemy) {
      const tempDiff = this.temp - nearestEnemy.temp;
      const maxFightTemp = this.reckless ? 88 : 78;

      if ((this.reckless || tempDiff > -TEMP_DIFF_FOR_FIGHT) && this.temp < maxFightTemp) {
        this.targetX = nearestEnemy.x;
        this.targetY = nearestEnemy.y;
        this.botAttackMode = true;

        if (!this.duelTarget && Math.random() < 0.4) {
          this.duelTarget = nearestEnemy;
          this.duelTimer = rand(2, 4);
        }

        if (this.temp < 80) {
          if (tempDiff < 5 && Math.random() < BOT_AGGRESSION) this.botWantDash = true;
          if (nearestD < 170 && Math.random() < BOT_AGGRESSION + 0.1) this.botWantDash = true;
        }
        // Бесшабашный бот жмёт рывок даже на высокой температуре и воспламеняется сам.
        if (this.reckless && this.temp > 65 && Math.random() < 0.1) this.botWantDash = true;
      } else {
        this.botAttackMode = false;
        const dx = this.x - nearestEnemy.x;
        const dy = this.y - nearestEnemy.y;
        const d = Math.hypot(dx, dy) || 1;
        this.targetX = this.x + (dx / d) * 400;
        this.targetY = this.y + (dy / d) * 400;

        if (this.temp < 60 && Math.random() < 0.3) this.botWantDash = true;
      }
      return;
    }

    let nearbyBots = 0;
    let avgX = 0, avgY = 0;
    for (const p of players) {
      if (p === this || p.dead || p.isPlayer) continue;
      const d = dist(this.x, this.y, p.x, p.y);
      if (d < 200) {
        nearbyBots++;
        avgX += p.x;
        avgY += p.y;
      }
    }
    if (nearbyBots >= 2) {
      avgX /= nearbyBots;
      avgY /= nearbyBots;
      const dx = this.x - avgX;
      const dy = this.y - avgY;
      const d = Math.hypot(dx, dy) || 1;
      this.targetX = this.x + (dx / d) * 320;
      this.targetY = this.y + (dy / d) * 320;
      return;
    }

    if (this.temp > 45) {
      let best = null, bestD = Infinity;
      for (const z of zones) {
        const d = dist(this.x, this.y, z.x, z.y);
        if (d < bestD) { bestD = d; best = z; }
      }
      if (best) {
        this.targetX = best.x;
        this.targetY = best.y;
        return;
      }
    }

    const distToTarget = dist(this.x, this.y, this.targetX, this.targetY);
    if (distToTarget < 60) {
      this.interestAngle += rand(-1.2, 1.2);
      const range = rand(200, 500);
      this.targetX = this.x + Math.cos(this.interestAngle) * range;
      this.targetY = this.y + Math.sin(this.interestAngle) * range;
    }
  }

  draw() {
    if (this.dead) return;
    const r = this.radius;
    const heatRatio = this.temp / BURNOUT_TEMP;

    const bob = settings.bob ? Math.sin(this.bobPhase) * 2 : 0;
    const drawY = this.y + bob;

    const hitScale = 1 - Math.max(0, this.hitAnim) * 0.15;
    const rx = r * hitScale;
    const ry = r * hitScale;

    ctx.beginPath();
    ctx.ellipse(this.x + this.tiltX * 2, this.y + r * 0.9 + 6, rx * 1.05, ry * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();

    if (heatRatio > 0.1) {
      const glowR = r + 10 + heatRatio * 25;
      const gb = Math.max(1, Math.min(5, Math.round(heatRatio * 5)));
      if (this._glowBucket !== gb) {
        this._glowBucket = gb;
        this._glowSpr = getGlowSprite(gb);
      }
      ctx.drawImage(this._glowSpr, this.x - glowR, drawY - glowR, glowR * 2, glowR * 2);
    }

    // Тело фишки берётся из кэша-спрайта: цвет и шаг нагрева.
    // Спрайт ищется один раз на смену шага, а не каждый кадр.
    const humanLike = this.isPlayer || this.remote;
    const heatBucket = Math.max(0, Math.min(8, Math.round(heatRatio * 8)));
    if (this._bodyBucket !== heatBucket || this._bodyHuman !== humanLike || this._bodyColor !== this.color) {
      this._bodyBucket = heatBucket;
      this._bodyHuman = humanLike;
      this._bodyColor = this.color;
      this._bodySpr = getBodySprite(this.color, heatBucket, humanLike);
    }
    const bodySpr = this._bodySpr;
    const bs = rx / BODY_BASE_R;
    ctx.drawImage(bodySpr, this.x - (BODY_SPR / 2) * bs, drawY - (BODY_SPR / 2) * bs, BODY_SPR * bs, BODY_SPR * bs);

    if (!this.isPlayer && !this.remote && this.botAttackMode) {
      ctx.beginPath();
      ctx.arc(this.x, drawY, r + 4, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 70, 70, ${0.3 + heatRatio * 0.5})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (this.isPlayer && this.combatAura === 'hot') {
      ctx.beginPath();
      ctx.arc(this.x, drawY, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 180, 60, 0.75)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (this.isPlayer && this.combatAura === 'cold') {
      ctx.beginPath();
      ctx.arc(this.x, drawY, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(100, 180, 255, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (this.invuln > 0) {
      ctx.beginPath();
      ctx.arc(this.x, drawY, r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Радиус со сжатием при ударе: аксессуар сжимается вместе с фишкой.
    drawAccessory(this, this.x, drawY, rx);

    const nameLift = getAccessoryTop(this.head, r) + 14;

    const nameSpr = getNameSprite(this.name);
    ctx.drawImage(nameSpr.canvas, this.x - nameSpr.w / 2, drawY - nameLift - nameSpr.h / 2, nameSpr.w, nameSpr.h);

    if (this.hp < MAX_HP) {
      const barW = r * 2;
      const barH = 6;
      const barX = this.x - r;
      const barY = drawY - nameLift + 6;
      const hpRatio = clamp(this.hp / MAX_HP, 0, 1);

      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

      const hpColor = hpRatio > 0.5
        ? `rgb(${Math.floor(255 - (hpRatio - 0.5) * 2 * 180)}, 220, 100)`
        : `rgb(255, ${Math.floor(hpRatio * 2 * 180)}, 80)`;
      ctx.fillStyle = hpColor;
      ctx.fillRect(barX, barY, barW * hpRatio, barH);
    }
  }
}

// ===== Зоны охлаждения =====
// Зона одинакова для всех, поэтому один раз рисуем её в спрайт, а пульсацию
// показываем через прозрачность. Так в кадре нет больших градиентных заливок.
const ZONE_SPR = 256;
let zoneSprite = null;
function getZoneSprite() {
  if (zoneSprite) return zoneSprite;
  const c = document.createElement('canvas');
  c.width = ZONE_SPR;
  c.height = ZONE_SPR;
  const cc = c.getContext('2d');
  const half = ZONE_SPR / 2;
  const grad = cc.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(80, 180, 255, 0.26)');
  grad.addColorStop(0.7, 'rgba(80, 180, 255, 0.16)');
  grad.addColorStop(1, 'rgba(80, 180, 255, 0)');
  cc.fillStyle = grad;
  cc.beginPath();
  cc.arc(half, half, half, 0, Math.PI * 2);
  cc.fill();
  cc.beginPath();
  cc.arc(half, half, half - 2, 0, Math.PI * 2);
  cc.strokeStyle = 'rgba(80, 180, 255, 0.35)';
  cc.lineWidth = 3;
  cc.stroke();
  zoneSprite = c;
  return c;
}

class CoolZone {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.r = ZONE_RADIUS;
    this.pulse = Math.random() * Math.PI * 2;
  }
  update(dt) { this.pulse += dt * 1.5; }
  draw() {
    ctx.globalAlpha = clamp((0.12 + Math.sin(this.pulse) * 0.04) / 0.16, 0.4, 1);
    ctx.drawImage(getZoneSprite(), this.x - this.r, this.y - this.r, this.r * 2, this.r * 2);
    ctx.globalAlpha = 1;
  }
}

// ===== Аптечка =====
// Свечение и тело аптечки тоже спрайты: в кадре только два drawImage.
const HEAL_SPR_R = 36;
let healSprites = null;
function getHealSprites() {
  if (healSprites) return healSprites;
  const R = HEAL_SPR_R;
  const SPR = R * 2;
  const scale = 2;
  const r = HEAL_RADIUS;
  const cx = R;
  const cy = R;

  const glow = document.createElement('canvas');
  glow.width = SPR * scale;
  glow.height = SPR * scale;
  const gc = glow.getContext('2d');
  gc.setTransform(scale, 0, 0, scale, 0, 0);
  const gg = gc.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
  gg.addColorStop(0, 'rgba(46, 213, 115, 0.35)');
  gg.addColorStop(1, 'rgba(46, 213, 115, 0)');
  gc.fillStyle = gg;
  gc.beginPath();
  gc.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
  gc.fill();

  const body = document.createElement('canvas');
  body.width = SPR * scale;
  body.height = SPR * scale;
  const bc = body.getContext('2d');
  bc.setTransform(scale, 0, 0, scale, 0, 0);
  bc.beginPath();
  bc.ellipse(cx, cy + r * 0.8, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  bc.fillStyle = 'rgba(0,0,0,0.35)';
  bc.fill();
  bc.beginPath();
  bc.arc(cx, cy, r, 0, Math.PI * 2);
  bc.fillStyle = '#2ed573';
  bc.fill();
  bc.lineWidth = 2;
  bc.strokeStyle = 'rgba(255,255,255,0.6)';
  bc.stroke();
  const cw = r * 0.9;
  const ch = r * 0.35;
  bc.fillStyle = '#fff';
  bc.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
  bc.fillRect(cx - ch / 2, cy - cw / 2, ch, cw);

  healSprites = { glow, body };
  return healSprites;
}

class HealOrb {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.timer = 0;
    this.pulse = Math.random() * Math.PI * 2;
    this.pickupX = x;
    this.pickupY = y;
  }
  update(dt) {
    this.pulse += dt * 2.5;
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) {
        const angle = Math.random() * Math.PI * 2;
        const r = rand(HEAL_RESPAWN_MIN_DIST, HEAL_RESPAWN_MAX_DIST);
        this.x = this.pickupX + Math.cos(angle) * r;
        this.y = this.pickupY + Math.sin(angle) * r;
        this.timer = 0;
      }
    }
  }
  draw() {
    if (this.timer > 0) return;
    const spr = getHealSprites();
    const bob = Math.sin(this.pulse) * 3;
    ctx.globalAlpha = 0.5 + Math.sin(this.pulse) * 0.2;
    ctx.drawImage(spr.glow, this.x - HEAL_SPR_R, this.y - HEAL_SPR_R, HEAL_SPR_R * 2, HEAL_SPR_R * 2);
    ctx.globalAlpha = 1;
    ctx.drawImage(spr.body, this.x - HEAL_SPR_R, this.y + bob - HEAL_SPR_R, HEAL_SPR_R * 2, HEAL_SPR_R * 2);
  }
}

// ===== Мир =====
function randomPointInDisk(radius, cx = 0, cy = 0) {
  const angle = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * radius;
  return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
}

// Точка в кольце от minR до maxR вокруг центра: боты не появляются рядом с игроком.
function randomPointInRing(minR, maxR, cx = 0, cy = 0) {
  const angle = Math.random() * Math.PI * 2;
  const r = Math.sqrt(rand(minR * minR, maxR * maxR));
  return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
}

const MIN_BOT_SPAWN_DIST = 900;

function createBotAt(x, y, usedNames) {
  const botName = generateRandomName(usedNames);
  const botColor = BOT_COLORS[Math.floor(Math.random() * BOT_COLORS.length)];
  const p = new Player(x, y, false, botName, botColor);
  // Без неуязвимости: новый бот сразу твёрдый, сквозь него нельзя пройти.
  p.invuln = 0;
  p.temp = rand(0, BOT_START_TEMP_MAX);
  p.maxTemp = p.temp;
  return p;
}

function createInitialWorld() {
  for (let i = 0; i < INITIAL_ZONES; i++) {
    const pt = randomPointInDisk(INITIAL_WORLD_RADIUS, 0, 0);
    zones.push(new CoolZone(pt.x, pt.y));
  }
  for (let i = 0; i < INITIAL_HEALS; i++) {
    const pt = randomPointInDisk(INITIAL_WORLD_RADIUS, 0, 0);
    heals.push(new HealOrb(pt.x, pt.y));
  }
  const usedNames = new Set([currentNick]);
  const botPalette = [...BOT_COLORS].sort(() => Math.random() - 0.5);
  for (let i = 0; i < BOT_COUNT; i++) {
    // Игрок стартует в центре (0, 0), поэтому боты спавнятся не ближе MIN_BOT_SPAWN_DIST.
    const pt = randomPointInRing(MIN_BOT_SPAWN_DIST, INITIAL_WORLD_RADIUS, 0, 0);
    const p = createBotAt(pt.x, pt.y, usedNames);
    p.color = botPalette[i % botPalette.length];
    players.push(p);
  }
}

let streamTimer = 0;

function maintainInfiniteWorld(dt) {
  if (!player || player.dead) return;

  streamTimer -= dt;
  if (streamTimer > 0) return;
  streamTimer = 0.25;

  // Чистка далёкого мира и подсчёт ближних объектов — за один проход,
  // без промежуточных массивов.
  const CULL_DIST = STREAM_RADIUS * 1.8;
  const cull2 = CULL_DIST * CULL_DIST;
  const stream2 = STREAM_RADIUS * STREAM_RADIUS;
  const px = player.x;
  const py = player.y;

  let n = 0;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (dist2(z.x, z.y, px, py) < cull2) zones[n++] = z;
  }
  zones.length = n;
  n = 0;
  for (let i = 0; i < heals.length; i++) {
    const h = heals[i];
    if (dist2(h.x, h.y, px, py) < cull2) heals[n++] = h;
  }
  heals.length = n;
  n = 0;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.isPlayer || p.dead || dist2(p.x, p.y, px, py) < cull2) players[n++] = p;
  }
  players.length = n;

  const usedNames = new Set();
  let nearbyBots = 0;
  let nearbyZones = 0;
  let nearbyHeals = 0;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    usedNames.add(p.name);
    if (!p.dead && !p.isPlayer && dist2(p.x, p.y, px, py) <= stream2) nearbyBots++;
  }
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (dist2(z.x, z.y, px, py) <= stream2) nearbyZones++;
  }
  for (let i = 0; i < heals.length; i++) {
    const h = heals[i];
    if (h.timer <= 0 && dist2(h.x, h.y, px, py) <= stream2) nearbyHeals++;
  }

  if (nearbyBots < BOT_COUNT) {
    const need = BOT_COUNT - nearbyBots;
    for (let i = 0; i < Math.min(need, 2); i++) {
      const pt = randomPointInRing(MIN_BOT_SPAWN_DIST, EXTRA_SPAWN_RADIUS, px, py);
      players.push(createBotAt(pt.x, pt.y, usedNames));
    }
  }

  const targetZonesNearby = 14;
  if (nearbyZones < targetZonesNearby) {
    for (let i = 0; i < 2; i++) {
      const pt = randomPointInDisk(EXTRA_SPAWN_RADIUS, px, py);
      zones.push(new CoolZone(pt.x, pt.y));
    }
  }

  const targetHealsNearby = 26;
  if (nearbyHeals < targetHealsNearby) {
    for (let i = 0; i < 3; i++) {
      const pt = randomPointInDisk(EXTRA_SPAWN_RADIUS, px, py);
      heals.push(new HealOrb(pt.x, pt.y));
    }
  }
}

// ===== Состояние игры =====
let players = [];
let zones = [];
let heals = [];
let player = null;
let running = false;
let gameEnded = true;
let gameStartTime = 0;
let deathFeed = [];
let currentNick = 'Игрок';
let paused = false;
let reviveUsed = false;
let adPausedGame = false;
let gamesSinceAd = 0;
let gameStartingWithAd = false;
let interstitialShownThisSession = false;
const AD_EVERY_GAMES = 3;

// Мосты для внешних модулей (mobile.js, yandex.js)
window.getGameState = function () {
  return {
    running,
    paused,
    gameEnded,
    started: !!player,
    controls: settings.controls,
    inMenu: !document.getElementById('mainMenu').classList.contains('hidden'),
    multiplayer: !!(window.Multiplayer && Multiplayer.active)
  };
};

window.onAdOpen = function () {
  adPausedGame = running && !paused && !gameEnded;
  if (adPausedGame) paused = true;
  muteAudio();
  Platform.gameplayStop();
};

window.onAdClose = function () {
  unmuteAudio();
  if (adPausedGame) {
    paused = false;
    lastTime = performance.now();
    Platform.gameplayStart();
  }
  adPausedGame = false;
};

window.onYandexPause = function () {
  if (running && !gameEnded && !paused) openPauseMenu();
};

// RuStore (Android-сборка через Cordova): приложение свернули или вернули.
window.onAppPause = function () {
  if (running && !gameEnded && !paused) openPauseMenu();
};

window.onAppResume = function () {
  try {
    if (audioCtx && audioCtx.state === 'suspended' && !adPausedGame) audioCtx.resume().catch(() => {});
  } catch (e) {}
  if (running && !paused) lastTime = performance.now();
};

// Системная кнопка «Назад» в Android: закрыть верхнее меню или поставить паузу.
// Возвращает true, если нажатие обработано (тогда приложение не закрывается).
window.onAppBack = function () {
  const kind = topModal();
  if (kind) {
    backGuard = false;
    closeModalByKind(kind);
    return true;
  }
  if (running && !gameEnded) {
    openPauseMenu();
    return true;
  }
  return false;
};

// ===== Снег =====
let menuSnow = null;
let pauseSnow = null;

function initSnow() {
  if (typeof createSnowfall !== 'function') return;
  const menuCanvas = document.getElementById('menuSnow');
  const pauseCanvas = document.getElementById('pauseSnow');
  if (menuCanvas) menuSnow = createSnowfall(menuCanvas, { density: 0.00022, maxFlakes: 180, speed: 1 });
  if (pauseCanvas) pauseSnow = createSnowfall(pauseCanvas, { density: 0.0009, maxFlakes: 60, speed: 0.8, minFlakes: 14 });
}

function updateSnow() {
  const menuOpen = !document.getElementById('mainMenu').classList.contains('hidden');
  const pauseOpen = document.getElementById('pauseModal').classList.contains('show');
  if (menuSnow) {
    if (menuOpen) menuSnow.start(); else menuSnow.stop();
  }
  if (pauseSnow) {
    if (pauseOpen) {
      pauseSnow.resize();
      pauseSnow.start();
      // Карточка паузы появляется с анимацией масштаба — пересчитываем размер после неё.
      setTimeout(() => {
        if (document.getElementById('pauseModal').classList.contains('show')) pauseSnow.resize();
      }, 400);
    } else {
      pauseSnow.stop();
    }
  }
}

// ===== Игра =====
function initGame() {
  player = new Player(0, 0, true, currentNick, settings.color);
  players = [player];
  zones = [];
  heals = [];

  createInitialWorld();

  particles = [];
  rings = [];
  flashes = [];
  debris = [];
  dmgNumbers = [];

  deathFeed = [];
  renderDeathFeed();

  running = true;
  paused = false;
  gameEnded = false;
  reviveUsed = false;
  gamesSinceAd++;
  incrementSessionCount();
  interstitialShownThisSession = false;
  streamTimer = 0;
  gameStartTime = performance.now();
  document.getElementById('resultModal').classList.remove('show');
  document.getElementById('pauseModal').classList.remove('show');
  document.getElementById('settingsModal').classList.remove('show');
  document.getElementById('rulesModal').classList.remove('show');
  updateSnow();
  Platform.gameplayStart();
  syncBackGuard();
}

// Фулскрин между играми: показываем после каждых трёх матчей,
// если предыдущий ролик уже закрыт.
function continueAfterAd(cb) {
  if (gameStartingWithAd) return;
  if (!Platform.canShowFullscreenAd() || gamesSinceAd < AD_EVERY_GAMES) {
    cb();
    return;
  }
  gameStartingWithAd = true;
  gamesSinceAd = 0;
  Platform.showFullscreenAd(() => {
    gameStartingWithAd = false;
    cb();
  });
}

function restartGame() {
  if (gameStartingWithAd || Platform.isAdInProgress()) return;
  if (!player) {
    startFromMenu();
    return;
  }
  initAudio();
  Platform.gameplayStop();
  const go = () => {
    // Если игрок за время рекламы вышел в меню, матч не запускаем.
    if (!document.getElementById('mainMenu').classList.contains('hidden')) return;
    initGame();
    lastTime = performance.now();
    startLoop();
  };
  continueAfterAd(go);
}

function onRestartFromResult() {
  // В мультиплеере «Играть снова» — возрождение в той же комнате.
  if (window.Multiplayer && Multiplayer.active) {
    if (!Multiplayer.respawn()) return;
    document.getElementById('resultModal').classList.remove('show');
    gameEnded = false;
    running = true;
    paused = false;
    Platform.gameplayStart();
    lastTime = performance.now();
    perfLast = 0;
    startLoop();
    syncBackGuard();
    return;
  }
  restartGame();
}

// ===== Меню =====
// Показываем или прячем ошибку ника под полем ввода.
function showNickError(message) {
  const el = document.getElementById('nickError');
  const input = document.getElementById('nickInput');
  if (el) {
    el.textContent = message || '';
    el.classList.toggle('show', !!message);
  }
  if (input) input.classList.toggle('invalid', !!message);
}

function clearNickError() {
  showNickError('');
}

// Проверяет ник из меню и запоминает его. Возвращает null, если ник неверный.
function readNickFromMenu() {
  const input = document.getElementById('nickInput');
  const raw = input ? input.value : '';
  const check = window.Nickname
    ? Nickname.check(raw)
    : { ok: true, value: String(raw || '') };
  if (!check.ok) {
    showNickError(t(check.error));
    return null;
  }
  clearNickError();
  if (input && input.value !== check.value) input.value = check.value;
  let nick = (check.value || '').trim();
  if (nick.length === 0) nick = t('defaultNick');
  nick = nick.slice(0, 14);
  currentNick = nick;
  try { localStorage.setItem('burnout_nick', nick); } catch (e) {}
  return nick;
}

function startFromMenu() {
  initAudio();
  const nick = readNickFromMenu();
  if (nick === null) return;

  if (gameStartingWithAd || Platform.isAdInProgress()) return;
  continueAfterAd(() => {
    document.getElementById('mainMenu').classList.add('hidden');
    document.getElementById('ingameSettingsIcon').style.display = 'flex';
    initGame();
    updateSnow();
    lastTime = performance.now();
    startLoop();
    Platform.ready();
  });
}

// ===== Мультиплеер: выбор сервера, комнаты и вход из меню =====
let mpModalStep = 'region';
let mpModalRegion = 'eu';

function applyMpModalTexts() {
  const title = document.getElementById('mpRegionTitle');
  const hint = document.getElementById('mpRegionHint');
  const action = document.getElementById('mpRegionAction');
  if (title) title.textContent = t(mpModalStep === 'room' ? 'mpRoomTitle' : 'mpRegionTitle');
  if (hint) hint.textContent = t(mpModalStep === 'room' ? 'mpRoomHint' : 'mpRegionHint');
  if (action) action.textContent = t('mpRegionBack');
}

function savedMpRegion() {
  try { return localStorage.getItem('burnout_mp_region') || 'eu'; } catch (e) { return 'eu'; }
}

function savedMpRoom() {
  try {
    const n = parseInt(localStorage.getItem('burnout_mp_room') || '1', 10);
    return n >= 1 && n <= 10 ? n : 1;
  } catch (e) { return 1; }
}

function renderMpRegions() {
  mpModalStep = 'region';
  applyMpModalTexts();
  const list = document.getElementById('mpRegionList');
  const roomList = document.getElementById('mpRoomList');
  if (roomList) roomList.hidden = true;
  if (list) list.hidden = false;
  if (!list || !window.Multiplayer || !Multiplayer.regions) return;
  const saved = savedMpRegion();
  list.innerHTML = '';
  Multiplayer.regions.forEach(r => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mp-region-btn' + (r.available ? '' : ' soon') + (r.id === saved ? ' selected' : '');
    btn.dataset.region = r.id;
    btn.disabled = !r.available;
    const name = t(r.key);
    btn.innerHTML = '<span class="mp-region-name">' + escapeHtml(name) + '</span>' +
      (r.available ? '' : '<span class="mp-region-soon">' + escapeHtml(t('mpRegionSoon')) + '</span>');
    btn.addEventListener('click', () => openMpRooms(r.id));
    list.appendChild(btn);
  });
}

function openMpRooms(regionId, silent) {
  const region = window.Multiplayer && Multiplayer.regions
    ? Multiplayer.regions.find(r => r.id === regionId) : null;
  if (!region || !region.available) return;
  mpModalStep = 'room';
  mpModalRegion = regionId;
  const list = document.getElementById('mpRegionList');
  const roomList = document.getElementById('mpRoomList');
  if (list) list.hidden = true;
  if (!roomList) return;
  roomList.hidden = false;
  applyMpModalTexts();
  const saved = savedMpRoom();
  roomList.innerHTML = '';
  for (let room = 1; room <= 10; room++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mp-room-btn' + (room === saved ? ' selected' : '');
    btn.dataset.room = String(room);
    btn.innerHTML = '<span class="mp-room-name">' + escapeHtml(t('mpRoom', { n: room })) + '</span>' +
      '<span class="mp-room-count" data-room="' + room + '"></span>';
    btn.addEventListener('click', () => joinMpRoom(regionId, room));
    roomList.appendChild(btn);
  }
  refreshMpRoomCounts(region);
}

// Число игроков в комнатах берём из /health сервера. Если сервер недоступен,
// список комнат всё равно работает: счётчики просто останутся пустыми.
function refreshMpRoomCounts(region) {
  if (!region || typeof fetch !== 'function') return;
  if (!window.Multiplayer || typeof Multiplayer.urlFor !== 'function') return;
  const wsUrl = Multiplayer.urlFor(region.id);
  if (!wsUrl) return;
  const base = wsUrl.replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:');
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, 4000);
  fetch(base + '/health', ctrl ? { signal: ctrl.signal } : {})
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      clearTimeout(timer);
      if (!data || !Array.isArray(data.roomList)) return;
      if (mpModalStep !== 'room' || mpModalRegion !== region.id) return;
      data.roomList.forEach(item => {
        const el = document.querySelector('#mpRoomList .mp-room-count[data-room="' + item.id + '"]');
        if (el) el.textContent = t('mpRoomCount', { n: item.players });
      });
    })
    .catch(() => { clearTimeout(timer); });
}

function startMultiplayerFromMenu() {
  initAudio();
  const nick = readNickFromMenu();
  if (nick === null) return;
  if (!window.Multiplayer) return;
  renderMpRegions();
  document.getElementById('mpRegionModal').classList.add('show');
  syncBackGuard();
}

function closeMpRegionModal() {
  document.getElementById('mpRegionModal').classList.remove('show');
  syncBackGuard();
}

// Кнопка «Назад»: из списка комнат — к выбору сервера, из серверов — закрыть.
function mpRegionBack() {
  if (mpModalStep === 'room') {
    renderMpRegions();
  } else {
    closeMpRegionModal();
  }
}

function joinMpRoom(regionId, room) {
  if (!window.Multiplayer) return;
  document.getElementById('mpRegionModal').classList.remove('show');
  const nick = readNickFromMenu();
  if (nick === null) return;
  try { localStorage.setItem('burnout_mp_room', String(room)); } catch (e) {}
  document.getElementById('mainMenu').classList.add('hidden');
  document.getElementById('ingameSettingsIcon').style.display = 'flex';
  document.getElementById('resultModal').classList.remove('show');
  updateSnow();
  reviveUsed = false;
  incrementSessionCount();
  interstitialShownThisSession = false;
  syncBackGuard();
  Multiplayer.start({
    name: nick,
    color: settings.color,
    head: settings.head,
    trail: settings.trail,
    dash: settings.dash,
    region: regionId,
    room
  });
}

// ===== Кнопка «Назад» на телефоне =====
// Открытое меню добавляет запись в историю браузера. Нажатие «Назад»
// закрывает верхнее меню, как клавиша Esc.
let backGuard = false;

function topModal() {
  const isOpen = id => {
    const el = document.getElementById(id);
    return !!el && el.classList.contains('show');
  };
  if (isOpen('mpRegionModal')) return 'mpRegion';
  if (isOpen('cosmeticsModal')) return 'cosmetics';
  if (isOpen('settingsModal')) return 'settings';
  if (isOpen('rulesModal')) return 'rules';
  if (isOpen('resultModal')) return 'result';
  if (isOpen('pauseModal')) return 'pause';
  return null;
}

function closeModalByKind(kind) {
  if (kind === 'mpRegion') closeMpRegionModal();
  else if (kind === 'cosmetics') closeCosmetics();
  else if (kind === 'settings') closeSettings();
  else if (kind === 'rules') closeRules();
  else if (kind === 'result') exitToMainMenu();
  else if (kind === 'pause') closePauseMenu();
}

// Приводит историю в соответствие с открытыми меню.
function syncBackGuard() {
  const open = !!topModal();
  if (open && !backGuard) {
    try {
      history.pushState({ burnoutBack: 1 }, '');
      backGuard = true;
    } catch (e) {
      backGuard = false;
    }
  } else if (!open && backGuard) {
    backGuard = false;
    try { history.back(); } catch (e) {}
  }
}

window.addEventListener('popstate', () => {
  backGuard = false;
  const kind = topModal();
  if (!kind) return;
  closeModalByKind(kind);
  syncBackGuard();
});

function openSettings(from) {
  initAudio();
  settingsOpenedFrom = from || 'menu';
  applySettingsToUI();
  document.getElementById('settingsCloseBtn').textContent = t('btnDone');
  if (settingsOpenedFrom === 'pause') {
    document.getElementById('pauseModal').classList.remove('show');
  }
  document.getElementById('settingsModal').classList.add('show');
  updateSnow();
  syncBackGuard();
}

function closeSettings() {
  document.getElementById('settingsModal').classList.remove('show');
  if (settingsOpenedFrom === 'pause') {
    document.getElementById('pauseModal').classList.add('show');
  }
  updateSnow();
  syncBackGuard();
}

// Косметика меняется только в главном меню, до старта матча.
function openCosmetics() {
  if (running && !gameEnded) return;
  initAudio();
  initCosmeticsPickers();
  applySettingsToUI();
  document.getElementById('cosmeticsModal').classList.add('show');
  startCosPreview();
  syncBackGuard();
}

function closeCosmetics() {
  document.getElementById('cosmeticsModal').classList.remove('show');
  stopCosPreview();
  syncBackGuard();
}

function openRules() {
  initAudio();
  document.getElementById('rulesModal').classList.add('show');
  syncBackGuard();
}

function closeRules() {
  document.getElementById('rulesModal').classList.remove('show');
  syncBackGuard();
}

function openPauseMenu() {
  if (!running || gameEnded) return;
  if (window.Multiplayer && Multiplayer.active) Multiplayer.sendNeutralInput();
  paused = true;
  document.getElementById('pauseModal').classList.add('show');
  Platform.gameplayStop();
  updateSnow();
  syncBackGuard();
}

function closePauseMenu() {
  paused = false;
  document.getElementById('pauseModal').classList.remove('show');
  lastTime = performance.now();
  Platform.gameplayStart();
  updateSnow();
  syncBackGuard();
}

function exitToMainMenu() {
  if (window.Multiplayer) Multiplayer.disconnect();
  const wasRunning = running;
  paused = false;
  running = false;
  gameEnded = true;
  if (wasRunning) Platform.gameplayStop();
  document.getElementById('pauseModal').classList.remove('show');
  document.getElementById('settingsModal').classList.remove('show');
  document.getElementById('cosmeticsModal').classList.remove('show');
  stopCosPreview();
  document.getElementById('rulesModal').classList.remove('show');
  document.getElementById('resultModal').classList.remove('show');
  document.getElementById('mainMenu').classList.remove('hidden');
  document.getElementById('ingameSettingsIcon').style.display = 'none';
  initColorPicker();
  initCosmeticsPickers();
  applySettingsToUI();
  updateSnow();
  syncBackGuard();
  if (wasRunning) maybeShowInterstitialAd();
}

// ===== Лента смертей =====
function addDeathFeedEntry(html) {
  deathFeed.unshift(html);
  if (deathFeed.length > 3) deathFeed.length = 3;
  renderDeathFeed();
}

function renderDeathFeed() {
  const el = document.getElementById('deathFeed');
  if (!el) return;
  el.innerHTML = deathFeed.slice(0, 3).map(h => `<div class="death-row">${h}</div>`).join('');
  const card = document.getElementById('deathFeedCard');
  if (card) card.style.display = deathFeed.length ? '' : 'none';
}

// ===== Смерть =====
function onPlayerDeath(p, cause, killer) {
  if (cause === 'burnout') {
    addDeathFeedEntry(`<span class="df-victim">${escapeHtml(p.name)}</span> <span class="df-burn">${t('dfBurned')}</span>`);
    const vol = p.isPlayer ? 1 : spatialVolume(p.x, p.y);
    playBurnoutSound(p.isPlayer, vol, !p.isPlayer);
  } else {
    const killerName = killer ? escapeHtml(killer.name) : t('dfUnknown');
    addDeathFeedEntry(`<span class="df-killer">${killerName}</span> ${t('dfKilled')} <span class="df-victim">${escapeHtml(p.name)}</span>`);
    const vol = p.isPlayer ? 1 : spatialVolume(p.x, p.y);
    const isBotOnly = !p.isPlayer && !(killer && killer.isPlayer);
    playKillSound(p.isPlayer, killer && killer.isPlayer, vol, isBotOnly);
  }

  const colorRGB = hexToRgbStr(p.color);
  spawnDeathEffect(p.x, p.y, colorRGB, cause);

  if (p.isPlayer) {
    setTimeout(() => handlePlayerDeathWithAd(killer), 600);
  }
}

function handlePlayerDeathWithAd(killer) {
  if (gameEnded) return;
  endGame(killer);
}

// ===== Возрождение за рекламу =====
function grantRevive() {
  if (reviveUsed) return;
  if (!player || !player.dead) return;
  reviveUsed = true;
  player.dead = false;
  player.deathCause = null;
  player.lastAttacker = null;
  player.hp = MAX_HP;
  player.temp = 0;
  player.invuln = 2.5;
  gameEnded = false;
  running = true;
  paused = false;
  document.getElementById('resultModal').classList.remove('show');
  document.getElementById('mainMenu').classList.add('hidden');
  document.getElementById('ingameSettingsIcon').style.display = 'flex';
  Platform.gameplayStart();
  lastTime = performance.now();
  startLoop();
  syncBackGuard();
}

function grantReviveMp() {
  if (reviveUsed) return;
  if (!window.Multiplayer || !Multiplayer.active) return;
  if (!Multiplayer.respawn()) return;
  reviveUsed = true;
  const btn = document.getElementById('btnRevive');
  if (btn) btn.style.display = 'none';
  document.getElementById('resultModal').classList.remove('show');
  gameEnded = false;
  running = true;
  paused = false;
  Platform.gameplayStart();
  lastTime = performance.now();
  perfLast = 0;
  startLoop();
  syncBackGuard();
}

function tryReviveWithAd() {
  if (reviveUsed || gameStartingWithAd || Platform.isAdInProgress()) return;
  const btn = document.getElementById('btnRevive');
  if (btn) btn.disabled = true;
  const done = () => { if (btn) btn.disabled = false; };
  const isMp = !!(window.Multiplayer && Multiplayer.active);
  const grant = isMp ? grantReviveMp : grantRevive;
  // Если рекламы на площадке нет (сайт, RuStore), возрождение сразу бесплатное.
  if (!Platform.canShowRewardedAd()) { grant(); done(); return; }
  Platform.showRewardedAd(grant, done);
}

function incrementSessionCount() {
  try {
    const n = parseInt(localStorage.getItem('burnout_session_count') || '0', 10) + 1;
    localStorage.setItem('burnout_session_count', String(n));
  } catch (e) {}
}

function maybeShowInterstitialAd() {
  try {
    if (interstitialShownThisSession) return;
    const n = parseInt(localStorage.getItem('burnout_session_count') || '0', 10);
    if (n % 3 !== 0) return;
    if (!Platform.canShowInterstitialAd()) return;
    interstitialShownThisSession = true;
    Platform.showInterstitialAd(() => {});
  } catch (e) {}
}

// ===== Завершение игры =====
function endGame(killer) {
  if (gameEnded) return;
  gameEnded = true;
  running = false;
  paused = false;
  document.getElementById('pauseModal').classList.remove('show');
  document.getElementById('settingsModal').classList.remove('show');
  document.getElementById('rulesModal').classList.remove('show');
  updateSnow();
  Platform.gameplayStop();

  const survival = (performance.now() - gameStartTime) / 1000;
  const modal = document.getElementById('resultModal');
  const title = document.getElementById('modalTitle');
  const subtitle = document.getElementById('modalSubtitle');
  const statsGrid = document.getElementById('statsGrid');

  title.textContent = t('resultTitle');
  title.className = 'modal-title lose';
  if (player.deathCause === 'burnout') {
    subtitle.textContent = t('resultBurnout');
  } else {
    subtitle.textContent = t('resultKilled', {
      name: killer ? killer.name : t('resultOpponent')
    });
  }

  const aliveCount = players.filter(p => !p.dead).length;

  const stats = [
    { label: t('statPlace'), value: `${aliveCount + 1}`, cls: '' },
    { label: t('statTime'), value: fmtTime(survival), cls: '' },
    { label: t('statDamage'), value: Math.round(player.damageDealt), cls: 'good' },
    { label: t('statKills'), value: player.kills, cls: 'good' }
  ];

  statsGrid.innerHTML = stats.map(s => `
    <div class="stat-item">
      <span class="stat-label">${s.label}</span>
      <span class="stat-value ${s.cls}">${s.value}</span>
    </div>
  `).join('');

  const reviveBtn = document.getElementById('btnRevive');
  if (reviveBtn) {
    reviveBtn.style.display = reviveUsed ? 'none' : '';
    reviveBtn.disabled = false;
  }

  modal.classList.add('show');
  syncBackGuard();
  maybeShowInterstitialAd();
}

// ===== Смерть в мультиплеере =====
// Показываем то же меню поражения, что и в игре с ботами.
// «Играть снова» — возрождение в комнате, «Выйти в главное меню» — выход.
function showMpDeath(killer, cause) {
  if (gameEnded) return;
  gameEnded = true;
  // В мультиплеере каждая смерть даёт одну попытку возрождения за рекламу.
  reviveUsed = false;
  running = false;
  paused = false;
  document.getElementById('pauseModal').classList.remove('show');
  document.getElementById('settingsModal').classList.remove('show');
  document.getElementById('rulesModal').classList.remove('show');
  Platform.gameplayStop();

  const survival = (performance.now() - gameStartTime) / 1000;
  const modal = document.getElementById('resultModal');
  const title = document.getElementById('modalTitle');
  const subtitle = document.getElementById('modalSubtitle');
  const statsGrid = document.getElementById('statsGrid');

  title.textContent = t('resultTitle');
  title.className = 'modal-title lose';
  if (cause === 'burnout') {
    subtitle.textContent = t('resultBurnout');
  } else {
    subtitle.textContent = t('resultKilled', {
      name: killer && killer.name ? killer.name : t('resultOpponent')
    });
  }

  const aliveCount = players.filter(p => !p.dead).length;
  const stats = [
    { label: t('statPlace'), value: `${aliveCount + 1}`, cls: '' },
    { label: t('statTime'), value: fmtTime(survival), cls: '' },
    { label: t('statDamage'), value: Math.round(player.damageDealt || 0), cls: 'good' },
    { label: t('statKills'), value: player.kills, cls: 'good' }
  ];
  statsGrid.innerHTML = stats.map(s => `
    <div class="stat-item">
      <span class="stat-label">${s.label}</span>
      <span class="stat-value ${s.cls}">${s.value}</span>
    </div>
  `).join('');

  const reviveBtn = document.getElementById('btnRevive');
  if (reviveBtn) reviveBtn.style.display = '';
  if (reviveBtn) reviveBtn.disabled = false;
  modal.classList.add('show');
  syncBackGuard();
  maybeShowInterstitialAd();
}

// ===== Бой =====
let collisionEffectCooldown = 0;

function handleCombat(dt) {
  if (collisionEffectCooldown > 0) collisionEffectCooldown -= dt;

  if (player && !player.dead) player.combatAura = null;

  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    if (a.dead || a.invuln > 0) continue;
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      if (b.dead || b.invuln > 0) continue;

      const d = dist(a.x, a.y, b.x, b.y);
      if (d < a.radius + b.radius) {
        const overlap = (a.radius + b.radius) - d;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dd = Math.hypot(dx, dy) || 1;
        const pushX = (dx / dd) * (overlap / 2);
        const pushY = (dy / dd) * (overlap / 2);

        a.x -= pushX; a.y -= pushY;
        b.x += pushX; b.y += pushY;

        a.hitAnim = 1;
        b.hitAnim = 1;

        const tempDiff = a.temp - b.temp;
        if (Math.abs(tempDiff) >= MIN_TEMP_DIFF_FOR_DMG) {
          const hotter = tempDiff > 0 ? a : b;
          const colder = tempDiff > 0 ? b : a;
          // Боты бьют друг друга сильнее: так они чаще убивают друг друга.
          const botPair = !a.isPlayer && !b.isPlayer;
          const dmg = CONTACT_DPS * dt * (1 + Math.abs(tempDiff) / 60) * (botPair ? 1.6 : 1);
          colder.hp -= dmg;
          hotter.damageDealt += dmg;
          colder.lastAttacker = hotter;

          if (hotter.isPlayer) player.combatAura = 'hot';
          if (colder.isPlayer) player.combatAura = 'cold';

          if (colder.dmgPopupCooldown <= 0) {
            spawnDamageNumber(colder.x, colder.y - colder.radius - 10, dmg);
            colder.dmgPopupCooldown = 0.25;
          }

          if (collisionEffectCooldown <= 0 && (hotter.isPlayer || colder.isPlayer || Math.random() < 0.35)) {
            const midX = (a.x + b.x) / 2;
            const midY = (a.y + b.y) / 2;
            spawnCollisionEffect(midX, midY, tempDiff);
            const intensity = clamp(Math.abs(tempDiff) / 40, 0.4, 1.3);
            const isBotOnly = !hotter.isPlayer && !colder.isPlayer;
            playCollisionSound(intensity, tempDiff > 0, spatialVolume(midX, midY), isBotOnly);
            collisionEffectCooldown = 0.12;
          }
        } else {
          if (collisionEffectCooldown <= 0 && (a.isPlayer || b.isPlayer)) {
            const midX = (a.x + b.x) / 2;
            const midY = (a.y + b.y) / 2;
            spawnCollisionEffect(midX, midY, 0);
            playCollisionSound(0.4, false, spatialVolume(midX, midY), false);
            collisionEffectCooldown = 0.25;
          }
        }
      }
    }
  }

  for (const p of players) {
    if (!p.dead && p.hp <= 0) {
      p.dead = true;
      p.deathCause = 'combat';
      let killer = p.lastAttacker;
      if (!killer || killer === p || killer.dead) {
        killer = null;
        let bestDamage = -1;
        for (const other of players) {
          if (other === p || other.dead) continue;
          if (dist(p.x, p.y, other.x, other.y) < 120 && other.damageDealt > bestDamage) {
            bestDamage = other.damageDealt;
            killer = other;
          }
        }
      }
      if (killer && killer !== p) killer.kills++;
      onPlayerDeath(p, 'combat', killer);
    }
  }
}

// ===== Рендер =====
// На телефоне экран маленький, поэтому картинка немного уменьшается.
// Нижний предел поднят: фишки должны быть хорошо видны.
function cameraZoom() {
  if (!IS_TOUCH) return 1;
  return Math.max(0.72, Math.min(1, H / 660));
}

// Список живых игроков для отрисовки: один массив на всю игру, без мусора.
const aliveBuffer = [];

function render() {
  ctx.setTransform(PIXEL_RATIO, 0, 0, PIXEL_RATIO, 0, 0);
  ctx.fillStyle = '#0a0a12';
  ctx.fillRect(0, 0, W, H);

  const camX = player.x;
  const camY = player.y;
  const zoom = cameraZoom();

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  if (settings.grid) drawGrid(camX, camY, zoom);

  // Видимая область в мировых координатах: всё за её краем не рисуем.
  const halfW = W / 2 / zoom;
  const halfH = H / 2 / zoom;
  const left = camX - halfW;
  const right = camX + halfW;
  const top = camY - halfH;
  const bottom = camY + halfH;

  for (const z of zones) {
    if (z.x + z.r < left || z.x - z.r > right || z.y + z.r < top || z.y - z.r > bottom) continue;
    z.draw();
  }
  for (const h of heals) {
    if (h.x + 30 < left || h.x - 30 > right || h.y + 30 < top || h.y - 30 > bottom) continue;
    h.draw();
  }

  aliveBuffer.length = 0;
  for (const p of players) if (!p.dead) aliveBuffer.push(p);
  aliveBuffer.sort((a, b) => a.temp - b.temp);
  for (const p of aliveBuffer) {
    const m = p.radius * 2 + 60;   // запас на имя, аксессуар и свечение
    if (p.x + m < left || p.x - m > right || p.y + m < top || p.y - m > bottom) continue;
    p.draw();
  }

  for (const p of aliveBuffer) {
    if (p === player) continue;
    const m = p.radius * 2 + 60;
    if (p.x + m < left || p.x - m > right || p.y + m < top || p.y - m > bottom) continue;
    const r = p.radius;
    const barW = r * 1.6;
    const barH = 3;
    const barX = p.x - barW / 2;
    const barY = p.y + r + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(barX, barY, barW, barH);
    const hr = p.temp / BURNOUT_TEMP;
    ctx.fillStyle = `rgb(${Math.floor(78 + hr * 177)}, ${Math.floor(205 - hr * 135)}, ${Math.floor(196 - hr * 136)})`;
    ctx.fillRect(barX, barY, barW * hr, barH);
  }

  renderEffects(left, right, top, bottom);

  ctx.restore();
}

// Сетка — готовый повторяющийся узор 100×100: одна заливка вместо десятков
// линий за кадр.
let gridPattern = null;
function getGridPattern() {
  if (gridPattern !== null) return gridPattern || null;
  gridPattern = false;
  try {
    const c = document.createElement('canvas');
    c.width = 100;
    c.height = 100;
    const cc = c.getContext('2d');
    cc.strokeStyle = 'rgba(255,255,255,0.03)';
    cc.lineWidth = 1;
    cc.beginPath();
    cc.moveTo(0.5, 0);
    cc.lineTo(0.5, 100);
    cc.moveTo(0, 0.5);
    cc.lineTo(100, 0.5);
    cc.stroke();
    gridPattern = ctx.createPattern(c, 'repeat') || false;
  } catch (e) {
    gridPattern = false;
  }
  return gridPattern || null;
}

function drawGrid(camX, camY, zoom) {
  const pat = getGridPattern();
  if (!pat) return;
  const halfW = W / 2 / zoom;
  const halfH = H / 2 / zoom;
  ctx.fillStyle = pat;
  ctx.fillRect(camX - halfW, camY - halfH, halfW * 2, halfH * 2);
}

// ===== Мини-карта =====
function renderMinimap() {
  const mctx = minimapCtx;
  const size = MINIMAP_SIZE;
  const range = MINIMAP_RANGE;
  const scale = size / (range * 2);

  mctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  mctx.clearRect(0, 0, size, size);
  mctx.fillStyle = 'rgba(10, 10, 20, 0.9)';
  mctx.fillRect(0, 0, size, size);

  mctx.strokeStyle = 'rgba(255,255,255,0.05)';
  mctx.lineWidth = 1;
  const gridStep = 500;
  const gridStepPx = gridStep * scale;
  const offsetX = (player.x % gridStep) * scale;
  const offsetY = (player.y % gridStep) * scale;
  // Вся сетка — одним путём и одним stroke вместо четырёх пачек линий.
  mctx.beginPath();
  for (let x = size / 2 - offsetX; x >= 0; x -= gridStepPx) {
    mctx.moveTo(x, 0); mctx.lineTo(x, size);
  }
  for (let x = size / 2 - offsetX; x <= size; x += gridStepPx) {
    mctx.moveTo(x, 0); mctx.lineTo(x, size);
  }
  for (let y = size / 2 - offsetY; y >= 0; y -= gridStepPx) {
    mctx.moveTo(0, y); mctx.lineTo(size, y);
  }
  for (let y = size / 2 - offsetY; y <= size; y += gridStepPx) {
    mctx.moveTo(0, y); mctx.lineTo(size, y);
  }
  mctx.stroke();

  const toMapX = (wx) => size / 2 + (wx - player.x) * scale;
  const toMapY = (wy) => size / 2 + (wy - player.y) * scale;

  // Все зоны — одним путём: одна заливка и одна обводка вместо сотен.
  mctx.beginPath();
  for (const z of zones) {
    const mx = toMapX(z.x), my = toMapY(z.y);
    const mr = z.r * scale;
    if (mx + mr < 0 || mx - mr > size || my + mr < 0 || my - mr > size) continue;
    mctx.moveTo(mx + mr, my);
    mctx.arc(mx, my, mr, 0, Math.PI * 2);
  }
  mctx.fillStyle = 'rgba(80, 180, 255, 0.25)';
  mctx.fill();
  mctx.strokeStyle = 'rgba(80, 180, 255, 0.5)';
  mctx.lineWidth = 1;
  mctx.stroke();

  mctx.beginPath();
  for (const h of heals) {
    if (h.timer > 0) continue;
    const mx = toMapX(h.x), my = toMapY(h.y);
    if (mx < 0 || mx > size || my < 0 || my > size) continue;
    mctx.moveTo(mx + 2.5, my);
    mctx.arc(mx, my, 2.5, 0, Math.PI * 2);
  }
  mctx.fillStyle = '#2ed573';
  mctx.fill();

  for (const p of players) {
    if (p.dead || p.isPlayer) continue;
    const mx = toMapX(p.x), my = toMapY(p.y);
    if (mx < 0 || mx > size || my < 0 || my > size) continue;
    mctx.beginPath();
    mctx.arc(mx, my, 3, 0, Math.PI * 2);
    mctx.fillStyle = p.color;
    mctx.fill();
  }

  mctx.beginPath();
  mctx.arc(size / 2, size / 2, 4.5, 0, Math.PI * 2);
  mctx.fillStyle = player.color;
  mctx.fill();
  mctx.strokeStyle = '#fff';
  mctx.lineWidth = 1.5;
  mctx.stroke();
}

// ===== Таблица лидеров =====
let lastLeaderboardHtml = '';

function updateLeaderboard() {
  const sorted = [...players]
    .filter(p => !p.dead)
    .sort((a, b) => {
      if (b.kills !== a.kills) return b.kills - a.kills;
      return a.name.localeCompare(b.name);
    });

  const top = sorted.slice(0, 5);
  const playerInTop = top.includes(player);

  let html = '';
  top.forEach((p, idx) => {
    html += `<div class="lb-row ${p.isPlayer ? 'player-row' : ''}">
      <span class="lb-rank">#${idx + 1}</span>
      <span class="lb-name">${escapeHtml(p.name)}</span>
      <span class="lb-score">${p.kills}</span>
    </div>`;
  });

  if (!playerInTop && player && !player.dead) {
    const rank = sorted.indexOf(player) + 1;
    html += `<div class="lb-row player-row">
      <span class="lb-rank">#${rank}</span>
      <span class="lb-name">${escapeHtml(player.name)}</span>
      <span class="lb-score">${player.kills}</span>
    </div>`;
  }

  if (html === lastLeaderboardHtml) return;
  lastLeaderboardHtml = html;
  const body = document.getElementById('lbBody');
  if (body) body.innerHTML = html;
}

// ===== HUD =====
let lbTimer = 0;

// DOM трогаем только когда число правда изменилось.
const hudEls = {};
const hudCache = { temp: null, width: null, dashCd: null };

function hudEl(id) {
  if (!hudEls[id]) hudEls[id] = document.getElementById(id);
  return hudEls[id];
}

function updateHUD(dt) {
  const tempPct = clamp(player.temp, 0, BURNOUT_TEMP);
  const tempInt = Math.round(tempPct);
  if (hudCache.temp !== tempInt) {
    hudCache.temp = tempInt;
    const el = hudEl('tempVal');
    if (el) el.textContent = tempInt;
  }

  const width = tempPct + '%';
  if (hudCache.width !== width) {
    hudCache.width = width;
    const bar = hudEl('tempBar');
    if (bar) bar.style.width = width;
  }

  // Кольцо перезарядки на кнопке рывка (телефон).
  const dashBtn = hudEl('dashBtn');
  if (dashBtn) {
    const cdRatio = clamp(player.dashCooldown / DASH_COOLDOWN, 0, 1);
    const q = Math.round(cdRatio * 40) / 40;
    if (hudCache.dashCd !== q) {
      hudCache.dashCd = q;
      dashBtn.style.setProperty('--dash-cd', q);
      dashBtn.classList.toggle('cooling', q > 0);
    }
  }

  lbTimer -= dt;
  if (lbTimer <= 0) {
    lbTimer = MOBILE ? 0.5 : 0.3;
    updateLeaderboard();
  }
}

// ===== Главный цикл =====
let lastTime = 0;
let rafId = 0;
let frameCounter = 0;

// Адаптивное разрешение: если телефон не тянет, снижаем масштаб канваса.
// Обратно не повышаем, чтобы картинка не мигала.
let perfLast = 0;
let perfAcc = 0;
function startLoop() {
  if (rafId) cancelAnimationFrame(rafId);
  perfLast = 0;
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
}

function loop(time) {
  rafId = requestAnimationFrame(loop);
  if (!running || paused || !player) return;

  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;

  // Мультиплеер: свой кадр (сервер считает бой и смерти).
  if (window.Multiplayer && Multiplayer.active) {
    Multiplayer.frame(dt, time);
    return;
  }

  for (const z of zones) z.update(dt);
  for (const h of heals) h.update(dt);
  for (const p of players) p.update(dt, zones, heals);
  handleCombat(dt);

  for (let i = players.length - 1; i >= 0; i--) {
    const p = players[i];
    if (p.isPlayer || !p.dead) continue;
    p.removeTimer = (typeof p.removeTimer === 'number' ? p.removeTimer : 1.2) - dt;
    if (p.removeTimer <= 0) players.splice(i, 1);
  }

  updateEffects(dt);
  maintainInfiniteWorld(dt);

  render();
  // Мини-карте хватает 30 обновлений в секунду (на телефоне — 20).
  frameCounter++;
  if (frameCounter % MINIMAP_EVERY === 0) renderMinimap();
  updateHUD(dt);
}

// ===== Инициализация =====
loadSettings();
initFullscreenSetting();

// Смена языка: обновляем тексты, которые строит JS, а не разметка.
window.onLanguageChanged = function () {
  if (!window.I18N) return;
  initLangSelect();
  initControlSelect();
  initCosmeticsPickers();
  applySettingsToUI();
  if (window.Multiplayer && typeof Multiplayer.onLanguageChanged === 'function') {
    Multiplayer.onLanguageChanged();
  }
  const mpModal = document.getElementById('mpRegionModal');
  if (mpModal && mpModal.classList.contains('show')) {
    if (mpModalStep === 'room') openMpRooms(mpModalRegion, true);
    else renderMpRegions();
  }
};

if (window.I18N) I18N.setLang(settings.lang);
initLangSelect();
initControlSelect();
applySettingsToUI();
initColorPicker();
initCosmeticsPickers();
initSnow();
document.getElementById('ingameSettingsIcon').style.display = 'none';

// На телефоне нет клавиатуры: подсказка про Enter и Esc не нужна.
if (IS_TOUCH) {
  const resultHint = document.querySelector('#resultModal .modal-hint');
  if (resultHint) resultHint.style.display = 'none';
}

const savedNick = (() => {
  try { return localStorage.getItem('burnout_nick') || ''; } catch (e) { return ''; }
})();
document.getElementById('nickInput').value = savedNick;

// Ник: сразу убираем посторонние символы и ошибку от прошлой попытки.
document.getElementById('nickInput').addEventListener('input', e => {
  if (window.Nickname) {
    const clean = Nickname.sanitize(e.target.value);
    if (clean !== e.target.value) e.target.value = clean;
  }
  clearNickError();
});

updateSnow();

// Площадка (Яндекс Игры, RuStore или обычный сайт) выбирается в js/platform.js.
// Здесь только общий код: он одинаков для всех площадок.
Platform.init().then(() => {
  Platform.ready();
  if (!savedNick) {
    const name = Platform.getPlayerName();
    if (name) document.getElementById('nickInput').value = name.slice(0, 14);
  }
  Platform.loadPlayerData(['settings']).then(data => {
    if (data && data.settings) applyCloudSettings(data.settings);
  }).catch(() => {});
});

window.addEventListener('pointerdown', () => { Platform.init().then(() => Platform.ready()); }, { once: true });
window.addEventListener('keydown', () => { Platform.init().then(() => Platform.ready()); }, { once: true });

// Перед закрытием страницы сразу отправляем настройки в облако площадки.
window.addEventListener('pagehide', () => {
  Platform.flushPlayerData();
});
