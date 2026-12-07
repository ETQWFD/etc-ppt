/* ============================================================
   七年级12班奔跑PPT · 网页播放器  (只读播放，不可编辑)
   by etc|俊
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
    btnSound: $('#btnSound'),
    bgm: $('#bgm'),
    counter: $('#counter'),
    total: $('#total'),
    progress: $('#progress'),
    progressFill: $('#progressFill'),
    overview: $('#overview'),
    ovGrid: $('#ovGrid'),
    btnOvClose: $('#btnOvClose'),
    busy: $('#busy'),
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

  /* ---------------- 显示幻灯片 ----------------
     队列式渲染：翻页立即生效（页码、进度条马上变），
     图片就绪后再做淡入；连点不会丢页，也不会被上一次加载卡住。
  ------------------------------------------------------ */
  var shown = -1;
  var wanted = 0;
  var busy = false;

  function fadeTo(src, i, instant, dir) {
    if (i === shown) return;

    if (shown < 0 || instant) {
      front.style.transition = 'none';
      front.style.transform = 'translateX(0)';
      front.src = src;
      front.classList.add('show');
      back.classList.remove('show');
      void front.offsetWidth;
      front.style.transition = '';
      shown = i;
      return;
    }

    dir = dir || 1;
    var shift = 2.2;

    // 新页从翻页方向的另一侧轻轻推进来
    back.style.transition = 'none';
    back.style.transform = 'translateX(' + (dir > 0 ? shift : -shift) + '%)';
    back.src = src;
    back.classList.add('show');
    void back.offsetWidth;

    back.style.transition = '';
    front.style.transition = '';
    back.style.transform = 'translateX(0)';
    front.style.transform = 'translateX(' + (dir > 0 ? -shift * 0.6 : shift * 0.6) + '%)';
    front.classList.remove('show');

    var t = front; front = back; back = t;
    shown = i;

    setTimeout(function () {
      if (t !== front) { t.style.transition = 'none'; t.style.transform = 'translateX(0)'; }
    }, 320);
  }

  function onShown(i) {
    if (i === 0 && els.bgm && els.bgm.ended) {
      try { els.bgm.currentTime = 0; } catch (e) {}
      playAudio();
    }
    if (window.ETC_INK) window.ETC_INK.onSlide(i);
    try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) {}
  }

  var busyTimer = null;
  function showBusy() {
    clearTimeout(busyTimer);
    busyTimer = setTimeout(function () { if (els.busy) els.busy.classList.add('on'); }, 140);
  }
  function hideBusy() {
    clearTimeout(busyTimer);
    if (els.busy) els.busy.classList.remove('on');
  }

  function pump() {
    if (busy) return;
    if (wanted === shown) return;
    var target = wanted;
    var src = state.slides[target];
    if (!src) return;

    busy = true;
    showBusy();
    var my = ++seq;
    var img = new Image();
    img.decoding = 'async';
    img.onload = function () {
      busy = false;
      hideBusy();
      if (my === seq) {
        fadeTo(src, target, false, target >= shown ? 1 : -1);
        onShown(target);
      }
      if (wanted !== shown) pump();
    };
    img.onerror = function () {
      busy = false;
      hideBusy();
      if (my === seq) toast('第 ' + (target + 1) + ' 页加载失败');
      if (wanted !== shown) pump();
    };
    img.src = src;
  }

  var preloaded = {};
  function preload(i) {
    if (i < 0 || i >= state.total || preloaded[i]) return;
    preloaded[i] = true;
    var im = new Image();
    im.src = state.slides[i];
  }

  function go(i, instant) {
    i = clamp(i);
    wanted = i;
    state.index = i;
    updateUI();

    preload(i + 1);
    preload(i - 1);

    if (instant) {
      var src = state.slides[i];
      if (!src) return;
      ++seq;
      fadeTo(src, i, true);
      busy = false;
      hideBusy();
      onShown(i);
      return;
    }
    pump();
  }

  function next() { go(state.index + 1); }
  function prev() { go(state.index - 1); }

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
    } else {
      tip.hidden = true;
    }
  }


  /* ---------------- 声音 ---------------- */
  var soundOn = true;
  try { soundOn = localStorage.getItem('etc-sound') !== '0'; } catch (e) {}

  function paintSound() {
    if (!els.btnSound) return;
    var on = soundOn;
    els.btnSound.setAttribute('aria-label', on ? '关闭声音' : '打开声音');
    els.btnSound.title = on ? '关闭声音 (M)' : '打开声音 (M)';
    els.btnSound.style.opacity = on ? '1' : '.42';
    var icon = document.getElementById('soundIcon');
    if (icon) {
      icon.innerHTML = on
        ? '<path d="M4 9.5h3L12 5.5v13L7 14.5H4z" fill="currentColor"/><path d="M15.5 8.8a4.4 4.4 0 0 1 0 6.4M18 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
        : '<path d="M4 9.5h3L12 5.5v13L7 14.5H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>';
    }
  }

  function playAudio() {
    if (!els.bgm || !soundOn) return;
    var p = els.bgm.play();
    if (p && p.catch) p.catch(function () {});   // 被浏览器拦截时静默等待下一次手势
  }

  function setSound(on) {
    soundOn = !!on;
    try { localStorage.setItem('etc-sound', soundOn ? '1' : '0'); } catch (e) {}
    if (els.bgm) {
      if (soundOn) { playAudio(); } else { els.bgm.pause(); }
    }
    paintSound();
    toast(soundOn ? '声音已开启' : '声音已关闭', 1200);
  }

  if (els.btnSound) {
    els.btnSound.addEventListener('click', function (e) {
      e.stopPropagation();
      setSound(!soundOn);
    });
  }
  paintSound();

  /* ---------------- 开场 ---------------- */
  function start() {
    state.started = true;
    els.splash.classList.add('hide');
    if (!isFull()) toggleFull();
    lockLandscape();
    showControls();
    playAudio();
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
    playAudio();
    // 与桌面版 PPT 一致：点一下＝下一页；只有最左侧窄带是回退
    var w = window.innerWidth;
    if (e.clientX < w * 0.12) prev(); else next();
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
      case 'm': case 'M':
        setSound(!soundOn); e.preventDefault(); break;
      case 'Escape':
        if (state.ovOpen) closeOverview();
        else if (!state.started) start();
        break;
      case '?':
        toast('← → 翻页 · F 全屏 · O 总览 · M 声音 · Home/End 首尾', 2600);
        break;
      default: return;
    }
  });

  /* ---------------- 品牌 ---------------- */
  els.brand.addEventListener('click', function (e) {
    e.preventDefault();
    toast('by etc|俊 · 七年级12班奔跑PPT', 2000);
  });

  /* ---------------- 诊断（?debug=1） ---------------- */
  var dbgEl = null, lastErr = '';
  function dbg(text) {
    if (!dbgEl) return;
    dbgEl.textContent = text;
  }
  function initDebug() {
    if (!/[?&]debug=1/.test(location.search)) return;
    dbgEl = document.createElement('div');
    dbgEl.className = 'dbg';
    document.body.appendChild(dbgEl);
    setInterval(function () {
      dbg(
        'deck  : ' + state.title + ' (' + state.total + ' 页)\n' +
        'now   : ' + (state.index + 1) + ' / ' + state.total + '  shown:' + (shown + 1) + '\n' +
        'ready : ' + state.ready + '  busy:' + busy + '\n' +
        'loaded: ' + state.loaded + ' / ' + state.total + '\n' +
        'err   : ' + (lastErr || '-') + '\n' +
        'ua    : ' + navigator.userAgent.slice(0, 46)
      );
    }, 500);
  }
  window.addEventListener('error', function (e) {
    lastErr = (e.message || 'error') + ' @' + (e.lineno || '?');
  });
  window.addEventListener('unhandledrejection', function (e) {
    lastErr = 'promise: ' + ((e.reason && e.reason.message) || e.reason);
  });

  /* ---------------- 初始化 ---------------- */
  // 带重试的图片加载：国内访问 github.io 偶发超时，重试两次再放弃
  function loadImage(url, tries) {
    tries = tries == null ? 2 : tries;
    return new Promise(function (resolve, reject) {
      var im = new Image();
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        retry(new Error('timeout'));
      }, 12000);
      function retry(err) {
        clearTimeout(timer);
        if (tries > 0) {
          setTimeout(function () {
            loadImage(url, tries - 1).then(resolve, reject);
          }, 400);
        } else {
          reject(err);
        }
      }
      im.onload = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(url);
      };
      im.onerror = function () { if (!done) { done = true; retry(new Error('load error')); } };
      im.src = url;
    });
  }

  function fail(msg) {
    els.loading.classList.add('hide');
    els.splash.classList.add('hide');
    els.empty.hidden = false;
    if (msg) els.empty.querySelector('.empty-desc').textContent = msg;
    var d = els.empty.querySelector('.empty-desc');
    if (d && !d.querySelector('.retry')) {
      var b = document.createElement('button');
      b.className = 'retry';
      b.textContent = '重新加载';
      b.onclick = function () { location.reload(); };
      d.appendChild(document.createElement('br'));
      d.appendChild(b);
    }
  }

  function warmUp() {
    // 后台逐张预取，避免首次翻页等待；失败不影响播放
    var i = 0;
    var concurrency = 3;
    var running = 0;
    var total = state.total;

    function pump() {
      while (running < concurrency && i < total) {
        (function (idx) {
          running++;
          var im = new Image();
          var settled = false;

          function finish(ok) {
            if (settled) return;
            settled = true;
            running--;
            if (ok) {
              state.loaded = Math.max(state.loaded, idx + 1);
              els.loadText.textContent = '正在预载幻灯片 ' + state.loaded + ' / ' + total;
              els.loadBar.style.width = Math.min(100, (state.loaded / total) * 100) + '%';
              if (state.loaded >= total) els.loadText.textContent = '准备就绪';
            } else {
              lastErr = 'preload fail #' + (idx + 1);
            }
            pump();
          }

          im.onload = function () { finish(true); };
          im.onerror = function () { finish(false); };
          im.src = state.slides[idx];
        })(i);
        i++;
      }
    }
    pump();
  }

  function boot() {
    setTimeout(function () {
      if (els.loading && els.loading.style.display !== 'none') {
        els.loading.classList.add('hide');
        els.loading.style.display = 'none';
      }
    }, 15000);
    fetch('slides/manifest.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('manifest ' + r.status);
        return r.json();
      })
      .then(function (m) {
        if (!m.slides || !m.slides.length) throw new Error('no slides');
        var q = '?v=' + (m.version || '1');
        state.slides = m.slides.map(function (s) { return (s.indexOf('data:') === 0 || s.indexOf('?') > -1) ? s : s + q; });
        state.total = state.slides.length;
        state.title = m.title || 'etc';
        if (m.width && m.height) state.ratio = m.width / m.height;

        document.title = state.title;
        els.splashTitle.textContent = state.title;
        els.splashSub.textContent = 'by etc|俊';
        els.splashMeta.textContent = '共 ' + state.total + ' 页 · ' + (m.width && m.height ? m.width + '×' + m.height : '');
        els.total.textContent = state.total;
        if (window.ETC_INK && window.ETC_INK.setKey) window.ETC_INK.setKey(m.version || '1');

        // 首页优先（带重试 + 12s 超时，避免一直卡住）
        loadImage(state.slides[0]).then(function () {
          front.src = state.slides[0];
          front.classList.add('show');
          state.index = 0;
          shown = 0;
          wanted = 0;
          state.ready = true;
          updateUI();
          els.loadBar.style.width = (100 / state.total) + '%';
          els.loading.classList.add('hide');
          els.loading.style.display = 'none';   // 立即移除，避免遮罩吃掉首批点击
          warmUp();
        }).catch(function () {
          fail('首页幻灯片加载超时：网络不稳或 github.io 访问受限，点下方按钮重试。');
        });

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
      if (!isFull()) toggleFull();
      setTimeout(lockLandscape, 260);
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

  initDebug();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
