/* ============================================================
   批注画笔：自由勾画 / 圈重点 / 橡皮 / 撤销 / 清空
   颜色：红 黄 蓝 绿 白 黑
   ============================================================ */
(function () {
  'use strict';

  var canvas = document.getElementById('ink');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');

  var penbar = document.getElementById('penBar');
  var btnPen = document.getElementById('btnPen');
  var colorsBox = document.getElementById('penColors');
  var btnSize = document.getElementById('penSize');
  var btnEraser = document.getElementById('penEraser');
  var btnUndo = document.getElementById('penUndo');
  var btnClear = document.getElementById('penClear');
  var btnExit = document.getElementById('penExit');

  var SIZES = [
    { label: '细', px: 3 },
    { label: '中', px: 6 },
    { label: '粗', px: 11 }
  ];

  var S = {
    on: false,
    eraser: false,
    color: '#ff3b30',
    size: 1,
    index: 0,
    strokes: {},     // { slideIndex: [stroke] }
    history: {},     // { slideIndex: [snapshot] }
    drawing: null,
    dpr: 1,
    w: 0,
    h: 0,
    key: 'etc-ink'
  };

  /* ---------------- 存储 ---------------- */
  function load() {
    try {
      var raw = localStorage.getItem(S.key);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data && data.strokes) S.strokes = data.strokes;
      if (data && data.color) S.color = data.color;
      if (data && typeof data.size === 'number') S.size = data.size;
    } catch (e) {}
  }

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(S.key, JSON.stringify({
          strokes: S.strokes, color: S.color, size: S.size
        }));
      } catch (e) {}
    }, 260);
  }

  /* ---------------- 尺寸 ---------------- */
  function resize() {
    S.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    S.w = canvas.clientWidth || window.innerWidth;
    S.h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(S.w * S.dpr);
    canvas.height = Math.round(S.h * S.dpr);
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
    paintAll();
  }

  function list() { return S.strokes[S.index] || []; }

  function paintAll() {
    ctx.clearRect(0, 0, S.w, S.h);
    var arr = list();
    for (var i = 0; i < arr.length; i++) drawStroke(arr[i], true);
  }

  function drawStroke(st, whole) {
    var p = st.p;
    if (!p || !p.length) return;
    ctx.strokeStyle = st.c;
    ctx.fillStyle = st.c;
    ctx.lineWidth = Math.max(1, st.w * S.h);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (p.length === 1) {
      ctx.beginPath();
      ctx.arc(p[0][0] * S.w, p[0][1] * S.h, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(p[0][0] * S.w, p[0][1] * S.h);
    if (p.length === 2) {
      ctx.lineTo(p[1][0] * S.w, p[1][1] * S.h);
    } else {
      for (var i = 1; i < p.length - 1; i++) {
        var mx = (p[i][0] + p[i + 1][0]) / 2 * S.w;
        var my = (p[i][1] + p[i + 1][1]) / 2 * S.h;
        ctx.quadraticCurveTo(p[i][0] * S.w, p[i][1] * S.h, mx, my);
      }
      var last = p[p.length - 1];
      ctx.lineTo(last[0] * S.w, last[1] * S.h);
    }
    ctx.stroke();
  }

  /* ---------------- 历史 ---------------- */
  function snapshot() {
    var k = S.index;
    if (!S.history[k]) S.history[k] = [];
    S.history[k].push(JSON.parse(JSON.stringify(list())));
    if (S.history[k].length > 40) S.history[k].shift();
  }

  function undo() {
    var k = S.index;
    var h = S.history[k];
    if (!h || !h.length) return;
    S.strokes[k] = h.pop();
    paintAll();
    save();
  }

  /* ---------------- 坐标 ---------------- */
  function pt(e) {
    var r = canvas.getBoundingClientRect();
    return [
      Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    ];
  }

  function dist2seg(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    var t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    var cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
  }

  function eraseAt(p) {
    var arr = list();
    var R = 22 / Math.max(1, Math.min(S.w, S.h)); // 归一化半径
    var keep = [];
    var removed = false;
    for (var i = 0; i < arr.length; i++) {
      var st = arr[i], hit = false;
      var q = st.p;
      if (q.length === 1) {
        hit = dist2seg(p[0], p[1], q[0][0], q[0][1], q[0][0], q[0][1]) < R;
      } else {
        for (var j = 1; j < q.length; j++) {
          if (dist2seg(p[0], p[1], q[j - 1][0], q[j - 1][1], q[j][0], q[j][1]) < R) { hit = true; break; }
        }
      }
      if (hit) removed = true; else keep.push(st);
    }
    if (removed) {
      S.strokes[S.index] = keep;
      paintAll();
      save();
    }
  }

  /* ---------------- 指针 ---------------- */
  function down(e) {
    if (!S.on) return;
    e.preventDefault();
    try { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); } catch (err) {}
    var p = pt(e);

    if (S.eraser) {
      snapshot();
      S.drawing = { erase: true };
      eraseAt(p);
      return;
    }

    snapshot();
    S.drawing = { erase: false };
    var st = { c: S.color, w: SIZES[S.size].px / 900, p: [p] };
    if (!S.strokes[S.index]) S.strokes[S.index] = [];
    S.strokes[S.index].push(st);
    drawStroke(st, false);
  }

  function move(e) {
    if (!S.on || !S.drawing) return;
    e.preventDefault();
    var p = pt(e);

    if (S.drawing.erase) { eraseAt(p); return; }

    var arr = list();
    var st = arr[arr.length - 1];
    if (!st) return;
    var last = st.p[st.p.length - 1];
    var dx = (p[0] - last[0]) * S.w, dy = (p[1] - last[1]) * S.h;
    if (dx * dx + dy * dy < 1.6) return;   // 过滤抖动
    st.p.push(p);

    // 增量绘制最后一段
    ctx.strokeStyle = st.c;
    ctx.fillStyle = st.c;
    ctx.lineWidth = Math.max(1, st.w * S.h);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    var n = st.p.length;
    if (n === 2) {
      ctx.moveTo(last[0] * S.w, last[1] * S.h);
    } else {
      var p0 = st.p[n - 3], p1 = st.p[n - 2], p2 = st.p[n - 1];
      ctx.moveTo((p0[0] + p1[0]) / 2 * S.w, (p0[1] + p1[1]) / 2 * S.h);
      ctx.quadraticCurveTo(p1[0] * S.w, p1[1] * S.h, (p1[0] + p2[0]) / 2 * S.w, (p1[1] + p2[1]) / 2 * S.h);
    }
    ctx.stroke();
  }

  function up(e) {
    if (!S.drawing) return;
    S.drawing = null;
    save();
    if (e && e.pointerId != null && canvas.releasePointerCapture) {
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    }
  }

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', up);
  canvas.addEventListener('contextmenu', function (e) { if (S.on) e.preventDefault(); });

  /* ---------------- 开关 ---------------- */
  function setMode(on) {
    S.on = on;
    canvas.classList.toggle('active', on);
    document.body.classList.toggle('pen-mode', on);
    penbar.hidden = !on;
    requestAnimationFrame(function () { penbar.classList.toggle('show', on); });
    btnPen.classList.toggle('on', on);
    if (on) {
      S.eraser = false;
      btnEraser.classList.remove('on');
      if (window.__etcShowControls) window.__etcShowControls();
      resize();
    } else {
      S.drawing = null;
    }
  }

  btnPen.addEventListener('click', function (e) {
    e.stopPropagation();
    setMode(!S.on);
  });
  btnExit.addEventListener('click', function (e) {
    e.stopPropagation();
    setMode(false);
  });

  colorsBox.addEventListener('click', function (e) {
    var b = e.target.closest('.swatch');
    if (!b) return;
    e.stopPropagation();
    S.color = b.dataset.color;
    S.eraser = false;
    btnEraser.classList.remove('on');
    syncSwatch();
    save();
  });

  function syncSwatch() {
    var all = colorsBox.querySelectorAll('.swatch');
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle('on', all[i].dataset.color.toLowerCase() === S.color.toLowerCase() && !S.eraser);
    }
  }

  btnSize.addEventListener('click', function (e) {
    e.stopPropagation();
    S.size = (S.size + 1) % SIZES.length;
    btnSize.textContent = SIZES[S.size].label + '笔';
    save();
  });

  btnEraser.addEventListener('click', function (e) {
    e.stopPropagation();
    S.eraser = !S.eraser;
    btnEraser.classList.toggle('on', S.eraser);
    syncSwatch();
  });

  btnUndo.addEventListener('click', function (e) { e.stopPropagation(); undo(); });

  btnClear.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!list().length) return;
    snapshot();
    S.strokes[S.index] = [];
    paintAll();
    save();
  });

  /* ---------------- 键盘 ---------------- */
  document.addEventListener('keydown', function (e) {
    var k = e.key;
    var tag = (e.target && e.target.tagName) || '';

    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'Z')) {
      if (S.on) { undo(); e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (k === 'd' || k === 'D') { setMode(!S.on); e.preventDefault(); e.stopPropagation(); return; }
    if (!S.on) return;

    if (k === 'e' || k === 'E') {
      S.eraser = !S.eraser;
      btnEraser.classList.toggle('on', S.eraser);
      syncSwatch();
      e.preventDefault(); e.stopPropagation(); return;
    }
    if (k === 'Escape') { setMode(false); e.preventDefault(); e.stopPropagation(); return; }
    if (k === 'o' || k === 'O') { setMode(false); return; }   // 交给总览
  }, true);

  /* ---------------- 翻页联动 ---------------- */
  window.ETC_INK = {
    onSlide: function (i) {
      S.index = i;
      resize();
    },
    blocks: function () { return S.on; },
    setKey: function (v) {
      S.key = 'etc-ink:' + v;
      S.strokes = {}; S.history = {};
      load();
      paintAll();
    },
    active: function () { return S.on; }
  };

  window.addEventListener('resize', function () {
    clearTimeout(resize._t);
    resize._t = setTimeout(resize, 140);
  });
  window.addEventListener('orientationchange', function () { setTimeout(resize, 260); });

  /* ---------------- 启动 ---------------- */
  load();
  btnSize.textContent = SIZES[S.size].label + '笔';
  syncSwatch();
  resize();
})();
