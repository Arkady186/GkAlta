/* Каталог квартир: вкладки по комнатности, фильтры, карточки с планировками, окно квартиры и ссылка на неё.
   Данные: секции — window.ALTA.buildings, квартиры этажа — window.ALTA_FLOORS, комнаты и мебель — window.ALTA_WALK. */
(function () {
  'use strict';
  var D = window.ALTA, F = window.ALTA_FLOORS, W = window.ALTA_WALK || {};
  if (!D || !F) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmt = function (n, d) { return n.toLocaleString('ru-RU', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 2 : d }); };
  var MAIL = 'gk.alta.2026@mail.ru';
  var TEL = (window.ALTA && window.ALTA.contacts && window.ALTA.contacts.phone) || '';
  var TELHREF = TEL ? 'tel:' + TEL.replace(/[^\d+]/g, '') : '';
  var M = document.documentElement.classList.contains('m');
  var ROMAN = ['', 'I', 'II', 'III', 'IV'];
  var IC = {
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5H5v9h14v-9h-1"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5h3l1.5 4.2-2.1 1.4a11 11 0 0 0 5.9 5.9l1.4-2.1 4.2 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/></svg>'
  };
  var FLOOR_MIN = 2, FLOOR_MAX = 16;

  var TYPES = {
    '1С': { name: 'Студия', rooms: 0, euro: false },
    '1К': { name: 'Однокомнатная', rooms: 1, euro: false },
    '2Е': { name: 'Евродвушка', rooms: 2, euro: true },
    '2К': { name: 'Двухкомнатная', rooms: 2, euro: false },
    '3Е': { name: 'Евротрёшка', rooms: 3, euro: true },
    '3К': { name: 'Трёхкомнатная', rooms: 3, euro: false }
  };
  var TABS = [
    { id: 'all', label: 'Все' },
    { id: '0', label: 'Студии' },
    { id: '1', label: '1-комнатные' },
    { id: '2', label: '2-комнатные' },
    { id: '3', label: '3-комнатные' }
  ];

  /* ───────── все квартиры комплекса ───────── */
  var HOMES = D.buildings.filter(function (b) { return b.kind === 'home'; });
  var ALL = [];
  HOMES.forEach(function (b) {
    var mir = /\.1$/.test(b.type);
    for (var fl = FLOOR_MIN; fl <= FLOOR_MAX; fl++) {
      F[b.st].apts.forEach(function (a) {
        ALL.push({ id: b.id + '-' + fl + '-' + a.n, b: b, sec: b.id, st: b.st, mir: mir, floor: fl, n: a.n, type: a.type,
          total: a.total, flat: a.flat, live: a.live, phase: b.phase });
      });
    }
  });
  var BY_ID = {}; ALL.forEach(function (f) { BY_ID[f.id] = f; });
  var AREA_MIN = Math.floor(Math.min.apply(null, ALL.map(function (f) { return f.total; })));
  var AREA_MAX = Math.ceil(Math.max.apply(null, ALL.map(function (f) { return f.total; })));

  /* ───────── избранное: хранится в браузере посетителя ───────── */
  var FAV = [];
  try { FAV = (JSON.parse(localStorage.getItem('alta-fav')) || []).filter(function (id) { return BY_ID[id]; }); } catch (e) {}
  function isFav(id) { return FAV.indexOf(id) >= 0; }
  function favBtn(id, cls) {
    var on = isFav(id);
    return '<button type="button" class="fav ' + cls + '" data-fav="' + id + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Убрать из избранного' : 'В избранное') + '" title="' + (on ? 'Убрать из избранного' : 'В избранное') + '">' + IC.heart + '</button>';
  }
  function saveFav() {
    try { localStorage.setItem('alta-fav', JSON.stringify(FAV)); } catch (e) {}
    $$('[data-fav]', root).forEach(function (b) {
      var on = isFav(b.dataset.fav), t = on ? 'Убрать из избранного' : 'В избранное';
      b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', t); b.title = t;
    });
    favEl.querySelector('b').textContent = FAV.length || '';
    favEl.classList.toggle('has-n', !!FAV.length);
  }
  function toggleFav(id) {
    var i = FAV.indexOf(id);
    if (i < 0) FAV.push(id); else FAV.splice(i, 1);
    saveFav();
    say(i < 0 ? 'Квартира в избранном' : 'Убрали из избранного');
    if (S.only && S.only.kind === 'fav') { S.only.ids = FAV.slice(); apply(true); }
  }

  // цена: появится, когда в data.js будет заполнен блок prices (цена за м² по секциям или по типам)
  function priceOf(f) {
    var P = D.prices; if (!P) return null;
    var m2 = (P.bySection && P.bySection[f.sec]) || (P.byType && P.byType[f.type]) || P.perM2;
    if (!m2) return null;
    if (P.floorStep) m2 += (f.floor - FLOOR_MIN) * P.floorStep;
    return { m2: m2, sum: Math.round(m2 * f.total / 1000) * 1000 };
  }
  function handover(f) { return D.handover && D.handover[f.phase] || null; }

  /* ───────── планировка квартиры: SVG по чертежу ───────── */
  var ROOMFILL = { bath: '#e4ecee', loggia: '#ece5d4', hall: '#f4efe4', closet: '#f1ebdd' };
  var NOFURN = { rug: 1, rugr: 1, accent: 1, headpanel: 1, slats: 1, pendant: 1, curtain: 1, mirror: 1, floorlamp: 1, lamp: 1 };
  var svgCache = {};
  function clipRect(r, b) {
    var x0 = Math.max(r[0], b[0]), z0 = Math.max(r[1], b[1]), x1 = Math.min(r[2], b[2]), z1 = Math.min(r[3], b[3]);
    return x1 > x0 && z1 > z0 ? [x0, z0, x1, z1] : null;
  }
  function planSVG(st, n, mir, opts) {
    opts = opts || {};
    var key = st + '|' + n + '|' + mir + '|' + (opts.labels ? 1 : 0);
    if (svgCache[key]) return svgCache[key];
    var w = W[st], a = w && w.apts[n];
    if (!a) return '';
    var s = mir ? -1 : 1, P = 0.45;
    var bx = a.box, x0 = bx[0] - P, z0 = bx[1] - P, x1 = bx[2] + P, z1 = bx[3] + P;
    var vx = s > 0 ? x0 : -x1, vw = x1 - x0, vh = z1 - z0;
    var X = function (x) { return (s * x).toFixed(3); }, Z = function (z) { return z.toFixed(3); };
    var poly = function (p) { return p.map(function (q) { return X(q[0]) + ',' + Z(q[1]); }).join(' '); };
    var rect = function (r, cls) {
      var xa = s * r[0], xb = s * r[2];
      return '<rect class="' + cls + '" x="' + Math.min(xa, xb).toFixed(3) + '" y="' + Z(r[1]) + '" width="' + Math.abs(xb - xa).toFixed(3) + '" height="' + (r[3] - r[1]).toFixed(3) + '"/>';
    };
    var cid = 'cp' + st + '_' + n + (mir ? 'm' : '') + (opts.labels ? 'l' : '');
    var h = '<svg class="plan-svg" viewBox="' + vx.toFixed(2) + ' ' + z0.toFixed(2) + ' ' + vw.toFixed(2) + ' ' + vh.toFixed(2) + '" role="img" aria-label="Планировка">';
    h += '<defs><clipPath id="' + cid + '">' + a.rooms.map(function (r) { return (r.fp || r.poly).map(function (p) { return '<polygon points="' + poly(p) + '"/>'; }).join(''); }).join('') + '</clipPath></defs>';
    // комнаты
    a.rooms.forEach(function (r) {
      var fill = ROOMFILL[r.k] || '#fbf9f3';
      (r.fp || r.poly).forEach(function (p) { h += '<polygon points="' + poly(p) + '" fill="' + fill + '"/>'; });
    });
    // мебель
    h += '<g class="pf">';
    a.furn.forEach(function (f) {
      if (NOFURN[f[0]]) return;
      var ww = f[3], dd = f[4], rot = f[5], sw = rot % 2 ? dd : ww, sd = rot % 2 ? ww : dd;
      if (f[0] === 'plant') { h += '<circle cx="' + X(f[1]) + '" cy="' + Z(f[2]) + '" r="' + (Math.min(ww, dd) / 2).toFixed(3) + '"/>'; return; }
      var rr = /tub|toilet|vanity|wcsink|chair|armch|sofa|bed|pouf|stool/.test(f[0]) ? 0.08 : 0.03;
      h += '<rect x="' + (s * f[1] - sw / 2).toFixed(3) + '" y="' + (f[2] - sd / 2).toFixed(3) + '" width="' + sw.toFixed(3) + '" height="' + sd.toFixed(3) + '" rx="' + rr + '"/>';
    });
    h += '</g>';
    // стены, окна, входная дверь — только в пределах квартиры
    var cb = [x0, z0, x1, z1];
    h += '<g clip-path="url(#' + cid + ')">';
    w.walls.forEach(function (r) { var c = clipRect(r, cb); if (c) h += rect(c, 'pw'); });
    w.win.forEach(function (r) { var c = clipRect(r, cb); if (c) h += rect(c, 'pn'); });
    (w.entr || []).forEach(function (r) { var c = clipRect(r, cb); if (c) h += rect(c, 'pe'); });
    h += '</g>';
    // площади комнат
    a.rooms.forEach(function (r) {
      if (!r.c || r.a < 1.2) return;
      var fs = Math.max(0.3, Math.min(0.46, Math.sqrt(r.a) * 0.12));
      if (opts.labels) {
        h += '<text class="pt-n" x="' + X(r.c[0]) + '" y="' + (r.c[1] - fs * 0.25).toFixed(3) + '" font-size="' + (fs * 0.78).toFixed(3) + '">' + r.name + '</text>';
        h += '<text class="pt" x="' + X(r.c[0]) + '" y="' + (r.c[1] + fs * 0.95).toFixed(3) + '" font-size="' + fs.toFixed(3) + '">' + fmt(r.a, 1) + '</text>';
      } else {
        h += '<text class="pt" x="' + X(r.c[0]) + '" y="' + (r.c[1] + fs * 0.35).toFixed(3) + '" font-size="' + fs.toFixed(3) + '">' + fmt(r.a, 1) + '</text>';
      }
    });
    h += '</svg>';
    return (svgCache[key] = h);
  }

  /* ───────── разметка ───────── */
  var root = $('#catalog');
  if (!root) return;
  var listEl = $('#catList'), countEl = $('#catCount'), tabsEl = $('#catTabs'), subEl = $('#catSub'),
      moreBtn = $('#catMore'), sheet = $('#catSheet'), filtersEl = $('#catFilters'), fBtn = $('#catFilterBtn'),
      modal = $('#flat'), toast = $('#catToast'), favEl = $('#catFav'), onlyEl = $('#catOnly');

  var S = { tab: 'all', sub: 'any', secs: [], fl: [FLOOR_MIN, FLOOR_MAX], ar: [AREA_MIN, AREA_MAX], sort: 'area-asc', shown: 0, view: 'flats', only: null };   // only — показать готовый список: избранное или присланную подборку
  var PAGE = 24, current = [];

  tabsEl.innerHTML = TABS.map(function (t) {
    var c = ALL.filter(function (f) { return t.id === 'all' || TYPES[f.type].rooms === +t.id; }).length;
    return '<button class="cat-tab" type="button" role="tab" data-tab="' + t.id + '" aria-selected="' + (t.id === 'all') + '">' + t.label + '<span>' + fmt(c) + '</span></button>';
  }).join('');

  function dual(id, lo, hi, step, unit) {
    return '<div class="cat-range" data-range="' + id + '">' +
      '<div class="cat-range-v"><span data-v="0"></span><span data-v="1"></span></div>' +
      '<div class="cat-range-t"><i></i><input type="range" min="' + lo + '" max="' + hi + '" step="' + step + '" value="' + lo + '" aria-label="' + unit + ' от">' +
      '<input type="range" min="' + lo + '" max="' + hi + '" step="' + step + '" value="' + hi + '" aria-label="' + unit + ' до"></div></div>';
  }
  filtersEl.innerHTML =
    '<div class="cat-f"><p class="cat-f-l">Секция</p><div class="cat-secs" id="catSecs">' +
      HOMES.map(function (b) { return '<button type="button" class="cat-sec" data-sec="' + b.id + '" aria-pressed="false">' + b.id + '</button>'; }).join('') +
    '</div></div>' +
    '<div class="cat-f"><p class="cat-f-l">Этаж</p>' + dual('fl', FLOOR_MIN, FLOOR_MAX, 1, 'Этаж') + '</div>' +
    '<div class="cat-f"><p class="cat-f-l">Площадь, м²</p>' + dual('ar', AREA_MIN, AREA_MAX, 1, 'Площадь') + '</div>' +
    '<div class="cat-f cat-f-sort"><p class="cat-f-l">Сортировка</p><select id="catSort" class="cat-select" aria-label="Сортировка">' +
      '<option value="area-asc">Сначала меньше площадь</option><option value="area-desc">Сначала больше площадь</option>' +
      '<option value="floor-desc">Сначала выше этаж</option><option value="floor-asc">Сначала ниже этаж</option>' +
      '<option value="sec">По секциям</option></select></div>' +
    '<button type="button" class="cat-reset" id="catReset">Сбросить фильтры</button>';

  function syncRange(id, dragging) {
    var box = $('[data-range="' + id + '"]', filtersEl), ins = $$('input', box), v = S[id];
    if (!dragging) { ins[0].value = v[0]; ins[1].value = v[1]; }
    var lo = +ins[0].min, hi = +ins[0].max, a = (v[0] - lo) / (hi - lo), b = (v[1] - lo) / (hi - lo);
    var at = function (k) { return 'calc(22px + (100% - 44px) * ' + k.toFixed(4) + ')'; };      // 22px — половина бегунка
    $('i', box).style.cssText = 'left:' + at(a) + ';right:' + at(1 - b);
    $('[data-v="0"]', box).textContent = 'от ' + v[0];
    $('[data-v="1"]', box).textContent = 'до ' + v[1];
  }
  $$('.cat-range', filtersEl).forEach(function (box) {
    var id = box.dataset.range, ins = $$('input', box);
    ins.forEach(function (inp, k) {
      inp.addEventListener('input', function () {
        var a = +ins[0].value, b = +ins[1].value;
        S[id] = [Math.min(a, b), Math.max(a, b)];        // бегунки могут поменяться местами — так они не застревают друг на друге
        syncRange(id, true); leaveOnly(); apply();
      });
      inp.addEventListener('change', function () { syncRange(id); });
    });
    // нажатие на дорожку: ближний бегунок переходит в это место
    $('.cat-range-t', box).addEventListener('click', function (e) {
      if (e.target.tagName === 'INPUT') return;
      var r = this.getBoundingClientRect(), lo = +ins[0].min, hi = +ins[0].max;
      var v = Math.max(lo, Math.min(hi, Math.round(lo + (e.clientX - r.left - 22) / (r.width - 44) * (hi - lo))));
      var k = Math.abs(v - S[id][0]) < Math.abs(v - S[id][1]) || (v < S[id][0]) ? 0 : 1;
      S[id] = k ? [S[id][0], v] : [v, S[id][1]]; syncRange(id); leaveOnly(); apply();
    });
    syncRange(id);
  });

  /* ───────── фильтрация и вывод ───────── */
  function match(f) {
    var t = TYPES[f.type];
    if (S.tab !== 'all' && t.rooms !== +S.tab) return false;
    if (S.sub === 'euro' && !t.euro) return false;
    if (S.sub === 'classic' && t.euro) return false;
    if (S.secs.length && S.secs.indexOf(f.sec) < 0) return false;
    if (f.floor < S.fl[0] || f.floor > S.fl[1]) return false;
    if (f.total < S.ar[0] - 0.001 || f.total > S.ar[1] + 0.999) return false;
    return true;
  }
  var SORTS = {
    'area-asc': function (a, b) { return a.total - b.total || a.sec - b.sec || a.floor - b.floor; },
    'area-desc': function (a, b) { return b.total - a.total || a.sec - b.sec || a.floor - b.floor; },
    'floor-desc': function (a, b) { return b.floor - a.floor || a.total - b.total; },
    'floor-asc': function (a, b) { return a.floor - b.floor || a.total - b.total; },
    'sec': function (a, b) { return a.sec - b.sec || a.floor - b.floor || a.n - b.n; }
  };
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; }

  function activeCount() {
    return (S.secs.length ? 1 : 0) + (S.fl[0] !== FLOOR_MIN || S.fl[1] !== FLOOR_MAX ? 1 : 0) + (S.ar[0] !== AREA_MIN || S.ar[1] !== AREA_MAX ? 1 : 0);
  }

  function card(f) {
    var t = TYPES[f.type], p = priceOf(f);
    return '<article class="cat-card" data-flat="' + f.id + '">' +
      '<button type="button" class="cat-card-hit" data-open="' + f.id + '" aria-label="' + t.name + ', ' + fmt(f.total, 2) + ' м², секция ' + f.sec + ', этаж ' + f.floor + '"></button>' +
      '<div class="cat-plan">' + planSVG(f.st, f.n, f.mir) + '</div>' +
      '<div class="cat-info">' +
        '<p class="cat-type">' + t.name + '</p>' +
        '<p class="cat-area">' + fmt(f.total, 2) + '<span> м²</span></p>' +
        '<dl class="cat-meta"><div><dt>Этаж</dt><dd>' + f.floor + '<small> из 16</small></dd></div><div><dt>Секция</dt><dd>' + f.sec + '</dd></div><div><dt>Очередь</dt><dd>' + ROMAN[f.phase] + '</dd></div></dl>' +
        (p ? '<p class="cat-price">' + fmt(p.sum) + ' ₽</p>' : '<p class="cat-price is-ask">Цена по запросу</p>') +
      '</div>' +
      favBtn(f.id, 'cat-heart') +
      '<button type="button" class="cat-3d" data-walk="' + f.id + '" aria-label="3D-прогулка">3D</button>' +
      '</article>';
  }

  // режим «Планировки»: одинаковые квартиры (та же планировка, та же сторона) — одной карточкой
  function groupPlans(list) {
    var g = {}, out = [];
    list.forEach(function (f) {
      var k = f.st + '|' + f.n + '|' + f.mir, x = g[k];
      if (!x) { x = g[k] = { rep: f, n: 0, secs: [], lo: 99, hi: 0 }; out.push(x); }
      x.n++; if (x.secs.indexOf(f.sec) < 0) x.secs.push(f.sec);
      x.lo = Math.min(x.lo, f.floor); x.hi = Math.max(x.hi, f.floor);
      if (f.floor < x.rep.floor && f.sec === x.rep.sec) x.rep = f;
    });
    return out;
  }
  function planCard(x) {
    var f = x.rep, t = TYPES[f.type];
    x.secs.sort(function (a, b) { return a - b; });
    return '<article class="cat-card" data-flat="' + f.id + '">' +
      '<button type="button" class="cat-card-hit" data-open="' + f.id + '" aria-label="' + t.name + ', ' + fmt(f.total, 2) + ' м², ' + x.n + ' квартир"></button>' +
      '<div class="cat-plan">' + planSVG(f.st, f.n, f.mir) + '</div>' +
      '<div class="cat-info">' +
        '<p class="cat-type">' + t.name + '</p>' +
        '<p class="cat-area">' + fmt(f.total, 2) + '<span> м²</span></p>' +
        '<dl class="cat-meta"><div><dt>' + (x.secs.length > 1 ? 'Секции' : 'Секция') + '</dt><dd>' + x.secs.join(', ') + '</dd></div><div><dt>Этажи</dt><dd>' + (x.lo === x.hi ? x.lo : x.lo + '–' + x.hi) + '</dd></div></dl>' +
        '<p class="cat-price is-ask">' + fmt(x.n) + ' ' + plural(x.n, 'квартира', 'квартиры', 'квартир') + ' с такой планировкой</p>' +
      '</div>' +
      '<button type="button" class="cat-3d" data-walk="' + f.id + '" aria-label="3D-прогулка">3D</button>' +
      '</article>';
  }

  function apply(keepScroll) {
    var only = S.only, plans = S.view === 'plans' && !only;
    var flats = (only ? only.ids.map(function (id) { return BY_ID[id]; }) : ALL.filter(match)).sort(SORTS[S.sort]);
    current = plans ? groupPlans(flats) : flats;
    root.classList.toggle('is-only', !!only);
    favEl.setAttribute('aria-pressed', String(!!only && only.kind === 'fav'));
    var n = flats.length;
    if (only) countEl.textContent = (only.kind === 'fav' ? 'Избранное: ' : 'Подборка: ') + n + ' ' + plural(n, 'квартира', 'квартиры', 'квартир');
    else countEl.textContent = n ? 'Найдено ' + fmt(n) + ' ' + plural(n, 'квартира', 'квартиры', 'квартир') +
      (plans ? ', ' + current.length + ' ' + plural(current.length, 'планировка', 'планировки', 'планировок') : '') : 'Таких квартир нет';
    $('#catApply').textContent = n ? 'Показать ' + fmt(n) + ' ' + plural(n, 'квартиру', 'квартиры', 'квартир') : 'Ничего не найдено';
    var ac = activeCount();
    fBtn.querySelector('b').textContent = ac ? ac : '';
    fBtn.classList.toggle('has-n', !!ac);
    onlyEl.hidden = !only;
    if (only) onlyEl.innerHTML =
      (n ? '<button type="button" class="cat-chip" data-only="send">Отправить список</button>' : '') +
      (only.kind === 'shared' && n ? '<button type="button" class="cat-chip" data-only="keep">Сохранить в избранное</button>' : '') +
      '<button type="button" class="cat-chip" data-only="exit">Все квартиры</button>';
    if (only && only.kind === 'shared') root.dataset.url = listHash(only.ids); else delete root.dataset.url;
    S.shown = 0; listEl.innerHTML = '';
    if (!n && only) listEl.innerHTML = '<div class="cat-empty"><p>Здесь появятся квартиры, которые вы отметите сердечком. Список сохранится в этом браузере.</p></div>';
    else if (!n) listEl.innerHTML = '<div class="cat-empty"><p>По этим условиям квартир нет.</p><button type="button" class="btn btn-line" data-reset>Сбросить фильтры</button></div>';
    more();
    if (!keepScroll) $('.cat-body', root).scrollTop = 0;
  }
  function more() {
    var next = current.slice(S.shown, S.shown + PAGE);
    listEl.insertAdjacentHTML('beforeend', next.map(S.view === 'plans' && !S.only ? planCard : card).join(''));
    S.shown += next.length;
    moreBtn.hidden = S.shown >= current.length;
    moreBtn.textContent = 'Показать ещё ' + Math.min(PAGE, current.length - S.shown);
  }
  moreBtn.addEventListener('click', more);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { if (es[0].isIntersecting && !moreBtn.hidden && root.classList.contains('is-open')) more(); },
      { root: $('.cat-body', root), rootMargin: '600px 0px' }).observe(moreBtn);
  }

  function leaveOnly() { S.only = null; }
  function listHash(ids) { return '#podborka-' + ids.join('.'); }
  favEl.addEventListener('click', function () {
    if (S.only && S.only.kind === 'fav') leaveOnly(); else S.only = { kind: 'fav', ids: FAV.slice() };
    apply();
  });
  onlyEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-only]'); if (!b) return;
    var k = b.dataset.only;
    if (k === 'exit') { leaveOnly(); apply(); }
    else if (k === 'keep') {
      S.only.ids.forEach(function (id) { if (!isFav(id)) FAV.push(id); });
      saveFav(); S.only = { kind: 'fav', ids: FAV.slice() }; apply(); say('Сохранили в избранное');
    } else if (k === 'send') {
      var n = S.only.ids.length;
      sendLink(location.origin + location.pathname + listHash(S.only.ids), 'ЖК Первый: ' + n + ' ' + plural(n, 'квартира', 'квартиры', 'квартир'), 'Ссылка на список скопирована');
    }
  });

  function setTab(id) {
    leaveOnly();
    S.tab = id; if (id === 'all' || id === '0' || id === '1') S.sub = 'any';
    $$('.cat-tab', tabsEl).forEach(function (b) {
      var on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on));
      if (on && tabsEl.scrollWidth > tabsEl.clientWidth) tabsEl.scrollTo({ left: b.offsetLeft - tabsEl.firstChild.offsetLeft - (tabsEl.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
    });
    var showSub = id === '2' || id === '3';
    subEl.hidden = !showSub;
    if (showSub) {
      var euro = id === '2' ? 'Евродвушки' : 'Евротрёшки';
      subEl.innerHTML = [['any', 'Все'], ['euro', euro + ' (кухня-гостиная)'], ['classic', 'С отдельной кухней']].map(function (o) {
        return '<button type="button" class="cat-chip" data-sub="' + o[0] + '" aria-pressed="' + (S.sub === o[0]) + '">' + o[1] + '</button>';
      }).join('');
    }
    apply();
  }
  tabsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
  subEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sub]'); if (!b) return;
    S.sub = b.dataset.sub; $$('[data-sub]', subEl).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); apply();
  });
  $('#catSecs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sec]'); if (!b) return;
    var id = +b.dataset.sec, i = S.secs.indexOf(id);
    if (i < 0) S.secs.push(id); else S.secs.splice(i, 1);
    b.setAttribute('aria-pressed', String(i < 0)); leaveOnly(); apply();
  });
  $('#catSort').addEventListener('change', function (e) { S.sort = e.target.value; apply(); });
  $('#catView').addEventListener('click', function (e) {
    var b = e.target.closest('[data-view]'); if (!b || (b.dataset.view === S.view && !S.only)) return;
    S.view = b.dataset.view; leaveOnly();
    $$('[data-view]', this).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    apply();
  });
  function reset() {
    leaveOnly(); S.secs = []; S.fl = [FLOOR_MIN, FLOOR_MAX]; S.ar = [AREA_MIN, AREA_MAX];
    $$('[data-sec]', filtersEl).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    syncRange('fl'); syncRange('ar'); apply();
  }
  $('#catReset').addEventListener('click', reset);
  root.addEventListener('click', function (e) {
    if (e.target.closest('[data-reset]')) { reset(); return; }
    var h = e.target.closest('[data-fav]'); if (h) { toggleFav(h.dataset.fav); return; }
    var w = e.target.closest('[data-walk]'); if (w) { walk(BY_ID[w.dataset.walk]); return; }
    var o = e.target.closest('[data-open]'); if (o) { openFlat(o.dataset.open); return; }
  });

  // шторка фильтров на телефоне
  function sheetOpen(on) {
    root.classList.toggle('is-sheet', on);
    fBtn.setAttribute('aria-expanded', String(on));
  }
  fBtn.addEventListener('click', function () { sheetOpen(!root.classList.contains('is-sheet')); });
  $('#catApply').addEventListener('click', function () { sheetOpen(false); });
  $('#catSheetBg').addEventListener('click', function () { sheetOpen(false); });

  /* ───────── открыть / закрыть каталог ───────── */
  var lastFocus = null;
  function open(opts) {
    opts = opts || {};
    lastFocus = document.activeElement;
    root.classList.add('is-open'); root.inert = false; root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cat-open');
    var nav = document.getElementById('nav'); if (nav && nav.classList.contains('is-open')) { nav.classList.remove('is-open'); var bg = document.getElementById('burger'); if (bg) bg.setAttribute('aria-expanded', 'false'); }
    if (opts.type) { var t = TYPES[opts.type]; S.sub = t.rooms >= 2 ? (t.euro ? 'euro' : 'classic') : 'any'; setTab(String(t.rooms)); }
    else if (opts.tab != null) setTab(String(opts.tab));
    else if (!current.length) apply();
    setTimeout(function () { $('#catTitle').focus({ preventScroll: true }); }, 60);
  }
  function close() {
    closeFlat(true);
    sheetOpen(false);
    root.classList.remove('is-open', 'is-solo'); root.inert = true; root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('cat-open'); solo = false;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $('#catClose').addEventListener('click', close);

  /* ───────── окно квартиры ───────── */
  var fl = null, solo = false;
  function rowsHTML(list) { return '<dl class="fl-rows">' + list.filter(Boolean).map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>'; }
  function openFlat(id) {
    var f = BY_ID[id]; if (!f) return;
    fl = f; modal.dataset.id = f.id;      // по нему nav.js пишет адрес #kv-…
    var t = TYPES[f.type], p = priceOf(f), ho = handover(f), wa = W[f.st] && W[f.st].apts[f.n];
    var rooms = wa ? wa.rooms.slice().sort(function (a, b) { return b.a - a.a; }) : [];
    var subj = encodeURIComponent('Квартира: ' + t.name + ', ' + fmt(f.total, 2) + ' м², секция ' + f.sec + ', этаж ' + f.floor);
    var body = encodeURIComponent('Здравствуйте! Интересует квартира: ' + t.name + ', ' + fmt(f.total, 2) + ' м², секция ' + f.sec + ', этаж ' + f.floor + '.\n' + location.origin + location.pathname + '#kv-' + f.id + '\n\nМой телефон: ');
    var floors = '';
    for (var k = FLOOR_MIN; k <= FLOOR_MAX; k++) floors += '<button type="button" class="fl-floor' + (k === f.floor ? ' is-on' : '') + '" data-floor="' + k + '" aria-pressed="' + (k === f.floor) + '">' + k + '</button>';
    $('#flatBody').innerHTML =
      '<div class="fl-plan">' + planSVG(f.st, f.n, f.mir, { labels: true }) + '</div>' +
      '<div class="fl-side">' +
        '<p class="fl-type">' + t.name + '</p>' +
        '<h2 class="fl-area" id="flatTitle">' + fmt(f.total, 2) + ' <span>м²</span></h2>' +
        (p ? '<p class="fl-price">' + fmt(p.sum) + ' ₽<span>' + fmt(p.m2) + ' ₽ за м²</span></p>' : '') +
        '<p class="fl-mort"><b>2%</b><span>Ипотека для всех. Условия и расчёт платежа — в отделе продаж</span></p>' +
        (TEL ? '<a class="fl-tel" href="' + TELHREF + '">Отдел продаж: ' + TEL + '</a>' : '') +
        rowsHTML([['Этаж', f.floor + ' из 16'], ['Секция', String(f.sec)], ['Очередь', ROMAN[f.phase]], ho ? ['Срок сдачи', ho] : null,
          ['Площадь квартиры', fmt(f.flat, 2) + ' м²'], ['Жилая площадь', fmt(f.live, 2) + ' м²']]) +
        (rooms.length ? '<p class="fl-sub">Комнаты</p><ul class="fl-rooms">' + rooms.map(function (r) { return '<li><span>' + r.name + '</span><b>' + fmt(r.a, 1) + ' м²</b></li>'; }).join('') + '</ul>' : '') +
        '<p class="fl-sub">Та же планировка на других этажах</p><div class="fl-floors" id="flFloors">' + floors + '</div>' +
        '<p class="fl-note">Общая площадь — с учётом лоджий и балконов. Планировка по проекту, мебель показана для примера. ' +
          (window.ALTA_docsNote ? window.ALTA_docsNote() : '') + '<a href="#dokumenty" data-docs>Документы застройщика</a></p>' +
      '</div>';
    $('#flatActs').innerHTML =
      (M && TEL ? '<a class="btn btn-solid" href="' + TELHREF + '">Позвонить</a>' : '<button type="button" class="btn btn-solid" data-act="walk">Прогуляться в 3D</button>') +
      '<a class="btn btn-line" data-act="price" href="mailto:' + MAIL + '?subject=' + subj + '&body=' + body + '">' + (p ? 'Забронировать' : 'Узнать цену') + '</a>' +
      (M && TEL ? '<button type="button" class="fl-link" data-act="walk">Прогулка в 3D</button>' : '') +
      '<button type="button" class="fl-link" data-act="floor">Показать на этаже</button>';
    $('#flatTools').innerHTML = favBtn(f.id, 'fl-tool') +
      '<button type="button" class="fl-tool" data-act="share" aria-label="Поделиться" title="Поделиться">' + IC.share + '</button>';
    modal.classList.add('is-open'); modal.inert = false; modal.setAttribute('aria-hidden', 'false');
    document.title = t.name + ' ' + fmt(f.total, 2) + ' м² — ЖК Первый, Краснодон';
    setTimeout(function () { $('#flatClose').focus({ preventScroll: true }); }, 40);
  }
  var baseTitle = document.title;
  function closeFlat(quiet) {
    if (!modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open'); modal.inert = true; modal.setAttribute('aria-hidden', 'true');
    document.title = baseTitle;
    if (solo && !quiet) { close(); return; }
    var c = fl && $('[data-flat="' + fl.id + '"] .cat-card-hit', listEl); if (c && !quiet) c.focus({ preventScroll: true });
  }
  $('#flatClose').addEventListener('click', function () { closeFlat(); });
  modal.addEventListener('click', function (e) {
    if (e.target === modal) { closeFlat(); return; }
    var b = e.target.closest('[data-floor]');
    if (b && fl) { openFlat(fl.sec + '-' + b.dataset.floor + '-' + fl.n); return; }
    var a = e.target.closest('[data-act]'); if (!a || !fl) return;
    var act = a.dataset.act;
    if (act === 'walk') walk(fl);
    else if (act === 'floor') { if (window.ALTA_openPicker) window.ALTA_openPicker(fl.sec, fl.floor, fl.n); }
    else if (act === 'share') share(fl);
  });

  function walk(f) {
    if (!f || !window.ALTA_openWalk) return;
    var t = TYPES[f.type];
    window.ALTA_openWalk({ st: f.st, n: f.n, mirror: f.mir, floor: f.floor, section: f.sec, name: t.name, total: f.total,
      tour: { type: f.type, name: t.name, n: f.n, floor: f.floor, section: f.sec, total: f.total } });
  }
  function say(msg) {
    toast.textContent = msg; toast.classList.add('is-on');
    clearTimeout(say.t); say.t = setTimeout(function () { toast.classList.remove('is-on'); }, 2600);
  }
  function share(f) {
    var t = TYPES[f.type], url = location.origin + location.pathname + '#kv-' + f.id,
        text = t.name + ' ' + fmt(f.total, 2) + ' м², секция ' + f.sec + ', этаж ' + f.floor;
    sendLink(url, text, 'Ссылка на квартиру скопирована');
  }
  function sendLink(url, text, okText) {
    if (navigator.share) { navigator.share({ title: text, text: text, url: url }).catch(function () {}); return; }
    var done = function () { say(okText); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { prompt('Скопируйте ссылку', url); });
    else prompt('Скопируйте ссылку', url);
  }

  // Esc: сначала окно квартиры, потом шторка, потом каталог (если поверх не открыт 3D-выбор или прогулка)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !root.classList.contains('is-open')) return;
    if (document.body.classList.contains('picker-open') || document.body.classList.contains('walk-open') || document.body.classList.contains('tour-open')) return;
    if (modal.classList.contains('is-open')) closeFlat();
    else if (root.classList.contains('is-sheet')) sheetOpen(false);
    else close();
  });

  /* ───────── входы в каталог ───────── */
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-catalog]');
    if (!c) return;
    e.preventDefault(); e.stopPropagation();
    var v = c.dataset.catalog;
    if (TYPES[v]) open({ type: v }); else if (/^[0-3]$/.test(v)) open({ tab: v }); else open({ tab: 'all' });
  }, true);

  function fromHash(h) {
    h = typeof h === 'string' ? h : location.hash || '';
    try { h = decodeURIComponent(h); } catch (e) { return false; }
    var m = /^#kv-(\d+-\d+-\d+)$/.exec(h);
    var here = root.classList.contains('is-open');
    if (m && BY_ID[m[1]]) {
      if (here && modal.classList.contains('is-open') && fl && fl.id === m[1]) return true;
      if (!here) open(); openFlat(m[1]); return true;
    }
    if (h === '#kvartiry-vse') { if (!here) open(); return true; }
    m = /^#podborka-(.+)$/.exec(h);
    if (m) {
      var ids = m[1].split('.').filter(function (id, i, a) { return BY_ID[id] && a.indexOf(id) === i; });
      if (!ids.length) return false;
      if (here && S.only && S.only.kind === 'shared' && S.only.ids.join() === ids.join()) return true;   // вернулись из карточки — список на месте
      S.only = { kind: 'shared', ids: ids };
      if (!here) open(); apply(); return true;
    }
    return false;
  }
  window.addEventListener('hashchange', function () { fromHash(); });
  saveFav();
  var call = $('#catCall'); if (call && TEL) { call.href = TELHREF; call.hidden = false; }
  fromHash(window.ALTA_hash0 || location.hash);

  window.ALTA_openCatalog = open;
  // solo — только окно квартиры поверх того, откуда его открыли (выбор по этажам, 3D-выбор); закрытие возвращает туда же
  window.ALTA_openFlat = function (id, o) {
    if (o && o.solo && !root.classList.contains('is-open')) { solo = true; root.classList.add('is-solo'); }
    open(); openFlat(id);
  };
  window.ALTA_planSVG = planSVG;
})();
