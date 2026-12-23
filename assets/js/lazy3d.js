/* 3D-модули: на компьютере подгружаются следом за страницей, на телефоне — только когда нажали кнопку 3D.
   До загрузки вместо настоящих функций стоят заглушки: они дожидаются файлов и открывают то, что просили. */
(function () {
  'use strict';
  var M = document.documentElement.classList.contains('m');
  var me = document.currentScript, V = me && /\?.*/.exec(me.src) ? /\?.*/.exec(me.src)[0] : '';
  var FILES = ['three.min', 'ground', 'genplan3d', 'picker3d', 'tour', 'walk3d'];
  var job = null, note = document.getElementById('load3d'), noteT = 0;

  var done = {};
  function src(f) { return 'assets/js/' + f + '.js' + V; }
  function run(f) {
    if (done[f]) return Promise.resolve();
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src(f);
      s.onload = function () { done[f] = 1; ok(); };
      s.onerror = function () { s.remove(); no(new Error(f)); };
      document.body.appendChild(s);
    });
  }
  function load() {
    if (job) return job;
    FILES.forEach(function (f) {                                    // качаем всё сразу…
      if (done[f]) return;
      var l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = src(f); document.head.appendChild(l);
    });
    job = FILES.reduce(function (p, f) { return p.then(function () { return run(f); }); }, Promise.resolve());   // …а выполняем по порядку
    job.catch(function () { job = null; });
    return job;
  }
  function say(t, hide) {
    if (!note) return;
    clearTimeout(noteT);
    note.textContent = t || ''; note.classList.toggle('is-on', !!t);
    if (hide) noteT = setTimeout(function () { say(''); }, hide);
  }
  var stubs = {}, last = 0;
  function where() {                                                // какие окна открыты: если посетитель ушёл, 3D не открываем
    var c = document.body.classList, f = document.getElementById('flat');
    return ['cat-open', 'ch-open', 'docs-open', 'picker-open', 'walk-open', 'tour-open'].map(function (k) { return +c.contains(k); }).join('') + (f && f.classList.contains('is-open') ? f.dataset.id : '');
  }
  function stub(name) {
    stubs[name] = window[name] = function () {
      var a = arguments, me = ++last, from = where();
      say('Загружаем 3D…');
      load().then(function () {
        if (me !== last) return;
        say('');
        if (name !== 'ALTA_gpStart' && where() !== from) return;
        if (window[name] !== stubs[name]) window[name].apply(null, a);
      }, function () { say('3D не загрузилось. Проверьте интернет и нажмите ещё раз', 4000); });
    };
  }
  ['ALTA_openPicker', 'ALTA_openWalk', 'ALTA_openTour'].forEach(stub);
  if (M) stub('ALTA_gpStart');
  else load().catch(function () {});
})();
