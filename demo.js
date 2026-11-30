/* ==========================================================================
   演示模式 · 奶油动物镇
   --------------------------------------------------------------------------
   - 先拖水珠（Electronic Golden · 128 BPM 轻柔）→ 滑到够高 → 切到 Electronic Stylish Rock（140 BPM）
   - Stylish Rock 的节拍：第一小节从 0.925s 开始，每小节 1.714s，第 8 小节（14.64s）是「落点」
   - 画面全部按音频当前时间 T 驱动（不用定时器），所以不会越播越偏
   - 调试参数：?lag=0.06 声画补偿秒数 · ?test=1 不用音频、用虚拟时钟 · ?lite=1 低性能模式
   - 想改文字：改 data.js 里的角色名、禁忌；想改节奏：改下面 timeline() 里的小节号
   ========================================================================== */
(() => {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const LAG = parseFloat(Q.get('lag') ?? '0.06');
  const TEST = Q.has('test');
  const LITE = Q.has('lite') || innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s);

  /* ---------- 节拍 ---------- */
  const BPM = 140, PER = 60 / BPM, B0 = 0.925, BAR = PER * 4;
  const bar = (k, n = 0) => B0 + k * BAR + n * PER;       // 第 k 小节第 n 拍的时间
  const DROP = bar(8);
  const END = bar(44) + 1.2;

  /* ---------- 尺寸 ---------- */
  let W = innerWidth, H = innerHeight, DPR = Math.min(devicePixelRatio || 1, LITE ? 1.25 : 2);
  const wc = $('#water'), sc = $('#spark'), wx = wc.getContext('2d'), sx = sc.getContext('2d');
  function resize() {
    W = innerWidth; H = innerHeight;
    for (const c of [wc, sc]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
  }
  addEventListener('resize', resize); resize();
  const U = () => Math.min(W, H);

  /* ---------- 补间引擎（时间由 T 决定，所以可以精确对拍） ---------- */
  let T = 0;
  const tweens = [];
  const ease = {
    lin: t => t,
    out: t => 1 - Math.pow(1 - t, 3),
    outX: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    io: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    spring: t => 1 - Math.exp(-6.5 * t) * Math.cos(11 * t)
  };
  const st = el => el._s || (el._s = { x: 0, y: 0, s: 1, r: 0, o: 1, b: 0, sx: 1, sy: 1 });
  function apply(el) {
    const s = st(el);
    el.style.transform = `${el._c ? 'translate(-50%,-50%) ' : ''}translate3d(${s.x}px,${s.y}px,0) rotate(${s.r}deg) scale(${s.s * s.sx},${s.s * s.sy})`;
    el.style.opacity = Math.max(0, Math.min(1, s.o));
    el.style.filter = (!LITE && s.b > .2) ? `blur(${s.b.toFixed(1)}px)` : 'none';
  }
  function init(el, o = {}) { Object.assign(st(el), o); apply(el); return el; }
  function tw(el, to, dur = .8, e = 'out', delay = 0, t0 = T) {
    tweens.push({ el, from: { ...st(el) }, to, dur, e, start: t0 + delay, done: false });
  }
  function stepTweens() {
    for (const w of tweens) {
      if (w.done) continue;
      const k = (T - w.start) / w.dur; if (k < 0) continue;
      const kk = Math.min(1, k), f = ease[w.e](kk), s = st(w.el);
      for (const p in w.to) s[p] = w.from[p] + (w.to[p] - w.from[p]) * f;
      apply(w.el); if (kk >= 1) w.done = true;
    }
    if (tweens.length > 600) for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].done) tweens.splice(i, 1);
  }

  /* ---------- 元素工具 ---------- */
  const scenes = $('#scenes'), cam = $('#cam'), pulse = $('#pulse');
  init(cam);
  function mk(html, cls = '', centered = true, o = {}) {
    const d = document.createElement('div');
    d.className = (centered ? 'el ' : 'abs ') + cls; d.innerHTML = html; d._c = centered;
    scenes.appendChild(d); init(d, { o: 0, ...o }); return d;
  }
  const pair = (zh, ko, zs, ks) => `<div class="zh" style="font-size:${zs}px">${zh}</div><div class="ko" style="font-size:${ks ?? zs * .42}px">${ko}</div>`;
  const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  let bgFrom = [11, 16, 32], bgTo = [11, 16, 32], bgT0 = 0, bgDur = .01;
  function bg(hex, dur = 1, t0 = T) { bgFrom = curBg(); bgTo = hexRGB(hex); bgT0 = t0; bgDur = dur; }
  function curBg() { const k = Math.max(0, Math.min(1, (T - bgT0) / bgDur)), f = ease.io(k); return bgFrom.map((a, i) => a + (bgTo[i] - a) * f); }
  function applyBg() { const c = curBg().map(Math.round); document.documentElement.style.setProperty('--bg', `rgb(${c})`); const lum = (c[0] * .3 + c[1] * .59 + c[2] * .11); $('#bgglow').style.opacity = lum > 140 ? 0 : 1; }
  const out = (el, t0, d = .5) => tw(el, { o: 0, y: st(el).y - 20, b: 8 }, d, 'out', 0, t0);
  const inn = (el, t0, y = 40, d = .9, e = 'outX') => { const s = st(el); s.y = y; s.b = 14; s.o = 0; apply(el); tw(el, { y: 0, b: 0, o: 1 }, d, e, 0, t0); };

  /* ---------- 水面与星光 ---------- */
  const water = { level: 0, alpha: 1, energy: .3 };
  const sparks = []; const SP = { rate: 0, hue: 0 };
  function emit(n, x0, y0, spread, speed) {
    for (let i = 0; i < n; i++) sparks.push({
      x: x0 + (Math.random() - .5) * spread, y: y0 + (Math.random() - .5) * spread * .4,
      vx: (Math.random() - .5) * speed * .5, vy: -Math.random() * speed - speed * .2,
      life: 0, max: 1.6 + Math.random() * 2.2, size: 4 + Math.random() * 9, ph: Math.random() * 6.28, tint: Math.random()
    });
    if (sparks.length > (LITE ? 160 : 380)) sparks.splice(0, sparks.length - (LITE ? 160 : 380));
  }
  function drawWater(t) {
    const w = wc.width, h = wc.height; wx.clearRect(0, 0, w, h);
    const L = water.level; if (L <= .002) return;
    const baseY = h * (1 - L), A = water.alpha;
    const layers = [
      { a: .50, amp: .016, f: 1.3, sp: .55, c1: [150, 215, 255], c2: [70, 120, 235] },
      { a: .42, amp: .022, f: .9, sp: -.42, c1: [185, 165, 255], c2: [90, 100, 225] },
      { a: .34, amp: .028, f: .7, sp: .3, c1: [255, 195, 225], c2: [120, 130, 245] }
    ];
    layers.forEach((l, i) => {
      const y0 = baseY + i * h * .014 * (1 + (1 - L));
      const g = wx.createLinearGradient(0, y0 - h * .06, 0, h);
      g.addColorStop(0, `rgba(${l.c1},${l.a * A})`); g.addColorStop(1, `rgba(${l.c2},${Math.min(1, l.a * 1.3) * A})`);
      wx.fillStyle = g; wx.beginPath(); wx.moveTo(0, h);
      const pts = [];
      for (let x = 0; x <= w; x += LITE ? 16 : 8) {
        const nx = x / w;
        const y = y0 + Math.sin(nx * Math.PI * 2 * l.f + t * l.sp * 2 + i) * h * l.amp * (.5 + water.energy)
                     + Math.sin(nx * Math.PI * 6 + t * 1.7 + i * 2) * h * l.amp * .28;
        pts.push([x, y]); wx.lineTo(x, y);
      }
      wx.lineTo(w, h); wx.closePath(); wx.fill();
      wx.strokeStyle = `rgba(255,255,255,${.38 * A})`; wx.lineWidth = 2 * DPR; wx.beginPath();
      pts.forEach((p, j) => (j ? wx.lineTo(p[0], p[1]) : wx.moveTo(p[0], p[1]))); wx.stroke();
    });
  }
  function drawSparks(dt) {
    const w = sc.width, h = sc.height; sx.clearRect(0, 0, w, h);
    if (SP.rate > 0) emit(Math.round(SP.rate * dt + Math.random()), Math.random() * W, H * (.35 + Math.random() * .65), 40, 40);
    sx.globalCompositeOperation = 'lighter';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.life += dt; if (p.life > p.max) { sparks.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= (1 - .15 * dt);
      const k = p.life / p.max, tw_ = .55 + .45 * Math.sin(T * 7 + p.ph);
      const a = Math.sin(Math.PI * k) * tw_, r = p.size * (.6 + .6 * Math.sin(Math.PI * k)) * DPR;
      const X = p.x * DPR, Y = p.y * DPR;
      const col = p.tint < .45 ? '255,246,214' : p.tint < .75 ? '210,230,255' : '255,214,236';
      const g = sx.createRadialGradient(X, Y, 0, X, Y, r * 2.4);
      g.addColorStop(0, `rgba(${col},${.9 * a})`); g.addColorStop(.35, `rgba(${col},${.28 * a})`); g.addColorStop(1, `rgba(${col},0)`);
      sx.fillStyle = g; sx.beginPath(); sx.arc(X, Y, r * 2.4, 0, 6.283); sx.fill();
      sx.strokeStyle = `rgba(${col},${.8 * a})`; sx.lineWidth = Math.max(1, DPR); sx.beginPath();
      sx.moveTo(X - r * 1.8, Y); sx.lineTo(X + r * 1.8, Y); sx.moveTo(X, Y - r * 1.8); sx.lineTo(X, Y + r * 1.8); sx.stroke();
    }
    sx.globalCompositeOperation = 'source-over';
  }

  /* ---------- 声音 ---------- */
  const aG = $('#aGold'), aR = $('#aRock'); let mode = 'idle', clockT0 = 0, usingClock = TEST, vG = 0;
  aG.volume = 0; aR.volume = 1;
  function fadeG(to, dur) { const v0 = aG.volume, t0 = performance.now(); (function s() { const k = Math.min(1, (performance.now() - t0) / (dur * 1000)); aG.volume = Math.max(0, Math.min(1, v0 + (to - v0) * k)); if (k < 1) requestAnimationFrame(s); else if (to === 0) aG.pause(); })(); }
  function startGold() { if (TEST || mode !== 'idle') return; aG.currentTime = .2; aG.play().then(() => fadeG(.55, 1.5)).catch(() => {}); }

  /* ---------- 水珠拖拽 ---------- */
  const orb = $('#orb'), orbwrap = $('#orbwrap'), hint = $('#hint');
  let drag = null, P = 0, committed = false;
  function orbSet(p) {
    P = p; const u = U();
    const sx_ = 1 + p * .55, sy_ = 1 + p * 1.5;
    orbwrap.style.transform = `translateY(${-p * H * .30}px)`;
    orb.style.transform = `scale(${sx_},${sy_})`;
    orb.style.borderRadius = `${50 - p * 18}% / ${50 + p * 6}%`;
    water.level = .035 + p * .55; water.energy = .3 + p * .8; SP.rate = 6 + p * 70;
    hint.style.opacity = Math.max(0, .85 - p * 2);
  }
  orbSet(0);
  let spring = null;
  orb.addEventListener('pointerdown', e => {
    if (committed) return; orb.setPointerCapture(e.pointerId);
    drag = { y: e.clientY, p0: P }; startGold(); spring = null; orb.style.cursor = 'grabbing';
  });
  orb.addEventListener('pointermove', e => {
    if (!drag || committed) return;
    const p = Math.max(0, Math.min(1, drag.p0 + (drag.y - e.clientY) / (H * .55)));
    orbSet(p); if (p >= .66) commit();
  });
  const release = () => { if (!drag || committed) return; drag = null; orb.style.cursor = 'grab'; if (P > .4) commit(); else spring = { from: P, t0: performance.now() }; };
  orb.addEventListener('pointerup', release); orb.addEventListener('pointercancel', release);
  addEventListener('keydown', e => { if (e.key === 'Escape') location.href = 'index.html'; if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') && !committed) { startGold(); commit(); } });

  /* ---------- 开始演出 ---------- */
  let cues = [], ci = 0, lastFrame = performance.now(), ended = false;
  function commit() {
    if (committed) return; committed = true; mode = 'show'; drag = null;
    T = 0; timeline(); cues.sort((a, b) => a.t - b.t); ci = 0;
    if (TEST) { clockT0 = performance.now(); usingClock = true; }
    else {
      aR.currentTime = 0; aR.volume = 1;
      aR.play().then(() => { usingClock = false; }).catch(() => { usingClock = true; clockT0 = performance.now(); });
      fadeG(0, 1.4);
    }
    // 水珠冲向全屏
    orbwrap.style.transition = 'opacity 1.1s'; setTimeout(() => (orbwrap.style.opacity = 0), 900);
    orb.style.transition = 'transform 1.4s cubic-bezier(.2,.8,.2,1)';
    orb.style.transform = `scale(${6 + 6 * (H / 900)},${14})`;
    hint.style.opacity = 0;
  }
  const at = (t, fn) => cues.push({ t, fn, done: false });

  /* ---------- 时间线（想改节奏就改这里的小节号 k） ---------- */
  function timeline() {
    const ch = CHARACTERS, u = U();
    const big = Math.min(W * .17, H * .27);
    const hero = c => `assets/${c.id}/hero.png`;

    // ① 蓄力：水位上涨 + 三句字幕（小节 0–7）
    const caps = [
      [0, '深夜，动物园闭园之后', '한밤, 동물원이 문을 닫은 뒤'],
      [2, '有一座小镇，悄悄亮起了灯', '작은 마을에 조용히 불이 켜진다'],
      [4, '八位居民，八种情绪', '여덟 주민, 여덟 가지 감정'],
      [6, '欢迎来到——', '어서 와요——']
    ];
    caps.forEach(([k, zh, ko], i) => at(bar(k), t0 => {
      const el = mk(pair(zh, ko, Math.min(W * .06, 54)), 'light grad', true, { y: -H * .08 });
      inn(el, t0, 36, .9); out(el, t0 + BAR * 2 - .7, .6);
    }));
    at(0, t0 => { SP.rate = 40; tw(waterProxy, { v: .62 }, bar(8) - 2.2, 'io', 0, t0 + .4); });
    at(bar(6), t0 => { tw(waterProxy, { v: .98 }, BAR * 2, 'io', 0, t0); SP.rate = 120; });
    at(bar(7, 2), t0 => { tw(camProxy, { s: .94 }, PER * 3, 'io', 0, t0); });  // 蓄力：镜头轻轻往后缩

    // ② 落点：白光 + 标题砸下来（小节 8）
    at(DROP, t0 => {
      const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = REDUCED ? .35 : 1;
      requestAnimationFrame(() => { f.style.transition = 'opacity .7s ease-out'; f.style.opacity = 0; });
      bg('#fbf4e6', .25, t0); water.alpha = 1; P = 0; SP.rate = 30; emit(LITE ? 60 : 160, W / 2, H * .55, W * .5, 380);
      tw(waterProxy, { v: .09 }, 1.1, 'out', .05, t0); tw(camProxy, { s: 1 }, .7, 'spring', 0, t0);
      const t = mk(`<div class="zh dark" style="font-size:${big}px;line-height:1.02;display:flex;gap:.04em;justify-content:center">${[...'奶油动物镇'].map(c => `<span class="ch" style="display:inline-block">${c}</span>`).join('')}</div>
        <div class="zh dark" style="font-size:${big * .2}px;letter-spacing:.38em;margin-top:.7em;opacity:.8">CREAM ANIMAL TOWN</div>
        <div class="ko dark" style="font-size:${big * .26}px">크림 동물 마을</div>`, 'dark', true, { y: -H * .02 });
      titleEl = t; t.style.opacity = 1;
      const s = st(t); s.o = 1; apply(t);
      t.querySelectorAll('.ch').forEach((c, i) => { init(c, { o: 0, y: -u * .5, s: 1.5 }); tw(c, { o: 1, y: 0, s: 1 }, .7, 'back', i * .06, t0); });
      init(t, { o: 1 }); tw(cam2Proxy, { s: 0 }, .01, 'lin', 0, t0);
      tw(camProxy, { s: 1 }, .01, 'lin', 0, t0);
      tw(cam, { s: 1.9 }, .001, 'lin', 0, t0 - .01); tw(cam, { s: 1 }, 1.2, 'outX', 0, t0);
    });
    at(bar(9), t0 => {
      const el = mk(pair('从动物园消失的动物们，共同建立的深夜小镇', '동물원에서 사라진 동물들이 함께 만든 한밤의 마을', Math.min(W * .035, 34)), 'dark', true, { y: H * .27 });
      inn(el, t0, 24, .9); subEl = el;
    });

    // ③ 镜头后退：标题缩到上方，八位居民逐拍登场（小节 11–12）
    const cw = Math.min(W * .19, H * .26), chh = cw * 1.3;
    const ringEls = [];
    at(bar(11), t0 => {
      out(subEl, t0, .4);
      tw(titleEl, { y: -H * .37, s: .36 }, .9, 'io', 0, t0);
      tw(cam, { s: .94 }, .001, 'lin', 0, t0); tw(cam, { s: 1 }, .9, 'outX', 0, t0);
      ch.forEach((c, i) => {
        const col = i % 4, row = (i / 4) | 0;
        const x = (col - 1.5) * (cw + 18), y = H * .13 + (row - .5) * (chh + 16);
        const el = mk(`<div style="width:${cw}px;height:${chh}px;border-radius:26px;background:${c.tint};display:flex;flex-direction:column;align-items:center;justify-content:flex-end;overflow:hidden;position:relative">
            <img src="${hero(c)}" alt="" style="position:absolute;left:50%;bottom:${chh * .17}px;height:${chh * .72}px;transform:translateX(-50%)">
            <div style="position:relative;padding:0 0 ${chh * .05}px;color:${c.deep};font-weight:800;font-size:${cw * .13}px">${c.name.zh}<span style="opacity:.65;font-weight:600;font-size:.72em"> ${c.name.ko}</span></div></div>`, '', true, { x, y: y + 60, s: .5, b: 12 });
        const beat = i < 4 ? i : i;                 // 8 拍 = 2 小节
        const tt = bar(11, 0) + beat * PER;
        tw(el, { y, o: 1, s: 1, b: 0 }, .8, 'back', 0, tt); ringEls.push(el);
      });
    });

    // ④ 逐个聚光（小节 13–20，每人一小节）
    let spots = [];
    at(bar(13) - .05, t0 => { ringEls.forEach((e, i) => tw(e, { o: 0, s: .8, b: 10 }, .5, 'out', i * .02, t0)); out(titleEl, t0, .5); });
    ch.forEach((c, i) => {
      at(bar(13 + i), t0 => {
        bg(c.tint, .6, t0);
        const h = H * .66;
        const hr = mk(`<img src="${hero(c)}" alt="" style="height:${h}px">`, '', true, { x: -W * .02, y: H * .05, s: .55, o: 0 });
        const no = String(i + 1).padStart(2, '0');
        const tx = mk(`<div class="zh" style="color:${c.deep};font-size:${Math.min(W * .12, H * .2)}px;line-height:1">${c.name.zh}</div>
           <div class="ko" style="color:${c.deep};font-size:${Math.min(W * .035, H * .06)}px;opacity:.85">${c.name.ko}</div>
           <div style="margin-top:.9em"><span class="pill" style="background:${c.deep};color:#fff;font-size:${Math.min(W * .022, 18)}px">NO.${no} · ${c.role.zh} / ${c.role.ko}</span></div>`, '', true, { x: -W * (W > H ? .28 : 0), y: W > H ? -H * .02 : -H * .30, o: 0 });
        tw(hr, { o: 1, s: 1, y: H * .06 }, .9, 'back', 0, t0);
        tw(tx, { o: 1, y: st(tx).y }, .6, 'out', 0, t0); const s = st(tx); s.y += 40; s.b = 10; apply(tx); tw(tx, { y: s.y - 40, b: 0 }, .8, 'outX', 0, t0);
        tw(cam, { r: (i % 2 ? 1 : -1) * 1.6 }, .001, 'lin', 0, t0); tw(cam, { r: 0 }, BAR, 'out', 0, t0);
        emit(LITE ? 18 : 40, W * .5, H * .55, W * .5, 200);
        const t1 = t0 + BAR - .12; out(hr, t1, .35); out(tx, t1, .35);
      });
    });

    // ⑤ 世界规则：三条禁忌 + 代价（小节 21–25）
    const tab = TOWN.world.taboos;
    at(bar(21) - .1, t0 => { bg('#0b1020', .6, t0); SP.rate = 28; });
    at(bar(21), t0 => {
      const t = mk(pair('小镇的三条禁忌', '마을의 세 가지 금기', Math.min(W * .05, 44)), 'light grad', true, { y: -H * .36 }); inn(t, t0, 20, .8); out(t, bar(25), .5);
    });
    tab.forEach((x, i) => at(bar(21 + i, 0), t0 => {
      const w = Math.min(W * .86, 980);
      const el = mk(`<div class="glass dk" style="width:${w}px;padding:${u * .05}px ${u * .06}px;text-align:left;white-space:normal">
          <div style="font-size:${u * .045}px;opacity:.5;font-weight:800;letter-spacing:.12em">0${i + 1}</div>
          <div class="zh" style="font-size:${Math.min(W * .042, u * .07)}px;line-height:1.35;margin-top:.2em">${x.zh}</div>
          <div class="ko" style="font-size:${Math.min(W * .026, u * .042)}px">${x.ko}</div></div>`, '', true, { y: H * .08, s: .9 });
      tw(el, { o: 1, y: 0, s: 1, b: 0 }, .8, 'spring', 0, t0); const s = st(el); s.b = 14; apply(el); out(el, t0 + BAR - .5, .45);
      emit(LITE ? 12 : 26, W / 2, H * .55, W * .5, 160);
    }));
    at(bar(24), t0 => {
      const w = Math.min(W * .86, 980);
      const el = mk(`<div class="glass dk" style="width:${w}px;padding:${u * .05}px ${u * .06}px;white-space:normal;border-color:rgba(255,170,150,.6)">
          <div style="font-size:${u * .04}px;font-weight:800;color:#ffb3a1;letter-spacing:.12em">违规代价 · 규칙을 어기면</div>
          <div class="zh" style="font-size:${Math.min(W * .042, u * .07)}px;line-height:1.35;margin-top:.3em">${TOWN.world.cost.zh}</div>
          <div class="ko" style="font-size:${Math.min(W * .026, u * .042)}px">${TOWN.world.cost.ko}</div></div>`, '', true, { y: H * .08, s: .9 });
      tw(el, { o: 1, y: 0, s: 1 }, .6, 'spring', 0, t0); out(el, bar(26) - .5, .5);
      if (!REDUCED) [-14, 12, -8, 5, 0].forEach((dx, j) => { tw(cam, { x: dx }, .07, 'lin', j * .07, t0); });
    });

    // ⑥ 四格漫画：横向滚动，每拍都轻轻弹一下（小节 26–31）
    const comicSrc = c => (c.id === 'naitu' ? `assets/naitu/comic-01-zh.png` : `assets/${c.id}/comic-01.jpg`);
    at(bar(26) - .1, t0 => bg('#fff3e8', .8, t0));
    at(bar(26), t0 => {
      SP.rate = 20;
      const t = mk(pair('每个角色的四格漫画', '캐릭터별 4컷 만화', Math.min(W * .05, 44)), 'dark', true, { y: -H * .38 }); inn(t, t0, 20, .8); out(t, bar(32) - .4, .5);
      const cwid = H * .46, chei = H * .62, gap = 26;
      const row = mk(`<div style="display:flex;gap:${gap}px">${ch.map((c, i) => `<div style="width:${cwid}px;height:${chei}px;border-radius:26px;overflow:hidden;background:${c.tint};box-shadow:0 24px 60px rgba(60,30,20,.25);transform:rotate(${i % 2 ? 1.6 : -1.6}deg) translateY(${i % 2 ? 14 : -10}px)"><img src="${comicSrc(c)}" alt="" style="width:100%;height:100%;object-fit:cover"></div>`).join('')}</div>`, '', false, { x: W, y: H * .22, o: 1 });
      const total = ch.length * (cwid + gap);
      tw(row, { x: -total + W * .2 }, BAR * 6, 'lin', 0, t0);
      for (let n = 0; n < 24; n++) at(bar(26, n), tt => { tw(cam, { s: 1.015 }, .001, 'lin', 0, tt); tw(cam, { s: 1 }, PER * .9, 'out', 0, tt); });
      out(row, bar(32) - .4, .5);
    });

    // ⑦ 漫画短视频：手机依次升起（小节 32–36）
    at(bar(32) - .1, t0 => bg('#e9eefb', .8, t0));
    at(bar(32), t0 => {
      const t = mk(pair('漫画短视频', '만화 숏폼', Math.min(W * .05, 44)), 'dark', true, { y: -H * .4 }); inn(t, t0, 20, .8); out(t, bar(37) - .4, .5);
      const pw = Math.min(W * .17, H * .3), ph = pw * 1.78;
      ch.slice(0, 5).forEach((c, i) => {
        const x = (i - 2) * (pw + 22), y = H * .08 + Math.abs(i - 2) * 18;
        const el = mk(`<div style="width:${pw}px;height:${ph}px;border-radius:${pw * .14}px;overflow:hidden;position:relative;border:6px solid #17120f;background:#000;box-shadow:0 30px 70px rgba(20,20,60,.35)">
            <img src="assets/${c.id}/short-01-poster.jpg" alt="" style="width:100%;height:100%;object-fit:cover">
            <div style="position:absolute;left:0;right:0;bottom:0;padding:10px 12px;background:linear-gradient(transparent,rgba(0,0,0,.65));color:#fff;font-weight:700;font-size:${pw * .09}px;text-align:left">♥ ${c.name.zh}</div></div>`, '', true, { x, y: y + H * .5, s: .8, r: (i - 2) * 3 });
        tw(el, { y, o: 1, s: 1 }, .9, 'back', 0, bar(32, i * 2)); out(el, bar(37) - .4, .5);
      });
    });

    // ⑧ 应用：图标逐拍弹出（小节 37–41）
    at(bar(37) - .1, t0 => bg('#dfe6ff', .8, t0));
    at(bar(37), t0 => {
      SP.rate = 40;
      const t = mk(pair('每位居民 · 一个记录应用 + 一个小游戏', '주민마다 기록 앱 1개 + 미니게임 1개', Math.min(W * .042, 40)), 'dark', true, { y: -H * .37 }); inn(t, t0, 20, .8);
      const sub = mk(pair('可以添加到手机主屏幕 · 记录只保存在你的手机里', '홈 화면에 추가할 수 있어요 · 기록은 내 폰에만 저장돼요', Math.min(W * .026, 22)), 'dark', true, { y: H * .38 }); inn(sub, bar(38), 20, .8);
      out(t, bar(42) - .4, .5); out(sub, bar(42) - .4, .5);
      const sz = Math.min(W * .17, H * .26);
      ch.forEach((c, i) => {
        const col = i % 4, row = (i / 4) | 0;
        const x = (col - 1.5) * (sz + 30), y = (row - .5) * (sz + 70) + H * .02;
        const el = mk(`<div style="width:${sz}px"><img src="characters/${c.id}/icon-192.png" alt="" style="width:${sz}px;height:${sz}px;border-radius:${sz * .22}px;box-shadow:0 18px 44px rgba(40,50,120,.3)"><div class="zh dark" style="font-size:${sz * .13}px;margin-top:.5em">${c.name.zh}</div></div>`, '', true, { x, y: y + 50, s: .3 });
        tw(el, { y, o: 1, s: 1 }, .8, 'spring', 0, bar(37, 1) + i * PER); out(el, bar(42) - .4, .5);
      });
    });

    // ⑨ 团队（小节 42–43）→ 回到第一页（小节 44）
    at(bar(42) - .1, t0 => { bg('#0b1020', .8, t0); SP.rate = 60; });
    at(bar(42), t0 => {
      const t = mk(`<div class="zh grad" style="font-size:${Math.min(W * .1, H * .17)}px;letter-spacing:.04em">STUDIO NULL</div>
        <div class="zh light" style="font-size:${Math.min(W * .035, 32)}px;margin-top:.5em">第 6 组 · 6조</div>
        <div class="ko light" style="font-size:${Math.min(W * .024, 22)}px">가톨릭대학교 · AX 캐릭터디자인</div>
        <div style="margin-top:2em;display:flex;flex-wrap:wrap;gap:8px 18px;justify-content:center;max-width:${Math.min(W * .9, 900)}px;color:#cfd8ff;font-size:${Math.min(W * .02, 17)}px;white-space:normal">${ch.map(c => `<span>${c.member.zh} ${c.member.ko} · ${c.name.zh}</span>`).join('')}</div>`, 'light', true, { y: 0 });
      inn(t, t0, 30, 1); out(t, bar(44) - .2, .5);
      $('#credit').style.transition = 'opacity 1s'; $('#credit').style.opacity = .6;
    });
    at(bar(44) - .1, t0 => {
      bg('#fbf4e6', .9, t0);
      const t = mk(pair('奶油动物镇', '크림 동물 마을', Math.min(W * .12, H * .2)), 'dark', true, { y: 0 }); inn(t, t0, 0, .9, 'out'); tw(t, { s: 1.04 }, 1.2, 'io', 0, t0);
      $('#credit').style.opacity = 0;
    });
    at(END, t0 => finish());
  }
  // 代理对象：把补间应用到非元素数值
  const waterProxy = { _s: { v: 0 } }; const camProxy = { _s: { s: 1 } }, cam2Proxy = { _s: { s: 0 } };
  waterProxy.style = {}; camProxy.style = {}; cam2Proxy.style = {};
  Object.defineProperty(waterProxy, '_s', { value: { x: 0, y: 0, s: 1, r: 0, o: 1, b: 0, sx: 1, sy: 1, v: 0 } });
  let titleEl, subEl;
  function proxyApply() { water.level = Math.max(water.level, 0) ; }

  function finish() {
    if (ended) return; ended = true;
    if (!TEST) { fadeA(aR, 0, 1.2); }
    setTimeout(() => { if (!TEST) location.href = 'index.html'; else document.title = 'DEMO-END'; }, TEST ? 100 : 1500);
  }
  function fadeA(a, to, dur) { const v0 = a.volume, t0 = performance.now(); (function s() { const k = Math.min(1, (performance.now() - t0) / (dur * 1000)); a.volume = v0 + (to - v0) * k; if (k < 1) requestAnimationFrame(s); })(); }

  /* ---------- 主循环 ---------- */
  function now() {
    if (mode !== 'show') return 0;
    if (TEST || usingClock) return Math.max(0, (performance.now() - clockT0) / 1000 - LAG);
    return Math.max(0, aR.currentTime - LAG);
  }
  let testT = null;
  function frame(dt) {
    if (mode === 'show') {
      T = testT !== null ? testT : now();
      while (ci < cues.length && cues[ci].t <= T) { cues[ci].fn(cues[ci].t); ci++; }
      stepTweens(); applyBg();
      // 水位：从水珠状态平滑过渡到时间线
      if (waterProxy._s.v > 0) water.level = Math.max(.035 + P * .55, waterProxy._s.v);
      if (T > DROP) { water.energy = .25; }
      cam.style.transform = `translate3d(${st(cam).x}px,0,0) rotate(${st(cam).r}deg) scale(${st(cam).s * camProxy._s.s})`;
      // 每拍脉冲
      if (T > DROP - .01 && T < END - 4) { const ph = ((T - B0) % PER + PER) % PER, pu = Math.exp(-ph * 11); pulse.style.transform = `scale(${1 + .008 * pu})`; if (ph < dt && !LITE) emit(2, Math.random() * W, H * .9, 40, 120); }
      else pulse.style.transform = 'none';
    } else {
      if (spring) { const k = Math.min(1, (performance.now() - spring.t0) / 600); orbSet(spring.from * (1 - ease.out(k))); if (k >= 1) spring = null; }
      applyBg();
    }
    $('#tm').textContent = (Q.has('debug') && mode === 'show') ? T.toFixed(2) + 's' : '';
    drawWater(performance.now() / 1000); drawSparks(dt);
  }
  function loop() {
    const n = performance.now(), dt = Math.min(.05, (n - lastFrame) / 1000); lastFrame = n; frame(dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* 测试钩子：?test=1 时可用 NGDEMO.go(秒) 把画面推进到指定时间（每次 1/30 秒） */
  window.NGDEMO = {
    commit, bar, DROP, END,
    go(sec) { testT = 0; const f = () => { }; if (!committed) commit(); for (let t = 0; t <= sec; t += 1 / 30) { testT = t; frame(1 / 30); } },
    state() { return { T, level: water.level, sparks: sparks.length, cues: ci + '/' + cues.length }; }
  };
})();
