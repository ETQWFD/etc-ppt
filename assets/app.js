/* ============================================================
   etc · 网页版 PPT 播放器  (只读播放，不可编辑)
   by etc|高俊
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };

  var els = {
    stage: $('#stage'),
    layerA: $('#layerA'),
    layerB: $('#layerB'),
    empty: $('#stageEmpty'),
    loading: $('#loading'),
    loadBar: $('#loadBar'),
    loadText: $('#loadText'),
    splash: $('#splash'),
    splashTitle: $('#splashTitle'),
    splashSub: $('#splashSub'),
    splashMeta: $('#splashMeta'),
    splashBtn: $('#splashBtn'),
    brand: $('#brand'),
    controls: $('#controls'),
    btnPrev: $('#btnPrev'),
    btnNext: $('#btnNext'),
    btnOverview: $('#btnOverview'),
    btnFull: $('#btnFull'),
    counter: $('#counter'),
    total: $('#total'),
    progress: $('#progress'),
    progressFill: $('#progressFill'),
    overview: $('#overview'),
    ovGrid: $('#ovGrid'),
    btnOvClose: $('#btnOvClose'),
    toast: $('#toast')
  };

  var state = {
    slides: [],
    index: 0,
    total: 0,
    ratio: 16 / 9,
    title: 'etc',
    ready: false,
    started: false,
    ovOpen: false,
    ovBuilt: false,
    loaded: 0
  };

  var front = els.layerA;
  var back = els.layerB;
  var seq = 0;
  var idleTimer = null;
  var toastTimer = null;
  var wheelLock = 0;

  /* ---------------- 工具 ---------------- */
  function clamp(n) { return Math.max(0, Math.min(state.total - 1, n)); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function toast(msg, ms) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, ms || 1600);
  }

  /* ---------------- 显示幻灯片 ---------------- */
  function paint(i, instant) {
    var src = state.slides[i];
    if (!src) return;
    var my = ++seq;

    var img = new Image();
    img.decoding = 'async';
    img.onload = function () {
      if (my !== seq) return;             // 已被更新的翻页取代
      if (instant) {
        front.src = src;
        front.classList.add('show');
      } else {
        back.src = src;
        // 触发一次重排，保证过渡生效
        void back.offsetWidth;
        back.classList.add('show');
        front.classList.remove('show');
        var t = front; front = back; back = t;
      }
      state.index = i;
      updateUI();
      if (window.ETC_INK) window.ETC_INK.onSlide(i);
      try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) {}
    };
    img.onerror = function () {
      if (my !== seq) return;
      state.index = i;
      updateUI();
    };
    img.src = src;

    // 预取相邻页
    preload(i + 1);
    preload(i - 1);
  }

  var preloading = {};
  function preload(i) {
    if (i < 0 || i >= state.total || preloading[i]) return;
    preloading[i] = true;
    var im = new Image();
    im.src = state.slides[i];
  }

  function go(i, instant) {
    i = clamp(i);
    if (i === state.index && state.ready) {
      updateUI();
      return;
    }
    paint(i, instant);
  }
  function next() { if (state.index < state.total - 1) go(state.index + 1); }
  function prev() { if (state.index > 0) go(state.index - 1); }

  /* ---------------- 界面状态 ---------------- */
  function updateUI() {
    els.counter.innerHTML = '<b>' + (state.index + 1) + '</b><span class="sep">/</span><span>' + state.total + '</span>';
    var p = state.total > 1 ? state.index / (state.total - 1) : 1;
    els.progressFill.style.width = (p * 100) + '%';
    els.btnPrev.disabled = state.index === 0;
    els.btnNext.disabled = state.index === state.total - 1;
    if (state.ovOpen) markOverviewActive();
  }

  function showControls() {
    els.controls.classList.add('show');
    els.progress.classList.add('show');
    document.body.classList.remove('ui-idle');
    clearTimeout(idleTimer);
    if (state.ovOpen) return;
    idleTimer = setTimeout(hideControls, 2600);
  }
  function hideControls() {
    if (document.body.classList.contains('pen-mode')) return;
    els.controls.classList.remove('show');
    els.progress.classList.remove('show');
    if (state.started && !state.ovOpen) document.body.classList.add('ui-idle');
  }
  function bump() { showControls(); }

  /* ---------------- 全屏 ---------------- */
  function isFull() {
    return document.fullscreenElement || document.webkitFullscreenElement || false;
  }
  function toggleFull() {
    var d = document;
    if (!isFull()) {
      var el = d.documentElement;
      var fn = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (fn) {
        var r = fn.call(el);
        if (r && r.catch) r.catch(function () { toast('浏览器阻止了全屏，请按 F11'); });
      } else {
        toast('当前浏览器不支持全屏，请按 F11');
      }
    } else {
      var ex = d.exitFullscreen || d.webkitExitFullscreen || d.msExitFullscreen;
      if (ex) ex.call(d);
    }
  }
  function onFsChange() {
    var full = !!isFull();
    els.btnFull.title = full ? '退出全屏 (F)' : '全屏 (F)';
    els.btnFull.setAttribute('aria-label', full ? '退出全屏' : '全屏');
    var p = els.btnFull.querySelector('path');
    if (p) p.setAttribute('d', full
      ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'
      : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  /* ---------------- 总览 ---------------- */
  function openOverview() {
    if (!state.ready) return;
    if (!state.ovBuilt) buildOverview();
    state.ovOpen = true;
    els.overview.hidden = false;
    document.body.classList.add('ov-open');
    hideControls();
    document.body.classList.add('ui-idle');
    markOverviewActive();
    var act = els.ovGrid.querySelector('.ov-item.active');
    if (act && act.scrollIntoView) act.scrollIntoView({ block: 'center' });
  }
  function closeOverview() {
    state.ovOpen = false;
    els.overview.hidden = true;
    document.body.classList.remove('ov-open');
    document.body.classList.remove('ui-idle');
    showControls();
  }
  function toggleOverview() { state.ovOpen ? closeOverview() : openOverview(); }

  function buildOverview() {
    state.ovBuilt = true;
    els.ovGrid.style.setProperty('--ratio', state.ratio);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < state.total; i++) {
      var b = document.createElement('button');
      b.className = 'ov-item';
      b.dataset.i = i;
      var im = document.createElement('img');
      im.loading = 'lazy';
      im.alt = '第 ' + (i + 1) + ' 页';
      im.src = state.slides[i];
      var n = document.createElement('span');
      n.className = 'num';
      n.textContent = pad(i + 1);
      b.appendChild(im);
      b.appendChild(n);
      frag.appendChild(b);
    }
    els.ovGrid.appendChild(frag);
    els.ovGrid.addEventListener('click', function (e) {
      var item = e.target.closest('.ov-item');
      if (!item) return;
      var i = parseInt(item.dataset.i, 10);
      closeOverview();
      go(i);
    });
  }
  function markOverviewActive() {
    var items = els.ovGrid.children;
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('active', i === state.index);
    }
  }

  /* ---------------- 竖屏 ---------------- */
  function lockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock && isFull()) {
        var r = screen.orientation.lock('landscape');
        if (r && r.catch) r.catch(function () {});
      }
    } catch (e) {}
  }

  function checkOrientation() {
    var tip = document.getElementById('rotateTip');
    if (!tip) return;
    var portrait = window.innerHeight > window.innerWidth && window.innerWidth < 820;
    var dismissed = false;
    try { dismissed = sessionStorage.getItem('etc-rotate-tip') === '1'; } catch (e) {}
    if (portrait && !dismissed) {
      tip.hidden = false;
      clearTimeout(checkOrientation._t);
      checkOrientation._t = setTimeout(function () { tip.hidden = true; }, 7000);
    } else {
      tip.hidden = true;
    }
  }

  /* ---------------- 开场 ---------------- */
  function start() {
    state.started = true;
    els.splash.classList.add('hide');
    if (!isFull()) toggleFull();
    lockLandscape();
    showControls();
    els.stage.focus({ preventScroll: true });
    setTimeout(function () { bump(); }, 10);
  }
  els.splashBtn.addEventListener('click', function (e) { e.stopPropagation(); start(); });

  // 供画笔层调用
  window.__etcShowControls = showControls;

  /* ---------------- 交互：点击 / 滑动 ---------------- */
  var pt = null;
  els.stage.addEventListener('pointerdown', function (e) {
    pt = { x: e.clientX, y: e.clientY, t: Date.now() };
  });
  els.stage.addEventListener('pointerup', function (e) {
    if (!pt) return;
    var dx = e.clientX - pt.x, dy = e.clientY - pt.y;
    var dt = Date.now() - pt.t;
    pt = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      // 滑动
      if (dx < 0) next(); else prev();
      bump();
      return;
    }
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10 || dt > 700) return;
    // 点击：左半边上一页，右半边下一页
    var w = window.innerWidth;
    if (e.clientX > w * 0.5) next(); else prev();
    bump();
  });

  els.stage.addEventListener('wheel', function (e) {
    var now = Date.now();
    if (now - wheelLock < 340) return;
    if (Math.abs(e.deltaY) < 6) return;
    wheelLock = now;
    if (e.deltaY > 0) next(); else prev();
    bump();
  }, { passive: true });

  els.stage.addEventListener('mousemove', bump);

  /* ---------------- 控件 ---------------- */
  els.btnPrev.addEventListener('click', function (e) { e.stopPropagation(); prev(); bump(); });
  els.btnNext.addEventListener('click', function (e) { e.stopPropagation(); next(); bump(); });
  els.btnFull.addEventListener('click', function (e) { e.stopPropagation(); toggleFull(); });
  els.btnOverview.addEventListener('click', function (e) { e.stopPropagation(); openOverview(); });
  els.btnOvClose.addEventListener('click', closeOverview);
  [els.controls, els.progress].forEach(function (el) {
    el.addEventListener('mouseenter', function () { clearTimeout(idleTimer); showControls(); });
    el.addEventListener('click', function (e) { e.stopPropagation(); });
  });

  els.progress.addEventListener('click', function (e) {
    var r = els.progress.getBoundingClientRect();
    var p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    go(Math.round(p * (state.total - 1)));
    bump();
  });

  /* ---------------- 键盘 ---------------- */
  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (state.ovOpen) {
      if (k === 'Escape' || k === 'o' || k === 'O') { closeOverview(); e.preventDefault(); return; }
      if (['ArrowRight','ArrowLeft','ArrowDown','ArrowUp',' ','PageDown','PageUp','Enter','Home','End'].indexOf(k) > -1) {
        e.preventDefault(); return;
      }
    }

    switch (k) {
      case 'ArrowRight': case 'ArrowDown': case ' ': case 'Spacebar':
      case 'PageDown': case 'Enter': case 'n': case 'N':
        next(); bump(); e.preventDefault(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace':
      case 'p': case 'P':
        prev(); bump(); e.preventDefault(); break;
      case 'Home': go(0); bump(); e.preventDefault(); break;
      case 'End': go(state.total - 1); bump(); e.preventDefault(); break;
      case 'f': case 'F':
        toggleFull(); e.preventDefault(); break;
      case 'o': case 'O': case 'g': case 'G':
        toggleOverview(); e.preventDefault(); break;
      case 'Escape':
        if (state.ovOpen) closeOverview();
        else if (!state.started) start();
        break;
      case '?':
        toast('← → 翻页 · F 全屏 · O 总览 · Home/End 首尾', 2600);
        break;
      default: return;
    }
  });

  /* ---------------- 品牌 ---------------- */
  els.brand.addEventListener('click', function (e) {
    e.preventDefault();
    toast('by etc|高俊 · 只读演示播放器', 2000);
  });

  /* ---------------- 初始化 ---------------- */
  function fail(msg) {
    els.loading.classList.add('hide');
    els.splash.classList.add('hide');
    els.empty.hidden = false;
    if (msg) els.empty.querySelector('.empty-desc').textContent = msg;
  }

  function warmUp() {
    // 后台逐张预取，避免首次翻页等待
    var i = 0;
    var concurrency = 3;
    var running = 0;
    var total = state.total;

    function pump() {
      while (running < concurrency && i < total) {
        (function (idx) {
          running++;
          var im = new Image();
          im.onload = im.onerror = function () {
            running--;
            state.loaded = Math.max(state.loaded, idx + 1);
            els.loadText.textContent = '正在预载幻灯片 ' + state.loaded + ' / ' + total;
            els.loadBar.style.width = Math.min(100, (state.loaded / total) * 100) + '%';
            if (state.loaded >= total) {
              els.loadText.textContent = '准备就绪';
            }
            pump();
          };
          im.src = state.slides[idx];
        })(i);
        i++;
      }
    }
    pump();
  }

  function boot() {
    fetch('slides/manifest.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('manifest ' + r.status);
        return r.json();
      })
      .then(function (m) {
        if (!m.slides || !m.slides.length) throw new Error('no slides');
        var q = '?v=' + (m.version || '1');
        state.slides = m.slides.map(function (s) { return s.indexOf('?') > -1 ? s : s + q; });
        state.total = state.slides.length;
        state.title = m.title || 'etc';
        if (m.width && m.height) state.ratio = m.width / m.height;

        document.title = state.title + ' · 演示播放';
        els.splashTitle.textContent = state.title;
        els.splashSub.textContent = '网页演示 · 只读播放';
        els.splashMeta.textContent = '共 ' + state.total + ' 页 · ' + (m.width && m.height ? m.width + '×' + m.height : '');
        els.total.textContent = state.total;
        if (window.ETC_INK && window.ETC_INK.setKey) window.ETC_INK.setKey(m.version || '1');

        // 首页优先
        var first = new Image();
        first.onload = function () {
          front.src = state.slides[0];
          front.classList.add('show');
          state.index = 0;
          state.ready = true;
          updateUI();
          els.loadBar.style.width = (100 / state.total) + '%';
          els.loading.classList.add('hide');
          warmUp();
        };
        first.onerror = function () { fail('首张幻灯片加载失败，请检查 slides/ 目录。'); };
        first.src = state.slides[0];

        // 深链
        var h = parseInt((location.hash || '').replace('#', ''), 10);
        if (h > 0 && h <= state.total) {
          setTimeout(function () { go(h - 1, true); }, 60);
        }

        // ?nosplash 跳过开场（用于嵌入 / 大屏自动播放）
        var q2 = new URLSearchParams(location.search);
        if (q2.has('nosplash') || q2.has('embed')) {
          state.started = true;
          els.splash.classList.add('hide');
          showControls();
        }
      })
      .catch(function (err) {
        fail('还没有演示文稿：把 etc.pptx 放到仓库根目录并重新构建即可。');
        console.warn(err);
      });
  }

  var rotateTip = document.getElementById('rotateTip');
  if (rotateTip) {
    rotateTip.addEventListener('click', function () {
      rotateTip.hidden = true;
      try { sessionStorage.setItem('etc-rotate-tip', '1'); } catch (e) {}
    });
  }
  window.addEventListener('resize', checkOrientation);
  window.addEventListener('orientationchange', function () { setTimeout(checkOrientation, 240); });
  setTimeout(checkOrientation, 900);

  window.addEventListener('hashchange', function () {
    if (!state.ready) return;
    var h = parseInt((location.hash || '').replace('#', ''), 10);
    if (h > 0 && h <= state.total && h - 1 !== state.index) go(h - 1);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
