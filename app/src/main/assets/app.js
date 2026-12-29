(() => {
  const DEFAULT_ITEM_ID = 'dcfb3245-d126-43df-b62d-6fb7df8515f5';
  const STORAGE_KEY = 'donut-tracker-config-v1';
  const LOG_KEY = 'donut-tracker-log-v1';

  const $ = (id) => document.getElementById(id);
  const hasBridge = () => typeof window.AndroidBridge !== 'undefined' && window.AndroidBridge;

  const els = {
    itemImg: $('itemImg'),
    itemName: $('itemName'),
    itemSub: $('itemSub'),
    itemMode: $('itemMode'),
    livePill: $('livePill'),
    liveText: $('liveText'),
    stackPrice: $('stackPrice'),
    unitPriceInline: $('unitPriceInline'),
    change24h: $('change24h'),
    bestOrder: $('bestOrder'),
    ordersCount: $('ordersCount'),
    lowestListing: $('lowestListing'),
    listingsCount: $('listingsCount'),
    statListings: $('statListings'),
    statUnits: $('statUnits'),
    statSales: $('statSales'),
    statVolume: $('statVolume'),
    updatedAt: $('updatedAt'),
    nextRefresh: $('nextRefresh'),
    signalBadge: $('signalBadge'),
    signalSummary: $('signalSummary'),
    recOrder: $('recOrder'),
    recOrderHint: $('recOrderHint'),
    recBuy: $('recBuy'),
    recBuyHint: $('recBuyHint'),
    recSell: $('recSell'),
    recSellHint: $('recSellHint'),
    alertsEnabled: $('alertsEnabled'),
    buyBelow: $('buyBelow'),
    orderMode: $('orderMode'),
    orderDelta: $('orderDelta'),
    orderTarget: $('orderTarget'),
    orderDeltaRow: $('orderDeltaRow'),
    orderTargetRow: $('orderTargetRow'),
    orderHint: $('orderHint'),
    sellAbove: $('sellAbove'),
    changeThreshold: $('changeThreshold'),
    btnSave: $('btnSave'),
    btnTest: $('btnTest'),
    btnResetAlerts: $('btnResetAlerts'),
    itemIdInput: $('itemIdInput'),
    refreshSec: $('refreshSec'),
    btnApply: $('btnApply'),
    btnRefresh: $('btnRefresh'),
    btnNotify: $('btnNotify'),
    logList: $('logList'),
    btnClearLog: $('btnClearLog'),
    saveMsg: $('saveMsg'),
    toast: $('toast'),
    copyOrder: $('copyOrder'),
    copySell: $('copySell'),
    openWeb: $('openWeb'),
    modeSingle: $('modeSingle'),
    modeStack: $('modeStack'),
  };

  let config = loadConfig();
  let latest = null;
  let timer = null;
  let countdownTimer = null;
  let nextRefreshAt = null;
  let lastNotified = {};
  let viewMode = 'stack'; // 'stack' | 'single'

  function defaultConfig() {
    return {
      itemId: DEFAULT_ITEM_ID,
      refreshSec: 30,
      alertsEnabled: true,
      buyBelow: null,
      sellAbove: null,
      orderMode: 'best+delta',
      orderDelta: 100,
      orderTarget: null,
      changeThreshold: 3,
    };
  }

  function loadConfig() {
    // Prefer native config if present
    try {
      if (hasBridge() && AndroidBridge.loadConfig) {
        const raw = AndroidBridge.loadConfig();
        if (raw) return { ...defaultConfig(), ...JSON.parse(raw) };
      }
    } catch {}
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultConfig();
      return { ...defaultConfig(), ...JSON.parse(raw) };
    } catch {
      return defaultConfig();
    }
  }

  function saveConfig() {
    const json = JSON.stringify(config);
    try { localStorage.setItem(STORAGE_KEY, json); } catch {}
    try { if (hasBridge() && AndroidBridge.saveConfig) AndroidBridge.saveConfig(json); } catch {}
  }

  function loadLog() {
    try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch { return []; }
  }
  function saveLog(items) {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(items.slice(0, 80))); } catch {}
  }
  function addLog(message) {
    const items = loadLog();
    items.unshift({ t: new Date().toISOString(), m: message });
    saveLog(items);
    renderLog();
  }
  function renderLog() {
    const items = loadLog();
    els.logList.innerHTML = '';
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'log-empty';
      li.textContent = 'No hay eventos todavía.';
      els.logList.appendChild(li);
      return;
    }
    for (const it of items) {
      const li = document.createElement('li');
      li.className = 'log-item';
      const time = document.createElement('span');
      time.className = 'log-time';
      time.textContent = formatTime(it.t);
      const msg = document.createElement('span');
      msg.textContent = it.m;
      li.appendChild(time);
      li.appendChild(msg);
      els.logList.appendChild(li);
    }
  }

  function formatMoney(n) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    const num = Number(n);
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    const fmt = (v, s) => sign + '$' + (Math.round(v * 10) / 10).toString().replace(/\.0$/, '') + s;
    if (abs >= 1_000_000_000) return fmt(abs / 1_000_000_000, 'B');
    if (abs >= 1_000_000) return fmt(abs / 1_000_000, 'M');
    if (abs >= 1_000) return fmt(abs / 1_000, 'K');
    return sign + '$' + Math.round(abs).toLocaleString('en-US');
  }
  function formatMoneyFull(n) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    return '$' + Math.round(Number(n)).toLocaleString('en-US');
  }
  function formatNum(n) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    return Math.round(Number(n)).toLocaleString('en-US');
  }
  function formatTime(iso) {
    try { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch { return '—'; }
  }
  function formatDateTime(iso) {
    try { return new Date(iso).toLocaleString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit' }); } catch { return '—'; }
  }

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => els.toast.classList.remove('show'), 2400);
  }

  function setStatus(ok, text) {
    els.livePill.classList.toggle('error', !ok);
    els.liveText.textContent = text;
  }

  function parseItemId(input) {
    if (!input) return DEFAULT_ITEM_ID;
    const s = String(input).trim();
    const m = s.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (m) return m[0];
    if (/^[a-zA-Z0-9-]{5,100}$/.test(s)) return s;
    return null;
  }

  function itemImageUrl(itemName) {
    if (!itemName) return 'https://assets.donut.auction/26.4.1/items/minecraft/barrier.webp';
    return `https://assets.donut.auction/26.4.1/items/minecraft/${encodeURIComponent(itemName)}.webp`;
  }

  // SvelteKit devalue-like unflatten
  function unflatten(table) {
    function revive(idx, seen) {
      if (seen.has(idx)) return seen.get(idx);
      const v = table[idx];
      if (v === null || typeof v !== 'object') return v;
      if (Array.isArray(v)) {
        if (v.length > 0 && typeof v[0] === 'string' && ['Date','RegExp','Set','Map','BigInt','undefined','NaN','Infinity','-Infinity','-0'].includes(v[0])) {
          if (v[0] === 'Date') return new Date(v[1]);
          if (v[0] === 'BigInt') return v[1];
          if (v[0] === 'undefined') return undefined;
          if (v[0] === 'NaN') return NaN;
          if (v[0] === 'Infinity') return Infinity;
          if (v[0] === '-Infinity') return -Infinity;
          if (v[0] === '-0') return 0;
        }
        const out = [];
        seen.set(idx, out);
        for (const x of v) out.push(typeof x === 'number' ? revive(x, seen) : x);
        return out;
      }
      const out = {};
      seen.set(idx, out);
      for (const k of Object.keys(v)) {
        const val = v[k];
        out[k] = typeof val === 'number' ? revive(val, seen) : val;
      }
      return out;
    }
    return revive(0, new Map());
  }

  function parseSvelteData(json) {
    const nodes = json.nodes || [];
    for (const node of nodes) {
      if (!node || node.type !== 'data' || !node.data) continue;
      try {
        const root = unflatten(node.data);
        const item = root && root.item;
        const price = root && root.price;
        if (item && price && typeof price === 'object') {
          return { item, price, versions: root.versions || [] };
        }
      } catch (e) { /* try next */ }
    }
    return null;
  }

  function computeRecommendation(price) {
    const lowest = price && price.single && price.single.price;
    const bestOrder = price && price.order && price.order.price;
    const stackSize = (price && price.stackSize) || 64;
    if (!Number.isFinite(lowest) || !Number.isFinite(bestOrder)) return null;
    const spread = lowest - bestOrder;
    const spreadPct = bestOrder > 0 ? (spread / bestOrder) * 100 : 0;
    const suggestedOrder = Math.round(bestOrder + Math.max(1, Math.min(500, bestOrder * 0.01)));
    const suggestedBuyBelow = Math.round(bestOrder + spread * 0.25);
    const suggestedSell = Math.round(lowest - Math.max(1, lowest * 0.005));

    let mode = 'neutral';
    let label = 'ESPERA / OBSERVA';
    let summary = '';
    if (spreadPct >= 8) {
      mode = 'buy';
      label = 'OPORTUNIDAD (SPREAD ALTO)';
      summary = `Hay buen margen: la order más alta paga ${formatMoneyFull(bestOrder)}/u y el listado más barato está en ${formatMoneyFull(lowest)}/u (spread ${formatMoneyFull(spread)} · ${spreadPct.toFixed(1)}%). Conviene comprar barato y revender, o poner una /order competitiva.`;
    } else if (spreadPct >= 3) {
      mode = 'order';
      label = 'PONER /ORDER COMPETITIVA';
      summary = `Spread moderado (${spreadPct.toFixed(1)}%). Puedes poner una /order un poco arriba de la mejor para conseguir stock, o comprar si aparece un listado bajo.`;
    } else if (spreadPct >= 0) {
      mode = 'neutral';
      label = 'MARGEN BAJO';
      summary = `El margen es chico (${spreadPct.toFixed(1)}%). Comprar para revender ahora mismo es riesgoso. Mejor esperar una caída o vender solo si ya tienes stock.`;
    } else {
      mode = 'sell';
      label = 'PRECIO RARO (REVISAR)';
      summary = `La best order está por encima del lowest listing (spread negativo). Puede ser una oportunidad rápida o datos moviéndose; revisa antes de actuar.`;
    }
    return { lowest, bestOrder, spread, spreadPct, suggestedOrder, suggestedBuyBelow, suggestedSell, mode, label, summary, stackSize };
  }

  function updateOrderModeUI() {
    const mode = els.orderMode.value;
    els.orderDeltaRow.classList.toggle('hidden', mode !== 'best+delta');
    els.orderTargetRow.classList.toggle('hidden', mode !== 'target');
    if (mode === 'best+delta') els.orderHint.textContent = 'Te dirá a qué precio poner tu /order (best order + tu delta).';
    else if (mode === 'target') els.orderHint.textContent = 'Te avisará cuando la best order baje a tu objetivo o menos.';
    else els.orderHint.textContent = 'Alertas de /order desactivadas.';
  }

  function applyConfigToForm() {
    els.itemIdInput.value = config.itemId;
    els.refreshSec.value = config.refreshSec;
    els.alertsEnabled.checked = !!config.alertsEnabled;
    els.buyBelow.value = config.buyBelow ?? '';
    els.sellAbove.value = config.sellAbove ?? '';
    els.orderMode.value = config.orderMode || 'best+delta';
    els.orderDelta.value = config.orderDelta ?? 100;
    els.orderTarget.value = config.orderTarget ?? '';
    els.changeThreshold.value = config.changeThreshold ?? 3;
    updateOrderModeUI();
  }

  function readFormToConfig() {
    const newId = parseItemId(els.itemIdInput.value);
    if (!newId) { toast('ID/URL de item inválido'); return false; }
    config.itemId = newId;
    config.refreshSec = Math.max(10, Number(els.refreshSec.value) || 30);
    config.alertsEnabled = !!els.alertsEnabled.checked;
    config.buyBelow = els.buyBelow.value === '' ? null : Number(els.buyBelow.value);
    config.sellAbove = els.sellAbove.value === '' ? null : Number(els.sellAbove.value);
    config.orderMode = els.orderMode.value;
    config.orderDelta = els.orderDelta.value === '' ? 100 : Number(els.orderDelta.value);
    config.orderTarget = els.orderTarget.value === '' ? null : Number(els.orderTarget.value);
    config.changeThreshold = els.changeThreshold.value === '' ? 3 : Number(els.changeThreshold.value);
    saveConfig();
    return true;
  }

  function setViewMode(mode) {
    viewMode = mode;
    if (els.modeSingle) els.modeSingle.classList.toggle('chip-active', mode === 'single');
    if (els.modeStack) els.modeStack.classList.toggle('chip-active', mode === 'stack');
    if (latest) render(latest);
  }

  function render(data) {
    latest = data;
    const item = data.item;
    const price = data.price;
    const name = item.displayName || item.name || item.itemName || 'Item';
    const stackSize = price.stackSize || 64;

    els.itemName.textContent = name;
    els.itemSub.textContent = item.itemName || name;
    if (els.modeStack) els.modeStack.textContent = `Stack of ${stackSize}`;
    els.itemImg.src = itemImageUrl(item.itemName);
    els.itemImg.onerror = () => { els.itemImg.src = 'https://assets.donut.auction/26.4.1/items/minecraft/barrier.webp'; };
    els.openWeb.href = `https://donut.auction/item/${item.id}`;

    const stackPrice = price.stack && price.stack.price;
    const unitPrice = (price.stack && price.stack.unitPrice) != null ? price.stack.unitPrice : price.value;
    const lowest = price.single && price.single.price;
    const bestOrder = price.order && price.order.price;
    const change = price.change24h;

    // Main price mirrors donut.auction (stack by default, toggle to single)
    if (viewMode === 'single') {
      els.stackPrice.textContent = formatMoneyFull(lowest);
      els.unitPriceInline.textContent = `por unidad (listing más barato)`;
    } else {
      els.stackPrice.textContent = formatMoneyFull(stackPrice);
      els.unitPriceInline.textContent = `${formatMoneyFull(unitPrice)} each`;
    }

    if (Number.isFinite(change)) {
      const sign = change > 0 ? '+' : '';
      const arrow = change > 0 ? 'up ' : (change < 0 ? 'down ' : '');
      els.change24h.innerHTML = `<span class="${change >= 0 ? 'good' : 'bad'}">${arrow}${sign}${change.toFixed(2)}%</span>`;
    } else {
      els.change24h.textContent = '—';
    }

    els.bestOrder.textContent = formatMoneyFull(bestOrder);
    els.ordersCount.textContent = `${formatNum(price.order && price.order.orders)} órdenes · ${formatNum(price.order && price.order.unitsWanted)} unidades`;
    els.lowestListing.textContent = formatMoneyFull(lowest);
    els.listingsCount.textContent = `${formatNum(price.single && price.single.listings)} listings al mínimo`;

    els.statListings.textContent = formatNum(price.listings);
    els.statUnits.textContent = `${formatNum(price.unitsListed)} unidades listadas`;
    els.statSales.textContent = `${formatNum(price.salesPerDay)} ventas/día`;
    els.statVolume.textContent = formatMoney(price.volumePerDay);

    els.updatedAt.textContent = `Actualizado: ${formatDateTime(data.fetchedAt)} · mercado: ${formatDateTime(price.observedAt)}`;

    renderRecommendation(price);
    checkAlerts(data);
  }
  function renderRecommendation(price) {
    const rec = computeRecommendation(price);
    if (!rec) {
      els.signalBadge.className = 'signal-badge neutral';
      els.signalBadge.textContent = 'SIN DATOS';
      els.signalSummary.textContent = 'No hay datos suficientes para recomendar.';
      return;
    }
    els.signalBadge.className = `signal-badge ${rec.mode}`;
    els.signalBadge.textContent = rec.label;
    els.signalSummary.textContent = rec.summary;

    const userDelta = Number(config.orderDelta ?? 100);
    const recOrder = Math.round(rec.bestOrder + Math.max(0, userDelta));
    els.recOrder.textContent = formatMoneyFull(recOrder) + '/u';
    els.recOrderHint.textContent = `Best order actual: ${formatMoneyFull(rec.bestOrder)}/u. Tu order sugerida la supera por ${formatMoneyFull(recOrder - rec.bestOrder)}. (Stack: ${formatMoneyFull(recOrder * rec.stackSize)})`;

    els.recBuy.textContent = formatMoneyFull(rec.suggestedBuyBelow) + '/u';
    els.recBuyHint.textContent = `Compra solo si encuentras listings ≤ ${formatMoneyFull(rec.suggestedBuyBelow)}/u. Más barato = mejor margen.`;

    els.recSell.textContent = formatMoneyFull(rec.suggestedSell) + '/u';
    els.recSellHint.textContent = `Lowest listing actual: ${formatMoneyFull(rec.lowest)}/u. Puedes listar a ${formatMoneyFull(rec.suggestedSell)}/u para vender rápido (stack: ${formatMoneyFull(rec.suggestedSell * rec.stackSize)}).`;

    if (config.buyBelow == null) { els.buyBelow.placeholder = `Sugerido: ${Math.round(rec.suggestedBuyBelow)}`; }
    if (config.sellAbove == null) { els.sellAbove.placeholder = `Sugerido: ${Math.round(rec.lowest)}`; }
  }

  function hasNativeNotif() { return hasBridge() && !!AndroidBridge.notify; }

  function canNotify() {
    if (hasNativeNotif()) {
      try { return !!AndroidBridge.hasNotificationPermission(); } catch { return false; }
    }
    return 'Notification' in window && Notification.permission === 'granted';
  }

  function updateNotifyButton() {
    try {
      if (hasNativeNotif()) {
        const ok = !!AndroidBridge.hasNotificationPermission();
        els.btnNotify.textContent = ok ? '🔔 Activas' : '🔔 Notificar';
        return;
      }
    } catch {}
    if (!('Notification' in window)) { els.btnNotify.textContent = '🔕 Sin soporte'; return; }
    if (Notification.permission === 'granted') els.btnNotify.textContent = '🔔 Activas';
    else if (Notification.permission === 'denied') els.btnNotify.textContent = '🔕 Bloqueadas';
    else els.btnNotify.textContent = '🔔 Notificar';
  }

  async function ensureNotifyPermission() {
    if (hasNativeNotif()) {
      try {
        const ok = !!AndroidBridge.hasNotificationPermission();
        if (ok) { toast('Notificaciones ya activadas.'); updateNotifyButton(); return true; }
        // Request native permission; result comes via callback
        return await new Promise((resolve) => {
          window.__onNativeNotifPermission = (granted) => {
            updateNotifyButton();
            if (granted) {
              toast('Notificaciones activadas.');
              addLog('Notificaciones activadas.');
              sendNotification('Donut Tracker', 'Notificaciones activadas. Te avisaré cuando se cumplan tus alertas.', 'perm');
              resolve(true);
            } else {
              toast('Permiso de notificaciones no concedido.');
              addLog('Permiso de notificaciones no concedido.');
              resolve(false);
            }
          };
          AndroidBridge.requestNotificationPermission();
          // Fallback timeout
          setTimeout(() => {
            try {
              const granted = !!AndroidBridge.hasNotificationPermission();
              updateNotifyButton();
              resolve(granted);
            } catch { resolve(false); }
          }, 4000);
        });
      } catch (e) {
        toast('No se pudo pedir permiso.');
        return false;
      }
    }
    if (!('Notification' in window)) { toast('Este navegador no soporta notificaciones.'); return false; }
    if (Notification.permission === 'granted') { toast('Notificaciones ya activadas.'); updateNotifyButton(); return true; }
    if (Notification.permission === 'denied') { toast('Permiso bloqueado en el navegador.'); updateNotifyButton(); return false; }
    const perm = await Notification.requestPermission();
    updateNotifyButton();
    if (perm === 'granted') { toast('Notificaciones activadas.'); sendNotification('Donut Tracker', 'Notificaciones activadas.', 'perm'); return true; }
    toast('No se activaron las notificaciones.');
    return false;
  }

  function sendNotification(title, body, tag) {
    addLog(`ALERTA · ${body}`);
    toast(body);
    try {
      if (hasNativeNotif()) {
        AndroidBridge.notify(title, body, String(tag || 'alert'));
        return;
      }
    } catch {}
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(title, { body, tag: tag || undefined, renotify: false, icon: latest && latest.item && latest.item.itemName ? itemImageUrl(latest.item.itemName) : undefined });
      n.onclick = () => { window.focus(); n.close(); };
    } catch {}
  }

  function notifyOnce(key, cooldownMs, title, body) {
    const now = Date.now();
    const last = lastNotified[key] || 0;
    if (now - last < cooldownMs) return false;
    lastNotified[key] = now;
    sendNotification(title, body, key);
    return true;
  }

  function checkAlerts(data) {
    if (!config.alertsEnabled) return;
    const price = data.price;
    const item = data.item;
    const name = item.displayName || item.name || item.itemName || 'Item';
    const lowest = price.single && price.single.price;
    const bestOrder = price.order && price.order.price;
    const change = price.change24h;
    const stackSize = price.stackSize || 64;
    const unit = (price.stack && price.stack.unitPrice) != null ? price.stack.unitPrice : price.value;

    if (config.buyBelow != null && Number.isFinite(lowest) && lowest <= Number(config.buyBelow)) {
      notifyOnce(
        'buyBelow',
        10 * 60 * 1000,
        `🟢 COMPRA AHORA · ${name}`,
        `Precio de listado: ${formatMoneyFull(lowest)}/u (≤ tu objetivo ${formatMoneyFull(config.buyBelow)}/u). Compra ahora. Stack ref: ${formatMoneyFull(lowest * stackSize)}.`
      );
    }

    if (config.sellAbove != null && Number.isFinite(lowest) && lowest >= Number(config.sellAbove)) {
      notifyOnce(
        'sellAbove',
        10 * 60 * 1000,
        `💰 VENDE AHORA · ${name}`,
        `Precio de listado: ${formatMoneyFull(lowest)}/u (≥ tu objetivo ${formatMoneyFull(config.sellAbove)}/u). Lista/vende ahora. Stack ref: ${formatMoneyFull(lowest * stackSize)}.`
      );
    }

    if (config.orderMode === 'target' && config.orderTarget != null && Number.isFinite(bestOrder) && bestOrder <= Number(config.orderTarget)) {
      const suggested = Math.round(bestOrder + Math.max(0, Number(config.orderDelta || 0)));
      notifyOnce(
        'orderTarget',
        10 * 60 * 1000,
        `📦 PON /ORDER · ${name}`,
        `Best order actual: ${formatMoneyFull(bestOrder)}/u (≤ ${formatMoneyFull(config.orderTarget)}/u). Pon /order en ${formatMoneyFull(suggested)}/u para quedar primero.`
      );
    }

    if (config.orderMode === 'best+delta' && Number.isFinite(bestOrder)) {
      const suggested = Math.round(bestOrder + Math.max(0, Number(config.orderDelta || 0)));
      const lastSuggested = Number(localStorage.getItem('donut-last-order-suggested') || 0);
      const diff = Math.abs(bestOrder - lastSuggested);
      const threshold = Math.max(50, Math.round((lastSuggested || bestOrder) * 0.01));
      if (!lastSuggested || diff >= threshold) {
        localStorage.setItem('donut-last-order-suggested', String(bestOrder));
        if (lastSuggested) {
          notifyOnce(
            'orderDelta',
            15 * 60 * 1000,
            `📦 AJUSTA TU /ORDER · ${name}`,
            `Best order cambió: ${formatMoneyFull(bestOrder)}/u. Pon /order en ${formatMoneyFull(suggested)}/u (best + ${formatMoneyFull(config.orderDelta || 0)}) para quedar arriba.`
          );
        }
      }
    }

    if (Number.isFinite(change) && config.changeThreshold != null && Math.abs(change) >= Number(config.changeThreshold)) {
      const dir = change > 0 ? 'SUBIÓ' : 'BAJÓ';
      const icon = change > 0 ? '📈' : '📉';
      const action = change > 0 ? 'Buen momento para vender.' : 'Puede ser buen momento para comprar / poner order.';
      notifyOnce(
        'change24h-' + (change > 0 ? 'up' : 'down'),
        30 * 60 * 1000,
        `${icon} ${name} ${dir} ${Math.abs(change).toFixed(2)}%`,
        `Cambio 24h: ${change.toFixed(2)}%. Precio actual: ${formatMoneyFull(Number.isFinite(unit) ? unit : lowest)}/u. ${action}`
      );
    }
  }

  async function fetchData(manual) {
    const id = config.itemId;
    setStatus(true, manual ? 'Actualizando...' : 'En vivo');
    try {
      let payload;
      if (hasBridge() && AndroidBridge.fetchItem) {
        const rawResp = AndroidBridge.fetchItem(id);
        const resp = JSON.parse(rawResp);
        if (!resp.ok) throw new Error(resp.error || 'Error al obtener datos');
        payload = JSON.parse(resp.raw);
        // Attach fetchedAt from bridge
        const parsed = parseSvelteData(payload);
        if (!parsed) throw new Error('No se pudo leer la respuesta del mercado');
        parsed.fetchedAt = resp.fetchedAt || new Date().toISOString();
        render(parsed);
      } else {
        // Web fallback (when opened in browser) - try direct then proxy
        let json;
        try {
          const res = await fetch(`https://donut.auction/item/${encodeURIComponent(id)}/__data.json`, { cache: 'no-store' });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          json = await res.json();
        } catch (e1) {
          const proxy = 'https://api.allorigins.win/raw?url=' + encodeURIComponent(`https://donut.auction/item/${id}/__data.json`);
          const res2 = await fetch(proxy, { cache: 'no-store' });
          if (!res2.ok) throw new Error('No se pudo conectar al mercado');
          json = await res2.json();
        }
        const parsed = parseSvelteData(json);
        if (!parsed) throw new Error('No se pudo leer la respuesta del mercado');
        parsed.fetchedAt = new Date().toISOString();
        render(parsed);
      }
      setStatus(true, 'En vivo');
      if (manual) toast('Actualizado');
    } catch (e) {
      console.error(e);
      setStatus(false, 'Error de conexión');
      els.nextRefresh.textContent = 'Reintentando...';
      addLog(`Error al actualizar: ${e && e.message ? e.message : e}`);
      if (manual) toast('No se pudo actualizar: ' + (e && e.message ? e.message : 'error'));
    } finally {
      scheduleNext();
    }
  }

  function scheduleNext() {
    clearInterval(timer);
    clearInterval(countdownTimer);
    const ms = Math.max(10, Number(config.refreshSec) || 30) * 1000;
    nextRefreshAt = Date.now() + ms;
    timer = setInterval(() => fetchData(false), ms);
    countdownTimer = setInterval(() => {
      const s = Math.max(0, Math.ceil((nextRefreshAt - Date.now()) / 1000));
      els.nextRefresh.textContent = `Próxima actualización en ${s}s`;
    }, 250);
  }

  function resetAlerts() {
    config.buyBelow = null;
    config.sellAbove = null;
    config.orderMode = 'best+delta';
    config.orderDelta = 100;
    config.orderTarget = null;
    config.changeThreshold = 3;
    config.alertsEnabled = true;
    saveConfig();
    applyConfigToForm();
    toast('Alertas restablecidas');
    addLog('Configuración de alertas restablecida.');
  }

  async function copyText(text, label) {
    try { await navigator.clipboard.writeText(String(text)); toast(label + ' copiado'); }
    catch { toast(String(text)); }
  }

  function bind() {
    els.orderMode.addEventListener('change', updateOrderModeUI);
    els.btnSave.addEventListener('click', () => {
      if (!readFormToConfig()) return;
      els.saveMsg.textContent = 'Alertas guardadas.';
      setTimeout(() => { els.saveMsg.textContent = ''; }, 2000);
      addLog('Alertas guardadas.');
      toast('Alertas guardadas');
      if (latest) renderRecommendation(latest.price);
    });
    els.btnApply.addEventListener('click', async () => {
      const oldId = config.itemId;
      if (!readFormToConfig()) return;
      saveConfig();
      addLog(`Configuración aplicada. Item: ${config.itemId}, refresco: ${config.refreshSec}s.`);
      toast('Configuración aplicada');
      scheduleNext();
      if (config.itemId !== oldId) localStorage.removeItem('donut-last-order-suggested');
      await fetchData(true);
    });
    els.btnRefresh.addEventListener('click', () => fetchData(true));
    els.btnNotify.addEventListener('click', ensureNotifyPermission);
    els.btnTest.addEventListener('click', async () => {
      if (!canNotify()) {
        const ok = await ensureNotifyPermission();
        if (!ok) return;
      }
      sendNotification('🧪 Prueba Donut Tracker', 'Así se verán tus alertas: precio + acción recomendada (comprar / vender / /order).', 'test');
    });
    els.btnResetAlerts.addEventListener('click', resetAlerts);
    els.btnClearLog.addEventListener('click', () => { saveLog([]); renderLog(); toast('Historial limpiado'); });
    els.alertsEnabled.addEventListener('change', () => {
      config.alertsEnabled = els.alertsEnabled.checked;
      saveConfig();
      addLog(config.alertsEnabled ? 'Alertas activadas.' : 'Alertas pausadas.');
    });
    els.copyOrder.addEventListener('click', () => {
      const m = (els.recOrder.textContent || '').replace(/[^0-9]/g,'');
      if (m) copyText(m, 'Precio /order');
    });
    els.copySell.addEventListener('click', () => {
      const m = (els.recSell.textContent || '').replace(/[^0-9]/g,'');
      if (m) copyText(m, 'Precio venta');
    });
    if (els.modeSingle) els.modeSingle.addEventListener('click', () => setViewMode('single'));
    if (els.modeStack) els.modeStack.addEventListener('click', () => setViewMode('stack'));
  }

  async function init() {
    applyConfigToForm();
    renderLog();
    updateNotifyButton();
    bind();
    addLog('Tracker iniciado.');
    await fetchData(false);
  }

  // expose for native callback
  window.__onNativeNotifPermission = function(){};
  init();
})();
