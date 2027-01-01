// ===== Яндекс Игры SDK =====
// Все обращения к SDK собраны здесь. Если SDK нет (локальный запуск),
// игра работает как обычная веб-страница.
const YandexSDK = (() => {
  let sdk = null;
  let player = null;
  let initPromise = null;
  let readySent = false;
  let adInProgress = false;

  function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        if (!window.YaGames) return null;
        sdk = await window.YaGames.init();
        // Вне площадки Яндекс Игр SDK не имеет окружения и не работает.
        // Внутри Яндекса window.YandexGamesSDKEnvironment всегда определён.
        if (typeof window.YandexGamesSDKEnvironment === 'undefined') {
          sdk = null;
          return null;
        }
        // Внутри площадки сверху и снизу есть панели Яндекса.
        // Класс сдвигает HUD и кнопки внутрь, чтобы их не обрезало.
        try { document.body.classList.add('in-yandex'); } catch (e) {}
        try {
          player = await sdk.getPlayer({ scopes: false });
        } catch (e) {
          player = null;
        }
        try {
          sdk.on('game_api_pause', () => {
            if (typeof window.onYandexPause === 'function') window.onYandexPause();
          });
          sdk.on('game_api_resume', () => {
            if (typeof window.onYandexResume === 'function') window.onYandexResume();
          });
        } catch (e) {}
        return sdk;
      } catch (e) {
        sdk = null;
        return null;
      }
    })();
    return initPromise;
  }

  // Вызывать один раз, когда игра загрузилась: убирает экран загрузки Яндекса.
  function ready() {
    if (readySent) return;
    readySent = true;
    try {
      if (sdk && sdk.features && sdk.features.LoadingAPI) {
        sdk.features.LoadingAPI.ready();
      }
    } catch (e) {}
  }

  function gameplayStart() {
    try {
      if (sdk && sdk.features && sdk.features.GameplayAPI) {
        sdk.features.GameplayAPI.start();
      }
    } catch (e) {}
  }

  function gameplayStop() {
    try {
      if (sdk && sdk.features && sdk.features.GameplayAPI) {
        sdk.features.GameplayAPI.stop();
      }
    } catch (e) {}
  }

  function isAvailable() {
    return !!sdk;
  }

  function getPlayerName() {
    try {
      if (player && player.getName) return player.getName() || '';
    } catch (e) {}
    return '';
  }

  // ===== Данные игрока (запасное хранилище настроек) =====
  // Внутри Яндекс Игр localStorage может быть недоступен, поэтому настройки
  // дублируются в профиль игрока через SDK.
  let saveDataTimer = 0;
  let pendingData = null;

  function loadPlayerData(keys) {
    return new Promise(resolve => {
      try {
        if (!player || !player.getData) { resolve(null); return; }
        const res = player.getData(keys);
        if (res && typeof res.then === 'function') {
          res.then(data => resolve(data || null)).catch(() => resolve(null));
        } else {
          resolve(res || null);
        }
      } catch (e) {
        resolve(null);
      }
    });
  }

  function sendPendingData(flush) {
    if (!pendingData || !player || !player.setData) return;
    clearTimeout(saveDataTimer);
    const payload = pendingData;
    pendingData = null;
    try {
      const res = player.setData(payload, !!flush);
      if (res && res.catch) res.catch(() => {});
    } catch (e) {}
  }

  function savePlayerData(data) {
    if (!player || !player.setData) return;
    pendingData = Object.assign({}, pendingData || {}, data);
    clearTimeout(saveDataTimer);
    saveDataTimer = setTimeout(() => sendPendingData(false), 400);
  }

  function flushPlayerData() {
    sendPendingData(true);
  }

  function getLang() {
    try {
      if (sdk && sdk.environment && sdk.environment.i18n) {
        return sdk.environment.i18n.lang || 'ru';
      }
    } catch (e) {}
    return 'ru';
  }

  function isAdInProgress() {
    return adInProgress;
  }

  // Частоту показов фулскрина контролирует сама платформа Яндекс Игр.
  function canShowFullscreenAd() {
    return !!(sdk && sdk.adv && sdk.adv.showFullscreenAdv && !adInProgress);
  }

  function showFullscreenAd(onCloseCb) {
    if (!canShowFullscreenAd()) {
      if (onCloseCb) onCloseCb(false);
      return;
    }
    let finished = false;
    let opened = false;
    let stuckTimer = 0;
    const finish = (wasShown) => {
      if (finished) return;
      finished = true;
      clearTimeout(stuckTimer);
      adInProgress = false;
      if (onCloseCb) onCloseCb(wasShown);
    };
    adInProgress = true;
    gameplayStop();
    if (typeof window.onAdOpen === 'function') window.onAdOpen();
    // Страховка: если SDK не ответил и ролик не открылся, не даём игре зависнуть.
    stuckTimer = setTimeout(() => {
      if (opened || finished) return;
      if (typeof window.onAdClose === 'function') window.onAdClose();
      finish(false);
    }, 15000);
    try {
      sdk.adv.showFullscreenAdv({
        callbacks: {
          onOpen: () => {
            opened = true;
            clearTimeout(stuckTimer);
          },
          onClose: (wasShown) => {
            if (typeof window.onAdClose === 'function') window.onAdClose();
            finish(wasShown);
          },
          onError: () => {
            if (typeof window.onAdClose === 'function') window.onAdClose();
            finish(false);
          }
        }
      });
    } catch (e) {
      if (typeof window.onAdClose === 'function') window.onAdClose();
      finish(false);
    }
  }

  // Межстраничная реклама в Яндекс Играх — это showFullscreenAdv.
  // Отдельного метода interstitial нет, поэтому заглушки.
  function canShowInterstitialAd() {
    return false;
  }

  function showInterstitialAd(onClose) {
    if (onClose) onClose();
  }

  function canShowRewardedAd() {
    return !!(sdk && sdk.adv && sdk.adv.showRewardedVideo && !adInProgress);
  }

  function showRewardedAd(onReward, onClose) {
    if (!canShowRewardedAd()) {
      if (onClose) onClose();
      return;
    }
    let finished = false;
    let rewarded = false;
    let opened = false;
    let stuckTimer = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(stuckTimer);
      adInProgress = false;
      // Награда только после просмотра и закрытия ролика.
      if (rewarded && onReward) onReward();
      if (onClose) onClose();
    };
    adInProgress = true;
    gameplayStop();
    if (typeof window.onAdOpen === 'function') window.onAdOpen();
    // Страховка: если SDK не ответил и ролик не открылся, возвращаем кнопку.
    stuckTimer = setTimeout(() => {
      if (opened || finished) return;
      if (typeof window.onAdClose === 'function') window.onAdClose();
      finish();
    }, 15000);
    try {
      sdk.adv.showRewardedVideo({
        callbacks: {
          onOpen: () => {
            opened = true;
            clearTimeout(stuckTimer);
          },
          onRewarded: () => {
            rewarded = true;
          },
          onClose: () => {
            if (typeof window.onAdClose === 'function') window.onAdClose();
            finish();
          },
          onError: () => {
            if (typeof window.onAdClose === 'function') window.onAdClose();
            finish();
          }
        }
      });
    } catch (e) {
      if (typeof window.onAdClose === 'function') window.onAdClose();
      finish();
    }
  }

  return {
    init,
    ready,
    gameplayStart,
    gameplayStop,
    isAvailable,
    isAdInProgress,
    getPlayerName,
    loadPlayerData,
    savePlayerData,
    flushPlayerData,
    getLang,
    canShowFullscreenAd,
    showFullscreenAd,
    canShowInterstitialAd,
    showInterstitialAd,
    canShowRewardedAd,
    showRewardedAd
  };
})();
