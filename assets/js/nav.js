/* Кнопка «Назад» и режим экрана.
   1) Каждое открытое окно (каталог, квартира, документы, выбор по этажам, 3D, меню) — отдельный шаг истории:
      «Назад» закрывает верхнее окно, а не уводит с сайта. Сами окна об этом не знают: следим за их классами.
   2) Телефон или компьютер решает один признак — класс m у <html>. При повороте или растягивании окна страница
      перестраивается, как только закрыты все окна. */
(function () {
  'use strict';
  var H = window.history, html = document.documentElement, M = html.classList.contains('m');
  var $ = function (s) { return document.querySelector(s); };
  function has(sel, cls) { var e = $(sel); return !!e && e.classList.contains(cls); }
  function press(sel) { return function () { var b = $(sel); if (b) b.click(); }; }

  // окна снизу вверх; url — адрес, который виден, пока окно сверху
  var LAYERS = [
    { id: 'menu', on: function () { return M && has('#nav', 'is-open'); }, close: press('#burger') },
    { id: 'write', on: function () { return has('#writeSheet', 'is-open'); }, close: press('#writeSheet .m-sheet-bg') },
    { id: 'chooser', on: function () { return has('#chooser', 'is-open'); }, close: press('#chooser [data-ch="close"]') },
    { id: 'catalog', on: function () { return has('#catalog', 'is-open') && !has('#catalog', 'is-solo'); }, close: press('#catClose'), url: function () { return $('#catalog').dataset.url || '#kvartiry-vse'; } },
    { id: 'filters', on: function () { return M && has('#catalog', 'is-sheet'); }, close: press('#catSheetBg') },
    { id: 'flat', on: function () { return has('#flat', 'is-open'); }, close: press('#flatClose'), url: function () { return '#kv-' + $('#flat').dataset.id; } },
    { id: 'docs', on: function () { return has('#docs', 'is-open'); }, close: press('#docsClose'), url: function () { return '#dokumenty'; } },
    { id: 'picker', on: function () { return has('#picker', 'is-open'); }, close: press('#pkClose') },
    { id: 'walk', on: function () { return has('#walk', 'is-open'); }, close: press('#wkClose') },
    { id: 'tour', on: function () { return has('#tour', 'is-open'); }, close: press('#tourClose') },
    { id: 'plan', on: function () { var l = $('#lightbox'); return !!l && l.hasAttribute('open'); }, close: press('#lightboxClose') }
  ];
  var BY = {}; LAYERS.forEach(function (l) { BY[l.id] = l; });

  var stack = [], view = 'top', baseUrl = '', going = false, ready = false, queued = false, pend = null, onPop = null;

  function depth() { return (H.state && H.state.altaD) || 0; }
  function urlAt(d) {                                     // адрес на глубине d: ближайшее окно со своей ссылкой или раздел
    for (var i = d - 1; i >= 0; i--) if (stack[i] && BY[stack[i]].url) return BY[stack[i]].url();
    return baseUrl;
  }
  function put(kind, d) {
    var u = location.pathname + location.search + urlAt(d), st = { altaD: d, altaV: view };
    if (kind === 'replaceState' && H.state && H.state.altaD === d && H.state.altaV === view &&
        location.pathname + location.search + location.hash === u) return;
    try { H[kind](st, '', u); } catch (e) {}
  }
  function read() {
    var open = LAYERS.filter(function (l) { return l.on(); }).map(function (l) { return l.id; });
    stack = stack.filter(function (id) { return open.indexOf(id) >= 0; });
    open.forEach(function (id) { if (stack.indexOf(id) < 0) stack.push(id); });
  }
  function sync() {
    queued = false;
    if (!ready || going) return;
    read();
    var n = stack.length, d = depth();
    if (d > n) {                                          // окно закрыли кнопкой — убираем его шаг из истории
      going = true;
      setTimeout(function () { if (going) { going = false; sync(); } }, 700);
      H.go(n - d); return;
    }
    put('replaceState', d);
    while (d < n) put('pushState', ++d);
    if (pend && !n) {
      var p = pend; pend = null;
      if (p.id !== view) { view = p.id; baseUrl = M || p.id === 'top' ? '' : '#' + p.id; put('pushState', 0); }
      if (M) setTimeout(p.run, 90); else p.run();          // на телефоне ждём, пока браузер вернёт прокрутку после закрытия меню
    }
    checkMode();
  }
  function plan() { if (!queued) { queued = true; Promise.resolve().then(sync); } }

  window.addEventListener('popstate', function (e) {
    if (going) { going = false; sync(); return; }
    var st = e.state || {}, d = st.altaD || 0;
    read();
    if (d < stack.length) {
      for (var i = stack.length - 1; i >= d; i--) { var l = BY[stack[i]]; if (l.on()) l.close(); }
      plan(); return;
    }
    if (d > stack.length) { setTimeout(sync, 120); return; }   // «Вперёд»: каталог и квартиру откроет их адрес, остальное вернём назад
    if (!d && st.altaV && st.altaV !== view) {
      view = st.altaV; baseUrl = M || view === 'top' ? '' : '#' + view;
      if (onPop) onPop(view);
    }
  });

  var mo = new MutationObserver(plan);
  LAYERS.map(function (l) { return { menu: '#nav', write: '#writeSheet', filters: '#catalog', plan: '#lightbox' }[l.id] || '#' + l.id; })
    .forEach(function (sel) { var e = $(sel); if (e) mo.observe(e, { attributes: true, attributeFilter: ['class', 'open', 'data-id', 'data-url'] }); });

  window.ALTA_nav = {
    sync: plan,
    // текущий раздел сменился прокруткой: шаг истории не добавляем
    view: function (id) { if (pend) return; view = id; if (!M) baseUrl = id === 'top' ? '' : '#' + id; if (!stack.length) plan(); },
    // переход по ссылке: отдельный шаг, чтобы «Назад» вернул в прежний раздел
    visit: function (id, run) { pend = { id: id, run: run }; plan(); },
    onPop: function (f) { onPop = f; }
  };

  /* ───────── поворот телефона, растягивание окна ───────── */
  var mq = window.matchMedia(window.ALTA_MQ || '(max-width:860px)'), tMode = 0;
  function checkMode() {
    if (mq.matches === M || !ready) return;
    clearTimeout(tMode);
    tMode = setTimeout(function () {
      if (mq.matches === M || stack.length || going) return;   // открыто окно — подождём, пока его закроют
      try { sessionStorage.setItem('alta-view', document.body.dataset.view || 'top'); } catch (e) {}
      location.reload();
    }, 350);
  }
  if (mq.addEventListener) mq.addEventListener('change', checkMode); else mq.addListener(checkMode);

  function start() { ready = true; plan(); }
  // не ждём load: его задерживают видео и 3D, а «Назад» должен работать сразу
  if (document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start);
})();
