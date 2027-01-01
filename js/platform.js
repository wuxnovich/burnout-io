// ===== Платформа =====
// Одна точка входа для всех площадок. game.js и multiplayer.js обращаются
// только сюда, а SDK каждой площадки лежит в своём файле и не мешает другим:
//   js/yandex.js  — Яндекс Игры
//   js/rustore.js — RuStore (Android-сборка через Cordova)
// Позже сюда же добавляются GetApps, VK Игры, Одноклассники: новый файл
// с теми же методами и одна строка в PLATFORMS.
// Если игра открыта как обычная веб-страница, работает пустой веб-адаптер.
const Platform = (() => {
  // Порядок важен: Android-приложение RuStore проверяем раньше Яндекса.
  const PLATFORMS = [
    {
      id: 'rustore',
      // Cordova-приложение: window.cordova появляется после cordova.js.
      detect: () => typeof window.cordova !== 'undefined' && typeof RuStoreSDK !== 'undefined',
      sdk: () => RuStoreSDK
    },
    {
      id: 'yandex',
      // Внутри площадки Яндекс Игр всегда определён YandexGamesSDKEnvironment.
      detect: () => typeof window.YandexGamesSDKEnvironment !== 'undefined' && typeof YandexSDK !== 'undefined',
      sdk: () => YandexSDK
    }
  ];

  // Веб-страница без площадки: всё работает, рекламы и облака нет.
  const WEB = {
    id: 'web',
    init: () => Promise.resolve(null),
    ready: () => {},
    gameplayStart: () => {},
    gameplayStop: () => {},
    isAvailable: () => false,
    getPlayerName: () => '',
    loadPlayerData: () => Promise.resolve(null),
    savePlayerData: () => {},
    flushPlayerData: () => {},
    getLang: () => 'ru',
    isAdInProgress: () => false,
    canShowFullscreenAd: () => false,
    showFullscreenAd: cb => { if (cb) cb(false); },
    canShowRewardedAd: () => false,
    showRewardedAd: (onReward, onClose) => { if (onClose) onClose(); },
    canShowInterstitialAd: () => false,
    showInterstitialAd: (onClose) => { if (onClose) onClose(); }
  };

  let adapter = null;
  let initPromise = null;
  let inited = false;
  let active = null;

  function pick() {
    for (let i = 0; i < PLATFORMS.length; i++) {
      const p = PLATFORMS[i];
      try {
        if (p.detect()) return p;
      } catch (e) {}
    }
    return null;
  }

  // Инициализация выбранной площадки. Вызывается один раз при загрузке игры.
  // Если площадку не нашли (обычный сайт), остаётся веб-адаптер.
  function init() {
    if (initPromise) return initPromise;
    active = pick();
    if (!active) {
      adapter = WEB;
      inited = true;
      initPromise = Promise.resolve(null);
      return initPromise;
    }
    adapter = active.sdk();
    initPromise = Promise.resolve(adapter.init()).then(res => {
      inited = true;
      return res;
    }).catch(() => null);
    return initPromise;
  }

  // До init() методы работают через веб-адаптер, чтобы не было ошибок.
  function get() {
    return adapter || WEB;
  }

  function id() {
    if (!inited) init();
    return active ? active.id : 'web';
  }

  function call(method, args) {
    const a = get();
    try {
      if (typeof a[method] === 'function') return a[method].apply(a, args || []);
    } catch (e) {}
    return undefined;
  }

  return {
    init,
    id,
    // Отдаём адаптер площадки (например, для платежей RuStore: Platform.rustore).
    rustore: () => (id() === 'rustore' ? RuStoreSDK : null),
    yandex: () => (id() === 'yandex' ? YandexSDK : null),
    ready: () => call('ready'),
    gameplayStart: () => call('gameplayStart'),
    gameplayStop: () => call('gameplayStop'),
    isAvailable: () => !!call('isAvailable'),
    getPlayerName: () => call('getPlayerName') || '',
    loadPlayerData: keys => Promise.resolve(call('loadPlayerData', [keys])).catch(() => null),
    savePlayerData: data => call('savePlayerData', [data]),
    flushPlayerData: () => call('flushPlayerData'),
    getLang: () => call('getLang') || 'ru',
    isAdInProgress: () => !!call('isAdInProgress'),
    canShowFullscreenAd: () => !!call('canShowFullscreenAd'),
    showFullscreenAd: cb => call('showFullscreenAd', [cb]),
    canShowRewardedAd: () => !!call('canShowRewardedAd'),
    showRewardedAd: (onReward, onClose) => call('showRewardedAd', [onReward, onClose]),
    canShowInterstitialAd: () => !!call('canShowInterstitialAd'),
    showInterstitialAd: (onClose) => call('showInterstitialAd', [onClose])
  };
})();
