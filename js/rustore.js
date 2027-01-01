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

  // Реклама (AdMob) для Android-сборки.
  const REWARDED_AD_UNIT = 'ca-app-pub-3940256099942544/5224354917';
  let admobInstance = null;
  let rewardedAd = null;
  let rewardedLoaded = false;
  let rewardedLoading = false;
  let rewardedEarned = false;
  let rewardedResolver = null;
  let adInProgress = false;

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

  function initAdMob() {
    try {
      if (window.admob) admobInstance = window.admob;
      else if (window.AdMob) admobInstance = new window.AdMob();
    } catch (e) { admobInstance = null; }
    if (!admobInstance) return;
    try {
      const p = admobInstance.start();
      const afterStart = () => { try { createRewardedAd(); } catch (e) {} };
      if (p && typeof p.then === 'function') p.then(afterStart).catch(afterStart);
      else afterStart();
    } catch (e) {
      try { createRewardedAd(); } catch (err) {}
    }
  }

  function createRewardedAd() {
    if (!admobInstance || !admobInstance.RewardedAd) return;
    try {
      rewardedAd = new admobInstance.RewardedAd({ adUnitId: REWARDED_AD_UNIT });
    } catch (e) { rewardedAd = null; return; }
    rewardedLoaded = false;
    rewardedLoading = false;
    rewardedEarned = false;
    try {
      rewardedAd.on('load', () => { rewardedLoaded = true; rewardedLoading = false; });
    } catch (e) {}
    try {
      rewardedAd.on('reward', () => { rewardedEarned = true; });
    } catch (e) {}
    try {
      rewardedAd.on('dismiss', () => {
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
    } catch (e) {}
    try {
      rewardedAd.on('showfail', () => {
        adInProgress = false;
        rewardedLoaded = false;
        if (typeof rewardedResolver === 'function') {
          const r = rewardedResolver;
          rewardedResolver = null;
          try { r(false); } catch (e) {}
        }
        if (typeof window.onAdClose === 'function') window.onAdClose();
      });
    } catch (e) {}
    try { loadRewardedAd(); } catch (e) {}
  }

  function loadRewardedAd() {
    if (!rewardedAd || rewardedLoading || rewardedLoaded) return;
    rewardedLoading = true;
    try {
      const p = rewardedAd.load();
      if (p && typeof p.catch === 'function') p.catch(() => { rewardedLoading = false; });
    } catch (e) { rewardedLoading = false; }
  }

  function canShowRewardedAd() {
    return !!(rewardedAd && rewardedLoaded);
  }

  function showRewardedAd(onReward, onClose) {
    if (!rewardedAd || !rewardedLoaded) {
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
      const p = rewardedAd.show();
      if (p && typeof p.catch === 'function') {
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
        // Инициализируем AdMob после готовности Cordova.
        try { initAdMob(); } catch (e) {}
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
