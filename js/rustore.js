// ===== RuStore (Android-сборка через Cordova) =====
// Игра — веб-страница. Для RuStore её упаковывают в Android-приложение через
// Cordova (так же устроены HTML5-игры из Construct). Официальный плагин RuStore
// для HTML5-игр — ru.rustore.pay: он даёт объект cordova.plugins.RuStorePay
// (платежи, проверка установки RuStore, авторизация).
// В обычном браузере, на GitHub Pages и в Яндекс Играх Cordova нет,
// поэтому все методы здесь безопасно ничего не делают.
const RuStoreSDK = (() => {
  // ID товаров из RuStore Консоль (Монетизация). Сейчас товаров нет —
  // впишите свои, например: { noAds: 'burnout_no_ads' }.
  const PRODUCT_IDS = {};

  let initPromise = null;
  let pay = null;
  let listenersAdded = false;

  // Реклама (Yandex Mobile Ads) для Android-сборки.
  // Тестовый блок rewarded video; перед публикацией заменить на реальный R-M-XXXXXX-Y.
  // Демо-блоки для проверки. После теста заменить на реальные R-M-20780985-1 и R-M-20780985-2.
  const REWARDED_AD_UNIT = 'demo-rewarded-yandex';
  const INTERSTITIAL_AD_UNIT = 'demo-interstitial-yandex';
  let yandexAds = null;
  let rewardedLoaded = false;
  let rewardedLoading = false;
  let rewardedEarned = false;
  let rewardedResolver = null;
  let interstitialLoaded = false;
  let interstitialLoading = false;
  let interstitialResolver = null;
  let adInProgress = false;
  let yandexListenersAdded = false;

  function getPay() {
    if (pay) return pay;
    try {
      if (window.cordova && window.cordova.plugins && window.cordova.plugins.RuStorePay) {
        pay = window.cordova.plugins.RuStorePay;
      }
    } catch (e) {}
    return pay;
  }

  function isAvailable() {
    return typeof window.cordova !== 'undefined';
  }

  function isPayAvailable() {
    return !!getPay();
  }

  // ===== Общий интерфейс площадки (как у YandexSDK) =====
  // RuStore не требует экрана загрузки и не даёт рекламы в HTML5-игре,
  // поэтому эти методы пустые: игра сама увидит, что рекламы нет.
  function ready() {}
  function gameplayStart() {}
  function gameplayStop() {}

  function getPlayerName() {
    return '';
  }

  function loadPlayerData() {
    return Promise.resolve(null);
  }

  function savePlayerData() {}
  function flushPlayerData() {}

  function getLang() {
    try {
      const l = (navigator.language || 'ru').toLowerCase();
      return l.indexOf('en') === 0 ? 'en' : 'ru';
    } catch (e) {
      return 'ru';
    }
  }

  function isAdInProgress() {
    return adInProgress;
  }

  function canShowFullscreenAd() {
    return false;
  }

  function showFullscreenAd(onCloseCb) {
    if (onCloseCb) onCloseCb(false);
  }

  function getYandexAds() {
    if (yandexAds) return yandexAds;
    try {
      if (window.YandexAds) { yandexAds = window.YandexAds; console.log('YandexAds: found window.YandexAds'); }
      else if (window.cordova && window.cordova.plugins && window.cordova.plugins.YandexAds) { yandexAds = window.cordova.plugins.YandexAds; console.log('YandexAds: found cordova.plugins.YandexAds'); }
      else { console.log('YandexAds: not found'); }
    } catch (e) { yandexAds = null; console.log('YandexAds: error', e); }
    return yandexAds;
  }

  function addYandexListeners() {
    if (yandexListenersAdded) return;
    const ya = getYandexAds();
    if (!ya || !ya.events) return;
    yandexListenersAdded = true;
    const ev = ya.events.rewarded;
    window.addEventListener(ev.loaded, () => {
      console.log('YandexAds: rewarded loaded');
      rewardedLoaded = true;
      rewardedLoading = false;
    });
    window.addEventListener(ev.failedToLoad, (e) => {
      console.log('YandexAds: rewarded failed to load', e);
      rewardedLoaded = false;
      rewardedLoading = false;
    });
    window.addEventListener(ev.rewarded, () => {
      rewardedEarned = true;
    });
    window.addEventListener(ev.failedToShow, () => {
      adInProgress = false;
      rewardedLoaded = false;
      if (typeof rewardedResolver === 'function') {
        const r = rewardedResolver;
        rewardedResolver = null;
        try { r(false); } catch (e) {}
      }
      if (typeof window.onAdClose === 'function') window.onAdClose();
    });
    window.addEventListener(ev.dismissed, () => {
      const earned = rewardedEarned;
      rewardedEarned = false;
      rewardedLoaded = false;
      adInProgress = false;
      try { loadRewardedAd(); } catch (e) {}
      if (typeof rewardedResolver === 'function') {
        const r = rewardedResolver;
        rewardedResolver = null;
        try { r(earned); } catch (e) {}
      }
      if (typeof window.onAdClose === 'function') window.onAdClose();
    });

    // Interstitial
    const iev = ya.events.interstitial;
    window.addEventListener(iev.loaded, () => {
      interstitialLoaded = true;
      interstitialLoading = false;
    });
    window.addEventListener(iev.failedToLoad, () => {
      interstitialLoaded = false;
      interstitialLoading = false;
    });
    window.addEventListener(iev.failedToShow, () => {
      adInProgress = false;
      interstitialLoaded = false;
      if (typeof interstitialResolver === 'function') {
        const r = interstitialResolver;
        interstitialResolver = null;
        try { r(false); } catch (e) {}
      }
      if (typeof window.onAdClose === 'function') window.onAdClose();
    });
    window.addEventListener(iev.dismissed, () => {
      interstitialLoaded = false;
      adInProgress = false;
      try { loadInterstitialAd(); } catch (e) {}
      if (typeof interstitialResolver === 'function') {
        const r = interstitialResolver;
        interstitialResolver = null;
        try { r(true); } catch (e) {}
      }
      if (typeof window.onAdClose === 'function') window.onAdClose();
    });
  }

  function initYandexAds() {
    const ya = getYandexAds();
    console.log('initYandexAds: ya=', !!ya);
    if (!ya) return;
    try {
      const p = ya.init({ rewardedBlockId: REWARDED_AD_UNIT, interstitialBlockId: INTERSTITIAL_AD_UNIT });
      const afterInit = () => {
        console.log('YandexAds: afterInit');
        try { addYandexListeners(); } catch (e) { console.log('addYandexListeners error', e); }
        try { loadRewardedAd(); } catch (e) { console.log('loadRewardedAd error', e); }
        try { loadInterstitialAd(); } catch (e) { console.log('loadInterstitialAd error', e); }
      };
      if (p && typeof p.then === 'function') p.then(() => { console.log('YandexAds: init resolved'); afterInit(); }).catch(e => { console.log('YandexAds: init rejected', e); afterInit(); });
      else { console.log('YandexAds: init sync'); afterInit(); }
    } catch (e) {
      try { addYandexListeners(); } catch (err) {}
      try { loadRewardedAd(); } catch (err) {}
      try { loadInterstitialAd(); } catch (err) {}
    }
  }

  function loadRewardedAd() {
    const ya = getYandexAds();
    if (!ya || rewardedLoading || rewardedLoaded) return;
    rewardedLoading = true;
    try {
      console.log('YandexAds: loadRewardedVideo called');
      const p = ya.loadRewardedVideo();
      if (p && typeof p.then === 'function') {
        p.then(() => { console.log('YandexAds: loadRewardedVideo resolved'); }).catch((e) => { console.log('YandexAds: loadRewardedVideo rejected', e); rewardedLoading = false; });
      }
    } catch (e) { console.log('YandexAds: loadRewardedVideo throw', e); rewardedLoading = false; }
  }

  function loadInterstitialAd() {
    const ya = getYandexAds();
    if (!ya || interstitialLoading || interstitialLoaded) return;
    interstitialLoading = true;
    try {
      const p = ya.loadInterstitial();
      if (p && typeof p.then === 'function') {
        p.then(() => {}).catch(() => { interstitialLoading = false; });
      }
    } catch (e) { interstitialLoading = false; }
  }

  function canShowInterstitialAd() {
    return !!interstitialLoaded;
  }

  function showInterstitialAd(onClose) {
    const ya = getYandexAds();
    if (!ya || !interstitialLoaded) {
      if (onClose) onClose();
      return;
    }
    adInProgress = true;
    if (typeof window.onAdOpen === 'function') window.onAdOpen();
    interstitialResolver = (ok) => {
      if (onClose) onClose(ok);
    };
    try {
      const p = ya.showInterstitial();
      if (p && typeof p.then === 'function') {
        p.catch(() => {
          adInProgress = false;
          interstitialLoaded = false;
          if (typeof interstitialResolver === 'function') {
            const r = interstitialResolver;
            interstitialResolver = null;
            try { r(false); } catch (e) {}
          }
        });
      }
    } catch (e) {
      adInProgress = false;
      if (typeof interstitialResolver === 'function') {
        const r = interstitialResolver;
        interstitialResolver = null;
        try { r(false); } catch (err) {}
      }
    }
  }

  function canShowRewardedAd() {
    return !!rewardedLoaded;
  }

  function showRewardedAd(onReward, onClose) {
    const ya = getYandexAds();
    if (!ya || !rewardedLoaded) {
      if (onClose) onClose();
      return;
    }
    rewardedEarned = false;
    adInProgress = true;
    if (typeof window.onAdOpen === 'function') window.onAdOpen();
    rewardedResolver = (earned) => {
      if (earned && onReward) onReward();
      if (onClose) onClose();
    };
    try {
      const p = ya.showRewardedVideo();
      if (p && typeof p.then === 'function') {
        p.catch(() => {
          adInProgress = false;
          rewardedLoaded = false;
          if (typeof rewardedResolver === 'function') {
            const r = rewardedResolver;
            rewardedResolver = null;
            try { r(false); } catch (e) {}
          }
        });
      }
    } catch (e) {
      adInProgress = false;
      if (typeof rewardedResolver === 'function') {
        const r = rewardedResolver;
        rewardedResolver = null;
        try { r(false); } catch (err) {}
      }
    }
  }

  function onPause() {
    // Приложение свернули: ставим матч на паузу, звук не играет в фоне.
    if (typeof window.onAppPause === 'function') window.onAppPause();
  }

  function onResume() {
    if (typeof window.onAppResume === 'function') window.onAppResume();
  }

  function onBack() {
    // Системная кнопка «Назад»: закрываем верхнее меню, в игре — пауза.
    // Если закрывать нечего, возвращаем false — приложение выйдет.
    if (typeof window.onAppBack === 'function') return !!window.onAppBack();
    return false;
  }

  function init() {
    if (initPromise) return initPromise;
    initPromise = new Promise(resolve => {
      if (!isAvailable()) {
        resolve(false);
        return;
      }
      const finish = () => {
        if (listenersAdded) return;
        listenersAdded = true;
        document.addEventListener('pause', onPause, false);
        document.addEventListener('resume', onResume, false);
        document.addEventListener('backbutton', e => {
          if (onBack()) {
            try { e.preventDefault(); } catch (err) {}
            return;
          }
          try {
            if (navigator.app && navigator.app.exitApp) navigator.app.exitApp();
          } catch (err) {}
        }, false);
        try { document.body.classList.add('in-rustore'); } catch (e) {}
        // Инициализируем Yandex Mobile Ads после готовности Cordova.
        try { initYandexAds(); } catch (e) {}
        resolve(true);
      };
      if (document.readyState !== 'loading' && window.cordova && window.cordova.platformId) {
        finish();
      } else {
        document.addEventListener('deviceready', finish, false);
        // Страховка: если Cordova почему-то не прислал deviceready, не ждём вечно.
        setTimeout(finish, 5000);
      }
    });
    return initPromise;
  }

  // Обёртка над callback-методами плагина: возвращает Promise с JSON-ответом.
  function callPay(method, args) {
    return new Promise((resolve, reject) => {
      const plugin = getPay();
      if (!plugin || typeof plugin[method] !== 'function') {
        reject({ simpleName: 'RuStorePayNotAvailable', detailMessage: 'RuStore Pay plugin is not available' });
        return;
      }
      const success = result => {
        try { resolve(typeof result === 'string' ? JSON.parse(result) : result); }
        catch (e) { resolve(result === undefined ? null : result); }
      };
      const failure = error => {
        let data = error;
        try { if (typeof error === 'string') data = JSON.parse(error); } catch (e) {}
        if (!data || typeof data !== 'object') data = { simpleName: 'RuStorePayError', detailMessage: String(error || '') };
        reject(data);
      };
      try {
        plugin[method].apply(plugin, (args || []).concat([success, failure]));
      } catch (e) {
        failure(e);
      }
    });
  }

  // Список товаров из RuStore Консоль.
  function getProducts(productIds) {
    const ids = Array.isArray(productIds) ? productIds.slice() : Object.values(PRODUCT_IDS);
    return callPay('getProducts', [ids]);
  }

  // Покупки пользователя. productType и purchaseStatus можно не передавать.
  function getPurchases(productType, purchaseStatus) {
    return callPay('getPurchases', [productType || null, purchaseStatus || null]);
  }

  function getPurchase(purchaseId) {
    return callPay('getPurchase', [purchaseId]);
  }

  // Покупка в одну стадию: деньги списываются сразу, подтверждение не нужно.
  function purchase(productId, opts) {
    const plugin = getPay();
    if (!plugin || typeof plugin.purchase !== 'function') {
      return Promise.reject({ simpleName: 'RuStorePayNotAvailable', detailMessage: 'RuStore Pay plugin is not available' });
    }
    const params = Object.assign({ productId }, opts || {});
    const json = JSON.stringify(params);
    const types = plugin.PreferredPurchaseType || {};
    const themes = plugin.SdkTheme || {};
    const preferred = types.ONE_STEP || 'ONE_STEP';
    const theme = themes.DARK || 'DARK';
    return new Promise((resolve, reject) => {
      const success = result => {
        try { resolve(typeof result === 'string' ? JSON.parse(result) : result); }
        catch (e) { resolve(result === undefined ? null : result); }
      };
      const failure = error => {
        let data = error;
        try { if (typeof error === 'string') data = JSON.parse(error); } catch (e) {}
        if (!data || typeof data !== 'object') data = { simpleName: 'RuStorePayError', detailMessage: String(error || '') };
        reject(data);
      };
      try {
        plugin.purchase(json, preferred, theme, success, failure, null);
      } catch (e) {
        failure(e);
      }
    });
  }

  // Подтверждение двухстадийной покупки (если она была в статусе PAID).
  function confirmPurchase(purchaseId) {
    return callPay('confirmTwoStepPurchase', [purchaseId]);
  }

  // Отмена двухстадийной покупки: холд снимается, деньги возвращаются сразу.
  function cancelPurchase(purchaseId) {
    return callPay('cancelTwoStepPurchase', [purchaseId]);
  }

  function isRuStoreInstalled() {
    return callPay('isRuStoreInstalled', []);
  }

  function openRuStore() {
    const plugin = getPay();
    if (plugin && typeof plugin.openRuStore === 'function') {
      try { plugin.openRuStore(); } catch (e) {}
    }
  }

  function openRuStoreAuthorization() {
    const plugin = getPay();
    if (plugin && typeof plugin.openRuStoreAuthorization === 'function') {
      try { plugin.openRuStoreAuthorization(); } catch (e) {}
    }
  }

  function openRuStoreDownloadInstruction() {
    const plugin = getPay();
    if (plugin && typeof plugin.openRuStoreDownloadInstruction === 'function') {
      try { plugin.openRuStoreDownloadInstruction(); } catch (e) {}
    }
  }

  return {
    PRODUCT_IDS,
    init,
    isAvailable,
    isPayAvailable,
    ready,
    gameplayStart,
    gameplayStop,
    getPlayerName,
    loadPlayerData,
    savePlayerData,
    flushPlayerData,
    getLang,
    isAdInProgress,
    canShowFullscreenAd,
    showFullscreenAd,
    canShowRewardedAd,
    showRewardedAd,
    canShowInterstitialAd,
    showInterstitialAd,
    getProducts,
    getPurchases,
    getPurchase,
    purchase,
    confirmPurchase,
    cancelPurchase,
    isRuStoreInstalled,
    openRuStore,
    openRuStoreAuthorization,
    openRuStoreDownloadInstruction
  };
})();
