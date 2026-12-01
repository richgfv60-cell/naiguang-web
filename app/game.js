/* ==========================================================================
   游戏型小应用（实操 2）
   模式：ball 解忧魔法球 · fortune 今日运势 · quiz 性格测试（难度 下）
        match 翻牌配对 · whack 打地鼠 · reaction 反应速度（难度 中）
        catch 接掉落物（难度 上：移动 → 道具 → 障碍 → 开始/结束 → 声音/暂停）
   ========================================================================== */
(function () {
  const { c, cfg, L, t, esc, load, save, dayKey, face, react, say, toast, sfx, pick } = NG;
  const G = NG.appCfg.game || cfg.game;
  const mode = NG.appCfg.mode;
  const main = NG.shell({ mute: ['catch', 'whack', 'match', 'reaction', 'hop', 'ice', 'snake', 'cups', 'slope'].includes(mode), small: true });
  const data = load();
  const T = (zh, ko) => [zh, ko];
  const style = document.createElement('style');
  style.textContent = `
    .cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;perspective:800px}
    .mc{aspect-ratio:3/4;position:relative;transform-style:preserve-3d;transition:transform .35s;border-radius:14px}
    .mc.is-up,.mc.is-ok{transform:rotateY(180deg)}
    .mc__f,.mc__b{position:absolute;inset:0;border-radius:14px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;align-items:center;justify-content:center}
    .mc__b{background:var(--deep);color:#fff;font-size:22px;font-weight:800;opacity:.9}
    .mc__f{background:var(--card);transform:rotateY(180deg);box-shadow:inset 0 0 0 2px var(--line)}
    .mc__f img{width:86%;height:86%;object-fit:contain}
    .mc.is-ok .mc__f{box-shadow:inset 0 0 0 3px var(--deep)}
    .holes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:14px}
    .hole{aspect-ratio:1;border-radius:50%;background:radial-gradient(ellipse at 50% 70%,#8B6A55 0 45%,#B89880 46% 60%,transparent 61%);position:relative;overflow:hidden}
    .hole__who{position:absolute;left:10%;right:10%;bottom:12%;height:80%;display:flex;align-items:flex-end;justify-content:center;transform:translateY(110%);transition:transform .16s ease-out;font-size:46px}
    .hole__who img{max-height:100%;width:auto}
    .hole.is-up .hole__who{transform:none}
    .hole__fx{position:absolute;top:4px;left:0;right:0;text-align:center;font-weight:800;color: var(--deep-fg);pointer-events:none}
    .player{position:absolute;bottom:2%;width:80px;height:80px;left:0;will-change:transform;display:flex;align-items:flex-end;justify-content:center}
    .player img{max-height:100%;width:auto}
    .player.is-frozen img{filter:grayscale(.8) brightness(1.1)}
    .player::after{content:"";position:absolute;bottom:-4px;left:6px;right:6px;height:12px;border-radius:50%;background:rgba(0,0,0,.08);z-index:-1}
    .cushion{position:absolute;left:-8px;right:-8px;bottom:-6px;height:16px;border-radius:12px;background:#E9C9A7;box-shadow:inset 0 -3px 0 rgba(0,0,0,.08)}
    .drop{position:absolute;top:0;left:0;width:44px;height:44px;font-size:34px;display:flex;align-items:center;justify-content:center;will-change:transform;pointer-events:none}
    .drop img{width:100%;height:100%;object-fit:contain}
    .lives{letter-spacing:2px}
    .rx{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;height:100%;cursor:pointer}
    .rx img{width:58%;max-width:230px}
    .rx__msg{font-size:26px;font-weight:800;color: var(--deep-fg)}
    .ticks{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
    .ticks span{min-width:56px;padding:4px 8px;border-radius:10px;background:var(--bg);font-size:13px;text-align:center}
    .fcard{width:220px;height:300px;margin:6px auto;perspective:900px;cursor:pointer}
    .fcard__in{position:relative;width:100%;height:100%;transition:transform .6s;transform-style:preserve-3d}
    .fcard.is-open .fcard__in{transform:rotateY(180deg)}
    .fcard__s{position:absolute;inset:0;border-radius:22px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center;gap:10px}
    .fcard__back{background:var(--deep);color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.12)}
    .fcard__back img{width:120px}
    .fcard__front{background:var(--card);transform:rotateY(180deg);box-shadow:0 10px 30px rgba(0,0,0,.1),inset 0 0 0 3px var(--tint)}
    .fcard__type{font-size:30px;font-weight:800;color: var(--deep-fg)}
    .opt{display:flex;flex-direction:column;gap:10px}
    .opt .btn{justify-content:flex-start;text-align:left;font-weight:600;min-height:56px;padding:10px 18px;line-height:1.35}
    .progress{height:6px;border-radius:3px;background:var(--line);overflow:hidden}
    .progress i{display:block;height:100%;background:var(--deep);transition:width .3s}
    .result img{width:150px;margin:0 auto}
  `;
  document.head.appendChild(style);

  const endLine = (score, hi, mid) => pick(score >= hi ? G.end.high : score >= mid ? G.end.mid : G.end.low);
  const endFace = (score, hi, mid) => score >= hi ? 'proud' : score >= mid ? 'happy' : 'sad';

  /* ===================================================== ball 解忧魔法球 */
  function ball() {
    data.count = data.count || 0;
    let busy = false;
    main.innerHTML = `
      <div class="card">
        <textarea class="input" id="q" maxlength="80" placeholder="${esc(t(G.prompt))}" data-ph-zh="${esc(G.prompt[0])}" data-ph-ko="${esc(G.prompt[1])}"></textarea>
        <button class="btn btn--main btn--wide btn--xl" id="go" style="margin-top:12px">🤍 ${L(T('抱一抱抱枕', '쿠션 꼭 안기'))}</button>
        <p class="muted center" style="margin-top:10px" id="cnt">${L(T(`已经倾诉过 ${data.count} 次`, `${data.count}번 털어놨어`))}</p>
      </div>
      <p class="muted center">${L(G.note)}</p>`;
    say(T('把烦恼写下来，再抱一下抱枕。', '고민을 적고, 쿠션을 꼭 안아 봐.'), 'love');
    main.querySelector('#go').addEventListener('click', () => {
      if (busy) return;
      const q = main.querySelector('#q');
      if (!q.value.trim()) { toast(T('写一点点也可以', '조금만 적어도 돼')); q.focus(); return; }
      busy = true; say(T('嗯……让我想一想', '음… 생각해 볼게'), 'love', 'shake');
      setTimeout(() => {
        data.count += 1; save(data); busy = false;
        main.querySelector('#cnt').innerHTML = L(T(`已经倾诉过 ${data.count} 次`, `${data.count}번 털어놨어`));
        say(pick(G.answers), 'happy', 'bounce'); NG.celebrate(); q.value = '';
      }, 1300);
    });
  }

  /* ===================================================== fortune 今日签 */
  function fortune() {
    const today = dayKey();
    let h = 0; for (const ch of today + c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const idx = h % G.fortunes.length;
    const opened = data.day === today;
    const f = G.fortunes[idx];
    main.innerHTML = `
      <div class="fcard ${opened ? 'is-open' : ''}" id="fc" role="button" aria-label="翻开 / 뒤집기">
        <div class="fcard__in">
          <div class="fcard__s fcard__back"><img src="${face('love')}" alt=""><b>${L(T('点一下，抽今天的签', '눌러서 오늘의 쪽지 뽑기'))}</b></div>
          <div class="fcard__s fcard__front"><div class="fcard__type">${L(G.typeName[f.type])}</div><div>${L(f.t)}</div><div class="muted">${today}</div></div>
        </div>
      </div>
      <p class="muted center" id="hint">${opened ? L(T('今天已经抽过啦，明天再来！', '오늘은 이미 뽑았어. 내일 또 와!')) : ''}</p>
      <div class="card center"><b>${L(T(`已经抽了 ${data.total || 0} 天`, `${data.total || 0}일째 뽑았어`))}</b></div>
      <p class="muted center">${L(G.note)}</p>`;
    say(opened ? T('今天的灵感已经在你手里啦 💡', '오늘의 영감은 이미 네 손에 💡') : T('我有个点子！先抽一张今天的签吧 💡', '나 아이디어 있어! 오늘 쪽지부터 뽑아 봐 💡'), opened ? 'happy' : 'surprised', 'wave');
    main.querySelector('#fc').addEventListener('click', () => {
      if (data.day === today) return;
      data.day = today; data.total = (data.total || 0) + 1; save(data);
      main.querySelector('#fc').classList.add('is-open');
      main.querySelector('#hint').innerHTML = L(T('明天再来抽新的！', '내일 새로 뽑으러 와!'));
      setTimeout(() => {
        if (f.type === 'good') { say(T('大吉！灯泡亮到最大了！', '대길! 전구가 최대 밝기야!'), 'proud', 'jump'); NG.celebrate(); }
        else if (f.type === 'normal') say(T('小吉～平平稳稳也很好。', '소길~ 무난한 것도 좋아.'), 'happy', 'bounce');
        else say(T('小心一点就好，我陪你！', '조금만 조심하면 돼. 내가 같이 있을게!'), 'love', 'bounce');
      }, 600);
    });
  }

  /* ========================================================= quiz 测试 */
  function quiz() {
    let i = 0, score = {};
    function q() {
      const Q = G.questions[i];
      main.innerHTML = `
        <div class="progress"><i style="width:${(i / G.questions.length) * 100}%"></i></div>
        <div class="card"><h3>${i + 1} / ${G.questions.length}</h3><p style="margin:0 0 14px;font-weight:700;font-size:18px">${L(Q.q)}</p>
          <div class="opt">${Q.a.map((a, k) => `<button class="btn" data-a="${k}">${L(a[0])}</button>`).join('')}</div></div>`;
    }
    function result() {
      const order = CHARACTERS.map(x => x.id);
      const best = order.reduce((b, id) => (score[id] || 0) > (score[b] || 0) ? id : b, order[0]);
      const r = CHARACTERS.find(x => x.id === best);
      data.last = best; data.times = (data.times || 0) + 1; save(data);
      main.innerHTML = `
        <div class="card center result">
          <p class="muted">${L(G.result)}</p>
          <img src="${face('happy', r.id)}" alt="">
          <div class="big" style="margin-top:6px">${L(r.name)}</div>
          <p><b>${L(r.role)}</b> · ${L(r.word)}</p>
          <p class="muted">${L(r.hook)}</p>
          <div class="row" style="margin-top:14px"><a class="btn grow" href="${NG.ROOT}character.html?id=${r.id}">${L(T('去看看 TA', '만나러 가기'))}</a>
          <button class="btn btn--main grow" id="again">${L(T('再测一次', '다시 하기'))}</button></div>
        </div>`;
      const line = r.id === c.id ? T('是我！是我！我要把这件事记下来 📒', '나야! 나야! 이건 꼭 적어 둘래 📒') : pick(G.end.high);
      say(line, r.id === c.id ? 'love' : 'proud', 'jump'); NG.celebrate();
      main.querySelector('#again').addEventListener('click', start);
    }
    function start() {
      i = 0; score = {};
      main.innerHTML = `<div class="card center"><p>${L(G.ready)}</p>
        ${data.last ? `<p class="muted">${L(T('上次的结果：', '지난 결과: '))}${L(CHARACTERS.find(x => x.id === data.last).name)}</p>` : ''}
        <button class="btn btn--main btn--wide btn--xl" id="s">${L(T('开始测试', '테스트 시작'))}</button></div>`;
      say(T('6 个问题，选最像你的那个就好 📒', '질문 6개, 제일 나 같은 걸 고르면 돼 📒'), 'happy', 'wave');
      main.querySelector('#s').addEventListener('click', q);
    }
    main.addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      G.questions[i].a[+a.dataset.a][1].forEach(id => { score[id] = (score[id] || 0) + 1; });
      say(pick([T('嗯嗯，记下了 📒', '응응, 적었어 📒'), T('原来如此！', '그렇구나!'), T('有意思～', '재밌다~')]), 'happy', 'bounce');
      if (++i >= G.questions.length) result(); else q();
    });
    start();
  }

  /* ========================================================= match 翻牌 */
  function match() {
    const faces = ['happy', 'proud', 'sad', 'surprised', 'sleep', 'love'];
    let cards, open, ok, moves, t0, timer, lock;
    function start() {
      cards = [...faces, ...faces].map((f, i) => ({ f, i })).sort(() => Math.random() - .5);
      open = []; ok = 0; moves = 0; lock = false; t0 = 0; clearInterval(timer);
      main.innerHTML = `
        <div class="hud"><span>⏱ <b id="tm">0</b>s</span><span>${L(T('翻牌', '뒤집기'))} <b id="mv">0</b></span><span>${L(T('最佳', '최고'))} ${data.best ? data.best + 's' : '—'}</span></div>
        <div class="cards">${cards.map((k, n) => `<button class="mc" data-n="${n}" aria-label="card"><span class="mc__b">⏰</span><span class="mc__f"><img src="${face(k.f)}" alt=""></span></button>`).join('')}</div>`;
      say(G.ready, 'happy', 'wave');
    }
    function end() {
      clearInterval(timer);
      const s = Math.round((performance.now() - t0) / 1000);
      const isBest = !data.best || s < data.best; if (isBest) { data.best = s; } data.plays = (data.plays || 0) + 1; save(data);
      const sc = s <= 60 ? 2 : s <= 90 ? 1 : 0;
      setTimeout(() => {
        say(endLine(sc, 2, 1), endFace(sc, 2, 1), 'jump'); NG.celebrate(); sfx('end');
        main.insertAdjacentHTML('beforeend', `<div class="card center"><div class="big">${s}s</div><p class="muted">${L(T(`翻了 ${moves} 次`, `${moves}번 뒤집음`))}${isBest ? ' · 🏆 ' + L(T('新纪录', '신기록')) : ''}</p>
          <button class="btn btn--main btn--wide btn--xl" id="again">${L(T('再来一次', '다시 하기'))}</button></div>`);
      }, 450);
    }
    main.addEventListener('click', e => {
      if (e.target.closest('#again')) return start();
      const b = e.target.closest('.mc'); if (!b || lock) return;
      const n = +b.dataset.n; if (open.includes(n) || b.classList.contains('is-ok')) return;
      if (!t0) { t0 = performance.now(); timer = setInterval(() => { const el = main.querySelector('#tm'); if (el) el.textContent = Math.floor((performance.now() - t0) / 1000); }, 250); }
      b.classList.add('is-up'); open.push(n); sfx('tap');
      if (open.length === 2) {
        moves++; main.querySelector('#mv').textContent = moves;
        const [a, d] = open;
        if (cards[a].f === cards[d].f) {
          open.forEach(k => main.querySelector(`[data-n="${k}"]`).classList.add('is-ok')); open = []; ok++;
          sfx('good'); say(pick(G.pair), cards[a].f === 'sad' ? 'sad' : 'proud', 'bounce');
          if (ok === faces.length) end();
        } else {
          lock = true;
          setTimeout(() => { open.forEach(k => main.querySelector(`[data-n="${k}"]`).classList.remove('is-up')); open = []; lock = false; }, 700);
        }
      }
    });
    start();
  }

  /* ===================================================== reaction 反应 */
  function reaction() {
    let state = 'idle', t0 = 0, times = [], timer = null;
    function draw(msg, img) {
      main.innerHTML = `
        <div class="hud"><span>${times.length} / 5</span><span>${L(T('最佳', '최고'))} ${data.best ? data.best + 'ms' : '—'}</span></div>
        <div class="playfield" id="pf"><div class="rx"><img src="${face(img || 'happy')}" alt=""><div class="rx__msg">${L(msg)}</div></div></div>
        <div class="ticks">${times.map(x => `<span>${x}ms</span>`).join('')}</div>`;
    }
    function wait() {
      state = 'wait'; draw(G.wait, 'happy'); say(T('（举着放大镜……鼻子痒痒的）', '(돋보기를 들고… 코가 간질간질)'), 'happy');
      timer = setTimeout(() => { state = 'go'; t0 = performance.now(); draw(G.go, 'surprised'); sfx('good'); }, 1000 + Math.random() * 3000);
    }
    function end() {
      state = 'end';
      const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length), best = Math.min(...times);
      const isBest = !data.best || best < data.best; if (isBest) data.best = best; data.avg = avg; save(data);
      const sc = avg < 320 ? 2 : avg < 480 ? 1 : 0;
      main.innerHTML = `<div class="card center"><p class="muted">${L(T('平均', '평균'))}</p><div class="big">${avg}ms</div>
        <p class="muted">${L(T('最快', '최고'))} ${best}ms${isBest ? ' · 🏆 ' + L(T('新纪录', '신기록')) : ''}</p>
        <div class="ticks" style="margin:10px 0">${times.map(x => `<span>${x}ms</span>`).join('')}</div>
        <button class="btn btn--main btn--wide btn--xl" id="again">${L(T('再来一次', '다시 하기'))}</button></div>`;
      say(endLine(sc, 2, 1), endFace(sc, 2, 1), 'jump'); if (sc === 2) NG.celebrate(); sfx('end');
    }
    function start() {
      times = []; state = 'ready';
      draw(T('点这里开始', '여기를 눌러 시작'), 'happy');
      say(G.ready, 'happy', 'wave');
    }
    main.addEventListener('pointerdown', e => {
      if (e.target.closest('#again')) return start();
      if (!e.target.closest('#pf')) return;
      if (state === 'ready') wait();
      else if (state === 'wait') { clearTimeout(timer); state = 'early'; draw(G.early, 'sad'); say(G.early, 'sad', 'shake'); sfx('bad'); setTimeout(wait, 1200); }
      else if (state === 'go') {
        const ms = Math.round(performance.now() - t0); times.push(ms); state = 'hit';
        draw(T(`${ms} 毫秒！`, `${ms}ms!`), 'proud'); say(ms < 300 ? T('……还挺快。', '…꽤 빠르네.') : T('哼，看到了吗？', '흥, 봤어?'), 'proud', 'bounce');
        setTimeout(() => times.length >= 5 ? end() : wait(), 900);
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'wait') { clearTimeout(timer); start(); } });
    start();
  }

  /* ========================================================= whack 打地鼠 */
  function whack() {
    const thief = 'naihu', friend = 'naixiong';
    let score = 0, left = 30, running = false, spawnT = null, clockT = null;
    const holes = Array(9).fill(null);
    function draw() {
      main.innerHTML = `
        <div class="hud"><span>⏱ <b id="tl">${left}</b>s</span><span>🌰 <b id="sc">${score}</b></span><span>${L(T('最佳', '최고'))} ${data.best || 0}</span></div>
        <div class="playfield" id="pf" style="aspect-ratio:1">
          <div class="holes">${holes.map((_, i) => `<button class="hole" data-h="${i}" aria-label="hole ${i + 1}"><span class="hole__who"></span><span class="hole__fx"></span></button>`).join('')}</div>
          <div class="overlay" id="ov"><h2>${L(NG.appCfg.name)}</h2><p>${L(G.ready)}</p><button class="btn btn--main btn--xl" id="go">${L(T('开始', '시작'))}</button></div>
        </div>`;
    }
    function spawn() {
      if (!running) return;
      const free = holes.map((h, i) => h ? -1 : i).filter(i => i >= 0);
      if (free.length) {
        const i = pick(free); const r = Math.random();
        const kind = r < .62 ? 'acorn' : r < .84 ? 'thief' : 'friend';
        holes[i] = { kind, hit: false };
        const el = main.querySelector(`[data-h="${i}"]`);
        el.querySelector('.hole__who').innerHTML = kind === 'acorn' ? '🌰' : `<img src="${face(kind === 'thief' ? 'happy' : 'happy', kind === 'thief' ? thief : friend)}" alt="">`;
        el.querySelector('.hole__fx').textContent = '';
        el.classList.add('is-up');
        const stay = Math.max(550, 900 - (30 - left) * 10);
        setTimeout(() => { if (holes[i] && !holes[i].hit) { el.classList.remove('is-up'); holes[i] = null; } }, stay);
      }
      spawnT = setTimeout(spawn, 420 + Math.random() * 380);
    }
    function hit(i) {
      const h = holes[i]; if (!h || h.hit || !running) return;
      h.hit = true;
      const el = main.querySelector(`[data-h="${i}"]`);
      const d = h.kind === 'acorn' ? 1 : h.kind === 'thief' ? 2 : -1;
      score = Math.max(0, score + d);
      main.querySelector('#sc').textContent = score;
      el.querySelector('.hole__fx').textContent = d > 0 ? `+${d}` : `${d}`;
      if (h.kind !== 'acorn') el.querySelector('img').src = face(h.kind === 'thief' ? 'sad' : 'surprised', h.kind === 'thief' ? thief : friend);
      if (h.kind === 'thief') { say(T('抓到了！橡果还我！', '잡았다! 도토리 돌려줘!'), 'proud', 'bounce'); sfx('good'); }
      else if (h.kind === 'friend') { say(T('啊！那是来帮忙的奶熊！', '앗! 도와주러 온 우유 곰이야!'), 'surprised', 'shake'); sfx('bad'); }
      else sfx('tap');
      setTimeout(() => { el.classList.remove('is-up'); holes[i] = null; }, 260);
    }
    function start() {
      score = 0; left = 30; running = true; holes.fill(null); draw();
      main.querySelector('#ov').hidden = true;
      say(T('橡果包护好了，开始守！', '도토리 가방 꼭 쥐고, 지키기 시작!'), 'happy', 'bounce');
      spawn();
      clockT = setInterval(() => { if (!running) return; left--; const el = main.querySelector('#tl'); if (el) el.textContent = left; if (left <= 0) end(); }, 1000);
    }
    function end() {
      running = false; clearTimeout(spawnT); clearInterval(clockT);
      const isBest = score > (data.best || 0); if (isBest) data.best = score; save(data);
      const ov = main.querySelector('#ov'); ov.hidden = false;
      ov.innerHTML = `<h2>🌰 ${score}</h2><p>${L(endLine(score, 22, 12))}</p>${isBest ? `<p>🏆 ${L(T('新纪录', '신기록'))}</p>` : ''}<button class="btn btn--main btn--xl" id="go">${L(T('再来一次', '다시 하기'))}</button>`;
      say(endLine(score, 22, 12), endFace(score, 22, 12), 'jump'); if (score >= 22) NG.celebrate(); sfx('end');
    }
    function pause() {
      if (!running) return; running = false; clearTimeout(spawnT); clearInterval(clockT);
      const ov = main.querySelector('#ov'); ov.hidden = false;
      ov.innerHTML = `<h2>${L(T('暂停', '일시정지'))}</h2><button class="btn btn--main btn--xl" id="resume">${L(T('继续', '계속'))}</button>`;
    }
    main.addEventListener('pointerdown', e => {
      const h = e.target.closest('[data-h]'); if (h) { e.preventDefault(); hit(+h.dataset.h); return; }
      if (e.target.closest('#go')) start();
      else if (e.target.closest('#resume')) { running = true; main.querySelector('#ov').hidden = true; spawn(); clockT = setInterval(() => { if (!running) return; left--; main.querySelector('#tl').textContent = left; if (left <= 0) end(); }, 1000); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    draw(); say(G.ready, 'happy', 'wave');
  }

  /* ========================================================= catch 接掉落物 */
  function catchGame() {
    const friends = G.friends ? CHARACTERS.filter(x => x.id !== c.id).map(x => x.id) : null;
    const LIMIT = 45;
    let pf, pl, W, H, px, target, drops, score, lives, elapsed, spawnIn, running = false, raf = 0, last = 0, frozenUntil = 0, keys = {};
    function draw() {
      main.innerHTML = `
        <div class="hud"><span class="lives" id="lv">❤️❤️❤️</span><span>⭐ <b id="sc">0</b></span><span>⏱ <b id="tl">${LIMIT}</b></span></div>
        <div class="playfield" id="pf">
          <div class="player" id="pl"><img src="${face('happy')}" alt="">${G.friends ? '<span class="cushion"></span>' : ''}</div>
          <div class="overlay" id="ov"><h2>${L(NG.appCfg.name)}</h2><p>${L(G.ready)}</p>
            <p class="muted">${L(T('← → 键或手指拖动', '← → 키 또는 손가락으로 드래그'))} · ${L(T('最佳', '최고'))} ${data.best || 0}</p>
            <button class="btn btn--main btn--xl" id="go">${L(T('开始', '시작'))}</button></div>
        </div>`;
      pf = main.querySelector('#pf'); pl = main.querySelector('#pl');
      measure(); px = target = W / 2 - 40; place();
    }
    function measure() { W = pf.clientWidth; H = pf.clientHeight; }
    function place() { pl.style.transform = `translateX(${px}px)`; }
    function hud() {
      main.querySelector('#sc').textContent = score;
      main.querySelector('#lv').textContent = '❤️'.repeat(lives) + '🤍'.repeat(3 - lives);
      main.querySelector('#tl').textContent = Math.max(0, Math.ceil(LIMIT - elapsed));
    }
    function spawn() {
      const speedUp = Math.pow(1.15, Math.floor(elapsed / 15));
      const badChance = G.friends ? .2 : .22;
      const isBad = Math.random() < badChance;
      const el = document.createElement('div'); el.className = 'drop';
      let d;
      if (isBad) { const b = pick(G.bad); el.textContent = b.icon; d = { bad: b.effect }; }
      else if (friends) { const who = pick(friends); el.innerHTML = `<img src="${face('surprised', who)}" alt="">`; el.style.width = el.style.height = '50px'; d = { pts: 1, friend: who }; }
      else { const g = pick(G.good); el.textContent = g.icon; d = { pts: g.pts }; }
      d.el = el; d.x = 10 + Math.random() * (W - 64); d.y = -50; d.v = (140 + Math.random() * 60) * speedUp * (H / 520);
      pf.appendChild(el); drops.push(d);
    }
    function loop(now) {
      if (!running) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now; elapsed += dt;
      const frozen = now < frozenUntil;
      if (!frozen) {
        if (keys.ArrowLeft) target -= 420 * dt;
        if (keys.ArrowRight) target += 420 * dt;
        target = Math.max(0, Math.min(W - 80, target));
        px += (target - px) * Math.min(1, dt * 14);
        place();
      }
      pl.classList.toggle('is-frozen', frozen);
      spawnIn -= dt;
      if (spawnIn <= 0) { spawn(); spawnIn = Math.max(.35, .85 - elapsed * .008); }
      const top = H * .98 - 80;
      for (let k = drops.length - 1; k >= 0; k--) {
        const d = drops[k]; d.y += d.v * dt;
        d.el.style.transform = `translate(${d.x}px,${d.y}px)`;
        const cx = d.x + 22, hitX = cx > px - 6 && cx < px + 86;
        if (d.y > top - 20 && d.y < top + 40 && hitX) { collide(d); d.el.remove(); drops.splice(k, 1); continue; }
        if (d.y > H) { if (d.friend) loseLife(T('哎呀，没接住！', '앗, 못 받았어!')); d.el.remove(); drops.splice(k, 1); }
      }
      hud();
      if (lives <= 0 || elapsed >= LIMIT) return end();
      raf = requestAnimationFrame(loop);
    }
    function collide(d) {
      if (d.bad === 'life') { loseLife(T('呜……吵架闪电！别紧张，深呼吸。', '으… 말다툼 번개! 긴장 마, 심호흡.')); return; }
      if (d.bad === 'freeze') {
        frozenUntil = performance.now() + 1500; sfx('bad');
        say(T('轰！……（石化中）', '쾅! …(굳는 중)'), 'surprised', 'shake'); pl.querySelector('img').src = face('surprised');
        setTimeout(() => { if (running) pl.querySelector('img').src = face('happy'); }, 1500);
        return;
      }
      score += d.pts; sfx('good');
      if (score % 5 === 0) say(pick(NG.lines.recorded), 'happy', 'bounce');
    }
    function loseLife(line) { lives--; sfx('bad'); say(line, 'sad', 'shake'); }
    function start() {
      drops = []; score = 0; lives = 3; elapsed = 0; spawnIn = .4; frozenUntil = 0;
      pf.querySelectorAll('.drop').forEach(x => x.remove());
      main.querySelector('#ov').hidden = true; measure(); hud();
      say(T('准备——开始！', '준비— 시작!'), 'happy', 'bounce');
      running = true; last = performance.now(); raf = requestAnimationFrame(loop);
    }
    function end() {
      running = false; cancelAnimationFrame(raf);
      const isBest = score > (data.best || 0); if (isBest) data.best = score; data.plays = (data.plays || 0) + 1; save(data);
      const ov = main.querySelector('#ov'); ov.hidden = false;
      ov.innerHTML = `<h2>⭐ ${score}</h2><p>${L(endLine(score, 25, 12))}</p>${isBest ? `<p>🏆 ${L(T('新纪录', '신기록'))}</p>` : `<p class="muted">${L(T('最佳', '최고'))} ${data.best}</p>`}
        <button class="btn btn--main btn--xl" id="go">${L(T('再来一次', '다시 하기'))}</button>`;
      say(endLine(score, 25, 12), endFace(score, 25, 12), 'jump'); if (score >= 25) NG.celebrate(); sfx('end');
    }
    function pause() {
      if (!running) return; running = false; cancelAnimationFrame(raf);
      const ov = main.querySelector('#ov'); ov.hidden = false;
      ov.innerHTML = `<h2>${L(T('暂停', '일시정지'))}</h2><button class="btn btn--main btn--xl" id="resume">${L(T('继续', '계속'))}</button>`;
    }
    function resume() { main.querySelector('#ov').hidden = true; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
    main.addEventListener('click', e => { if (e.target.closest('#go')) start(); else if (e.target.closest('#resume')) resume(); });
    function aim(e) { if (!running) return; const r = pf.getBoundingClientRect(); target = e.clientX - r.left - 40; }
    main.addEventListener('pointerdown', e => { if (e.target.closest('#pf') && !e.target.closest('.overlay')) { aim(e); pf.setPointerCapture && pf.setPointerCapture(e.pointerId); } });
    main.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') aim(e); });
    addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { keys[e.key] = true; e.preventDefault(); } });
    addEventListener('keyup', e => { keys[e.key] = false; });
    addEventListener('resize', () => { if (pf) { measure(); target = Math.min(target, W - 80); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    draw(); say(G.ready, 'happy', 'wave');
  }

  /* ===================================================== hop 焦虑跳一跳
     立体方块斜着排在淡蓝海面上，每块写着一件让人紧张的事（只用 chars.js 里 words 列的词）
     按住蓄力 → 松手起跳；落在下一块顶面上就算「跳过去了」，掉进海里本局结束 */
  function hop() {
    const words = G.words;
    const COLORS = [['#8FB7D6', '#6E98BA', '#5A84A7'], ['#F4D9A8', '#E3BF84', '#D2AA6C'], ['#F5B5A8', '#E39686', '#CF7F6F'], ['#BFE0C2', '#9CCB9F', '#84B888'], ['#D9CDEB', '#BFAFDB', '#A898C8']];
    const TAN = .55;                                  // 斜向的坡度（等距视角）
    const UX = 1 / Math.hypot(1, TAN), UY = TAN / Math.hypot(1, TAN);
    let cv, ctx, W, H, dpr, raf = 0, last = 0;
    let blocks, cur, cam, camTo, seal, score, combo, state, power, jump, splash, wi, ci;
    const img = {};
    ['happy', 'surprised', 'love', 'proud', 'sad'].forEach(f => { const i = new Image(); i.src = face(f); img[f] = i; });
    let sealFace = 'happy';
    const font = () => getComputedStyle(document.body).fontFamily;
    function draw() {
      main.innerHTML = `
        <div class="hud"><span>${L(T('得分', '점수'))} <b id="sc">0</b></span><span>${L(T('最佳', '최고'))} ${data.best || 0}</span></div>
        <div class="playfield" id="pf" style="background:#E4F4FB;aspect-ratio:3/4">
          <canvas id="cv" style="position:absolute;inset:0;width:100%;height:100%;touch-action:none"></canvas>
          <div class="overlay" id="ov" style="background:rgba(255,255,255,.25);-webkit-backdrop-filter:none;backdrop-filter:none;justify-content:flex-start;padding-top:10%">
            <h2 style="font-size:40px;letter-spacing:.06em;color:#2E3A44;font-weight:900;text-shadow:0 3px 0 #fff">${L(NG.appCfg.name)}</h2>
            <p style="margin:0;font-weight:700;color:#4D6876">${L(G.ready)}</p>
            <button class="btn btn--main btn--xl" id="go" style="margin-top:auto;margin-bottom:10%">${L(T('开始', '시작'))}</button></div>
        </div>
        <p class="muted center">${L(T('按住屏幕蓄力，松手起跳。落在方块正中间有加分！', '화면을 꾹 눌러 힘을 모으고, 떼면 점프! 블록 한가운데 착지하면 보너스!'))}</p>`;
      cv = main.querySelector('#cv'); ctx = cv.getContext('2d'); size();
    }
    function size() {
      const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr;
    }
    const rand = (a, b) => a + Math.random() * (b - a);
    function mk(prev, first) {
      const lvl = Math.min(score || 0, 30);
      const a = first ? 46 : Math.max(26, rand(38, 48) - lvl * .5);
      const w = words[wi++ % words.length];
      const col = COLORS[ci++ % COLORS.length];
      if (!prev) return { x: 0, y: 0, a, h: 40, word: null, col, dir: 1, done: true };
      const dir = Math.random() < .5 ? 1 : -1;
      const d = rand(118, 160) + lvl * 2;
      return { x: prev.x + dir * d * UX, y: prev.y - d * UY, a, h: rand(32, 46), word: { zh: w[0], ko: w[1], icon: w[2] }, col, dir, done: false };
    }
    function reset() {
      score = 0; combo = 0; wi = Math.floor(Math.random() * words.length); ci = 0;
      blocks = [mk(null, true)]; blocks.push(mk(blocks[0])); blocks.push(mk(blocks[1]));
      cur = 0; camTo = focus(); cam = { ...camTo };
      seal = { x: 0, y: 0, sq: 0, z: 0 };
      state = 'idle'; power = 0; splash = null; sealFace = 'happy';
      const sc = main.querySelector('#sc'); if (sc) sc.textContent = 0;
    }
    /* 镜头对准「当前方块和下一块的中间」，两块都在画面里 */
    function focus() { const p = blocks[cur], n = blocks[cur + 1]; return { x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 }; }
    /* 世界坐标 → 屏幕 */
    const sx = x => x - cam.x + W * .5;
    const sy = y => y - cam.y + H * .55;
    /* —— 背景：淡蓝波浪海面 —— */
    function sea(t) {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#F1FAFE'); g.addColorStop(.35, '#DDF1FA'); g.addColorStop(1, '#BFE3F3');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
      const off = ((cam.y % 34) + 34) % 34;
      for (let y = -34 + off, k = 0; y < H + 34; y += 34, k++) {
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 10) {
          const yy = y + Math.sin(x / 26 + t * 1.4 + k) * 4;
          x === -20 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }
    /* —— 立体方块（等距视角：顶面菱形 + 左面 + 右面） —— */
    function block(p, isNext) {
      const cx = sx(p.x), cy = sy(p.y), a = p.a, b = a * TAN, h = p.h;
      if (cx < -a * 2 || cx > W + a * 2 || cy - b > H + 20 || cy + h < -40) return;
      ctx.fillStyle = 'rgba(60,110,140,.16)';                                      // 影子
      ctx.beginPath(); ctx.ellipse(cx + a * .35, cy + h + b * .6, a * 1.15, b * .9, 0, 0, Math.PI * 2); ctx.fill();
      const [top, left, right] = p.done && p.word ? ['#EFE9E1', '#DCD3C7', '#CFC5B8'] : p.col;
      ctx.fillStyle = left; ctx.beginPath(); ctx.moveTo(cx - a, cy); ctx.lineTo(cx, cy + b); ctx.lineTo(cx, cy + b + h); ctx.lineTo(cx - a, cy + h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = right; ctx.beginPath(); ctx.moveTo(cx, cy + b); ctx.lineTo(cx + a, cy); ctx.lineTo(cx + a, cy + h); ctx.lineTo(cx, cy + b + h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(cx, cy - b); ctx.lineTo(cx + a, cy); ctx.lineTo(cx, cy + b); ctx.lineTo(cx - a, cy); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      if (!p.word) return;
      // 正面（左面）贴图标，右面写字，都按面的斜度倾斜
      ctx.save(); ctx.translate(cx - a / 2, cy + b / 2 + h / 2); ctx.transform(1, TAN, 0, 1, 0, 0);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.min(28, a * .62)}px sans-serif`;
      ctx.globalAlpha = p.done ? .45 : 1; ctx.fillText(p.word.icon, 0, 0); ctx.restore();
      ctx.save(); ctx.translate(cx + a / 2, cy + b / 2 + h / 2); ctx.transform(1, -TAN, 0, 1, 0, 0);
      const label = t(p.word);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.min(16, (a * .95) / Math.max(1.6, label.length * .62))}px ${font()}`;
      ctx.fillStyle = p.done ? 'rgba(90,80,70,.45)' : '#fff'; ctx.fillText(label, 0, 0);
      if (p.done) { const tw = ctx.measureText(label).width; ctx.strokeStyle = 'rgba(90,80,70,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-tw / 2 - 2, 0); ctx.lineTo(tw / 2 + 2, 0); ctx.stroke(); }
      ctx.restore();
      if (isNext && state !== 'fall') {                                             // 「(跳!)」小提示
        ctx.save(); ctx.font = `600 14px ${font()}`; ctx.fillStyle = 'rgba(46,58,68,.55)'; ctx.textAlign = p.dir > 0 ? 'left' : 'right';
        ctx.fillText(t(T('(跳!)', '(점프!)')), cx + p.dir * (a + 8), cy - b - 6); ctx.restore();
      }
    }
    function drawSeal() {
      const im = img[sealFace]; if (!(im && im.complete && im.naturalWidth)) return;
      const s = 58, h = s * (1 - seal.sq * .28), w = s * (1 + seal.sq * .12) * im.naturalWidth / im.naturalHeight;
      const x = sx(seal.x), y = sy(seal.y) - seal.z;
      ctx.save(); if (seal.flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      ctx.drawImage(im, x - w / 2, y - h, w, h); ctx.restore();
      if (state === 'charge') {
        ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(x - 26, y - s - 14, 52, 6);
        ctx.fillStyle = c.deep; ctx.fillRect(x - 26, y - s - 14, 52 * power, 6);
      }
    }
    function render(tt) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sea(tt);
      if (splash) { const k = splash.k; ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(sx(splash.x), sy(splash.y), 8 + k * 36, 3 + k * 12, 0, 0, Math.PI * 2); ctx.stroke(); }
      const order = blocks.map((p, i) => [p, i]).sort((m, n) => m[0].y - n[0].y);
      const standOn = state === 'air' || state === 'fall' ? -1 : cur;
      order.forEach(([p, i]) => { block(p, i === cur + 1); if (i === standOn) drawSeal(); });
      if (standOn < 0) drawSeal();
    }
    /* —— 逻辑 —— */
    function onTop(p, x, y) { const b = p.a * TAN; return Math.abs(x - p.x) / p.a + Math.abs(y - p.y) / b <= 1; }
    function loop(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now; const tt = now / 1000;
      if (state === 'charge') { power = Math.min(1, power + dt / 1.2); seal.sq = power; }
      if (state === 'air') {
        jump.k = Math.min(1, jump.k + dt / jump.T);
        seal.x = jump.x0 + jump.dx * jump.k; seal.y = jump.y0 + jump.dy * jump.k;
        seal.z = 4 * jump.hgt * jump.k * (1 - jump.k);
        if (jump.k >= 1) land();
      }
      if (state === 'fall') {
        seal.z -= 300 * dt;
        if (seal.z < -40 && !splash) { splash = { x: seal.x, y: seal.y, k: 0 }; sfx('bad'); }
        if (splash) { splash.k = Math.min(1, splash.k + dt * 1.6); if (splash.k >= 1) return end(tt); }
      }
      if (state === 'idle' && seal.sq > 0) seal.sq = Math.max(0, seal.sq - dt * 6);
      cam.x += (camTo.x - cam.x) * Math.min(1, dt * 5); cam.y += (camTo.y - cam.y) * Math.min(1, dt * 5);
      render(tt);
      raf = requestAnimationFrame(loop);
    }
    NG._hopNext = () => { const n = blocks[cur + 1]; return Math.hypot(n.x - seal.x, n.y - seal.y); };
    function press() { if (state !== 'idle') return; state = 'charge'; power = 0; sealFace = 'surprised'; }
    function release() {
      if (state !== 'charge') return;
      const nx = blocks[cur + 1], dir = nx.dir;
      const d = 14 + power * 250;
      jump = { x0: seal.x, y0: seal.y, dx: dir * d * UX, dy: -d * UY, hgt: 40 + power * 60, k: 0, T: .42 + power * .22 };
      seal.flip = dir < 0;
      state = 'air'; seal.sq = 0; sealFace = 'love'; sfx('tap');
    }
    function land() {
      seal.z = 0;
      const hit = blocks.findIndex((p, i) => i >= cur && onTop(p, seal.x, seal.y));
      if (hit < 0) { state = 'fall'; sealFace = 'sad'; say(pick(G.fall), 'sad', 'shake'); return; }
      state = 'idle'; sealFace = 'happy';
      if (hit === cur) return;
      const p = blocks[hit];
      const perfect = Math.abs(seal.x - p.x) / p.a + Math.abs(seal.y - p.y) / (p.a * TAN) < .3;
      combo = perfect ? combo + 1 : 0;
      score += perfect ? 1 + combo : 1;
      main.querySelector('#sc').textContent = score;
      p.done = true; cur = hit;
      while (blocks.length < cur + 3) blocks.push(mk(blocks[blocks.length - 1]));
      if (blocks.length > 8) { blocks.splice(0, blocks.length - 8); cur = blocks.indexOf(p); }
      camTo = focus();
      sfx(perfect ? 'done' : 'good'); sealFace = perfect ? 'proud' : 'happy';
      say(NG.fill(pick(perfect ? G.perfect : G.over), { w: { zh: p.word.zh, ko: p.word.ko } }), perfect ? 'proud' : 'happy', perfect ? 'jump' : 'bounce');
      if (perfect) NG.celebrate();
    }
    function end(tt) {
      state = 'over'; render(tt); cancelAnimationFrame(raf);
      const isBest = score > (data.best || 0); if (isBest) data.best = score; data.plays = (data.plays || 0) + 1; save(data);
      const ov = main.querySelector('#ov'); ov.hidden = false; ov.style.justifyContent = 'center'; ov.style.background = 'rgba(255,255,255,.85)'; ov.style.paddingTop = '20px';
      ov.innerHTML = `<h2>${L(T(`得分 ${score}`, `점수 ${score}`))}</h2><p>${L(endLine(score, 15, 6))}</p>${isBest ? `<p>🏆 ${L(T('新纪录', '신기록'))}</p>` : `<p class="muted">${L(T('最佳', '최고'))} ${data.best || 0}</p>`}
        <button class="btn btn--main btn--xl" id="go">${L(T('再跳一次', '다시 점프'))}</button>`;
      say(endLine(score, 15, 6), endFace(score, 15, 6), 'jump'); sfx('end');
    }
    function start() {
      main.querySelector('#ov').hidden = true; size(); reset();
      say(T('别紧张啦～一块一块跳过去就好 ☁️', '긴장하지 마~ 하나씩 뛰어넘으면 돼 ☁️'), 'happy', 'bounce');
      cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
    }
    main.addEventListener('click', e => { if (e.target.closest('#go')) start(); });
    main.addEventListener('pointerdown', e => { if (e.target.closest('#cv')) { e.preventDefault(); press(); } });
    addEventListener('pointerup', release); addEventListener('pointercancel', release);
    addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); press(); } });
    addEventListener('keyup', e => { if (e.code === 'Space') release(); });
    addEventListener('resize', () => { if (cv) size(); });
    draw(); reset();
    // 封面：海面 + 三块方块 + 奶海豹，盖着标题
    (function cover(now) { if (state !== 'idle' || !main.querySelector('#ov') || main.querySelector('#ov').hidden) return; render(now / 1000); requestAnimationFrame(cover); })(0);
    say(G.ready, 'happy', 'wave');
  }

  /* ===================================================== ice 冰面跳一跳（陈舒新）
     六边形冰面，点相邻的冰块跳过去；离开的冰块会融化消失。把冰块全部踩完就过关。
     每关都先随机走出一条「能踩完」的路线再生成冰面，所以一定有解。 */
  function ice() {
    const S = 30, SQ3 = Math.sqrt(3);
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
    const key = (q, r) => q + ',' + r;
    const px = (q, r) => [S * SQ3 * (q + r / 2), S * 1.5 * r];
    let level = data.level || 1, tiles, path, cur, hist, busy = false, svg, pen;
    function gen(len, R) {
      const inR = (q, r) => Math.abs(q) <= R && Math.abs(r) <= R && Math.abs(q + r) <= R;
      const cells = []; for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (inR(q, r)) cells.push([q, r]);
      let best = [];
      for (let tr = 0; tr < 800; tr++) {
        const st = cells[Math.floor(Math.random() * cells.length)], seen = new Set([key(...st)]), p = [st];
        while (p.length < len) {
          const [q, r] = p[p.length - 1];
          const nb = DIRS.map(([a, b]) => [q + a, r + b]).filter(([a, b]) => inR(a, b) && !seen.has(key(a, b)));
          if (!nb.length) break;
          const onward = c => DIRS.filter(([a, b]) => inR(c[0] + a, c[1] + b) && !seen.has(key(c[0] + a, c[1] + b))).length;
          nb.sort((x, y) => onward(x) - onward(y));
          const nx = Math.random() < .65 ? nb[0] : nb[Math.floor(Math.random() * nb.length)];
          seen.add(key(...nx)); p.push(nx);
        }
        if (p.length > best.length) best = p;
        if (p.length >= len) break;
      }
      return best;
    }
    function build() {
      const len = Math.min(7 + level * 2, 30), R = len <= 12 ? 2 : 3;
      path = gen(len, R);
      tiles = new Map(path.map(([q, r]) => [key(q, r), { q, r, alive: true }]));
      cur = key(...path[0]); hist = [cur]; busy = false;
      const pts = path.map(([q, r]) => px(q, r));
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), m = S * 1.4;
      const vb = [Math.min(...xs) - m, Math.min(...ys) - m * 1.6, Math.max(...xs) - Math.min(...xs) + m * 2, Math.max(...ys) - Math.min(...ys) + m * 2.6];
      const hex = (x, y) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 180 * (60 * i - 30); return `${(x + (S - 2) * Math.cos(a)).toFixed(1)},${(y + (S - 2) * Math.sin(a)).toFixed(1)}`; }).join(' ');
      main.innerHTML = `
        <div class="hud"><span>${L(T(`第 ${level} 关`, `${level}단계`))}</span><span>${L(T('剩', '남은 얼음'))} <b id="left"></b></span><span>${L(T('最佳', '최고'))} ${data.best ? L(T(`第 ${data.best} 关`, `${data.best}단계`)) : '—'}</span></div>
        <div class="playfield" style="aspect-ratio:1;background:linear-gradient(180deg,#2F6EA8,#1F4F86)">
          <svg id="ice" viewBox="${vb.map(v => v.toFixed(1)).join(' ')}" style="position:absolute;inset:4%;width:92%;height:92%;overflow:visible">
            <defs><linearGradient id="ig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#CFE9F7"/></linearGradient></defs>
            ${path.map(([q, r]) => { const [x, y] = px(q, r); return `<g class="tile" data-k="${key(q, r)}"><polygon points="${hex(x, y + 5)}" fill="#7FB6D9"/><polygon class="top" points="${hex(x, y)}" fill="url(#ig)" stroke="#fff" stroke-width="2"/></g>`; }).join('')}
            <image id="pen" href="${face('happy')}" width="${S * 1.9}" height="${S * 1.9}"/>
          </svg>
          <div class="overlay" id="ov" hidden></div>
        </div>
        <div class="row"><button class="btn grow" id="hint">💡 ${L(T('提示', '힌트'))}</button><button class="btn grow" id="retry">↺ ${L(T('重来本关', '다시 하기'))}</button></div>`;
      svg = main.querySelector('#ice'); pen = main.querySelector('#pen');
      place(cur); paint();
    }
    function place(k, lift = 0) { const t = tiles.get(k), [x, y] = px(t.q, t.r); pen.setAttribute('x', (x - S * .95).toFixed(1)); pen.setAttribute('y', (y - S * 1.75 - lift).toFixed(1)); }
    const nbrs = k => { const t = tiles.get(k); return DIRS.map(([a, b]) => key(t.q + a, t.r + b)).filter(n => tiles.has(n) && tiles.get(n).alive); };
    function paint(hintK) {
      const nb = new Set(nbrs(cur));
      svg.querySelectorAll('.tile').forEach(g => {
        const k = g.dataset.k, t = tiles.get(k);
        g.classList.toggle('next', t.alive && nb.has(k)); g.classList.toggle('hint', k === hintK);
        g.classList.toggle('gone', !t.alive);
      });
      main.querySelector('#left').textContent = [...tiles.values()].filter(t => t.alive).length - 1;
    }
    function hop(to) {
      if (busy) return; busy = true; sfx('tap');
      const from = cur, a = tiles.get(from), b = tiles.get(to), [x0, y0] = px(a.q, a.r), [x1, y1] = px(b.q, b.r);
      pen.setAttribute('href', face('love'));
      const t0 = performance.now(), T = 280;
      (function step(now) {
        const k = Math.min(1, (now - t0) / T), lift = Math.sin(k * Math.PI) * S * 1.1;
        pen.setAttribute('x', (x0 + (x1 - x0) * k - S * .95).toFixed(1)); pen.setAttribute('y', (y0 + (y1 - y0) * k - S * 1.75 - lift).toFixed(1));
        if (k < 1) return requestAnimationFrame(step);
        a.alive = false; cur = to; hist.push(to); busy = false; pen.setAttribute('href', face('happy')); paint(); after();
      })(t0);
    }
    function after() {
      const left = [...tiles.values()].filter(t => t.alive).length - 1;
      if (left === 0) {
        data.best = Math.max(data.best || 0, level); data.level = level + 1; save(data);
        react('done', { line: pick(G.win) }); NG.celebrate(); sfx('end');
        overlay(`<h2>${L(T(`第 ${level} 关完成！`, `${level}단계 완료!`))}</h2><p>${L(pick(G.win))}</p><button class="btn btn--main btn--xl" id="next">${L(T('下一关', '다음 단계'))} ›</button>`);
      } else if (!nbrs(cur).length) {
        say(pick(G.stuck), 'sad', 'shake'); sfx('bad');
        overlay(`<h2>${L(T(`还剩 ${left} 块`, `${left}개 남았어`))}</h2><p>${L(pick(G.stuck))}</p><button class="btn btn--main btn--xl" id="retry2">↺ ${L(T('重来本关', '다시 하기'))}</button>`);
      } else if (Math.random() < .35) say(pick(G.step), 'happy', 'bounce');
    }
    function overlay(html) { const ov = main.querySelector('#ov'); ov.innerHTML = html; ov.hidden = false; }
    main.addEventListener('click', e => {
      if (e.target.closest('#next')) { level++; build(); say(T(`第 ${level} 关，冰面更大了 ⏰`, `${level}단계, 빙판이 더 넓어졌어 ⏰`), 'happy', 'wave'); return; }
      if (e.target.closest('#retry') || e.target.closest('#retry2')) {     // 重来：同一张冰面，回到起点
        tiles.forEach(t => { t.alive = true; }); cur = key(...path[0]); hist = [cur]; main.querySelector('#ov').hidden = true; place(cur); paint();
        say(T('重新规划一次。', '다시 계획하자.'), 'happy'); return;
      }
      if (e.target.closest('#hint')) {
        const ok = hist.every((k, i) => k === key(...path[i]));
        if (ok && hist.length < path.length) { const nk = key(...path[hist.length]); paint(nk); say(pick(G.hint), 'proud'); }
        else say(pick(G.nohint), 'surprised');
        return;
      }
      const g = e.target.closest('.tile'); if (!g || busy) return;
      const k = g.dataset.k;
      if (nbrs(cur).includes(k)) hop(k); else if (k !== cur && tiles.get(k).alive) say(T('只能跳到旁边亮着的冰块哦', '옆에 빛나는 얼음으로만 뛸 수 있어'), 'surprised');
    });
    const st = document.createElement('style');
    st.textContent = `#ice .tile{cursor:pointer;transition:opacity .45s,transform .45s;transform-box:fill-box;transform-origin:center}
      #ice .tile.next .top{stroke:#FFD86B;stroke-width:4}
      #ice .tile.hint .top{fill:#FFF3C4;stroke:#F5A623;stroke-width:5}
      #ice .tile.gone{opacity:0;transform:scale(.6);pointer-events:none}`;
    document.head.appendChild(st);
    build(); say(G.ready, 'happy', 'wave');
  }

  /* ===================================================== snake 小熊猫吃苹果（陶朝伟）
     贪吃蛇：蛇头是奶小熊猫，身体是一串角色配色的圆球，吃苹果变长；撞墙或撞到自己结束 */
  function snake() {
    const COLS = 15, ROWS = 18;
    const pal = (c.palette || [c.tint, c.deep]).slice(1, 4);
    let cv, ctx, W, H, cell, dpr, timer = 0, raf = 0;
    let body, dir, nextDir, apple, score, state = 'ready', eatFace = 0, speed;
    const head = {};
    ['happy', 'love', 'sad', 'surprised'].forEach(f => { const i = new Image(); i.src = face(f); head[f] = i; });
    function draw() {
      main.innerHTML = `
        <div class="hud"><span>🍎 <b id="sc">0</b></span><span>${L(T('最佳', '최고'))} ${data.best || 0}</span></div>
        <div class="playfield" id="pf" style="aspect-ratio:${COLS}/${ROWS};max-height:none;width:min(100%, calc(48vh * ${COLS} / ${ROWS}));margin:0 auto;background:#F3F9EC">
          <canvas id="cv" style="position:absolute;inset:0;width:100%;height:100%;touch-action:none"></canvas>
          <div class="overlay" id="ov"><h2>${L(NG.appCfg.name)}</h2><p>${L(G.ready)}</p>
            <button class="btn btn--main btn--xl" id="go">${L(T('开始', '시작'))}</button></div>
        </div>
        <div class="pad" aria-label="方向 / 방향">
          <button data-d="-1,0" aria-label="左 / 왼쪽">◀</button><button data-d="0,-1" aria-label="上 / 위">▲</button>
          <button data-d="0,1" aria-label="下 / 아래">▼</button><button data-d="1,0" aria-label="右 / 오른쪽">▶</button>
        </div>`;
      cv = main.querySelector('#cv'); ctx = cv.getContext('2d'); size();
    }
    function size() { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cell = W / COLS; cv.width = W * dpr; cv.height = H * dpr; }
    function placeApple() {
      const free = []; for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (!body.some(b => b.x === x && b.y === y)) free.push({ x, y });
      apple = free[Math.floor(Math.random() * free.length)];
    }
    function reset() {
      const y = Math.floor(ROWS / 2); body = [{ x: 5, y }, { x: 4, y }, { x: 3, y }];
      dir = { x: 1, y: 0 }; nextDir = dir; score = 0; speed = 190; eatFace = 0; placeApple();
      main.querySelector('#sc').textContent = 0;
    }
    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) { ctx.fillStyle = (x + y) % 2 ? '#EAF4DF' : '#F3F9EC'; ctx.fillRect(x * cell, y * cell, cell, cell); }
      if (apple) { ctx.font = `${cell * .9}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🍎', (apple.x + .5) * cell, (apple.y + .55) * cell); }
      for (let i = body.length - 1; i >= 1; i--) {                         // 身体：一串小球，越往后越小
        const b = body[i], r = cell * (.46 - Math.min(.16, i * .008)), cx = (b.x + .5) * cell, cy = (b.y + .5) * cell;
        const g = ctx.createRadialGradient(cx - r * .35, cy - r * .35, r * .1, cx, cy, r);
        g.addColorStop(0, '#fff'); g.addColorStop(.35, pal[i % pal.length]); g.addColorStop(1, pal[(i + 1) % pal.length]);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(104,39,33,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      const h = body[0], im = head[state === 'over' ? 'sad' : eatFace > 0 ? 'love' : 'happy'];
      if (im.complete && im.naturalWidth) {
        const s = cell * 1.75, w = s * im.naturalWidth / im.naturalHeight, cx = (h.x + .5) * cell, cy = (h.y + .5) * cell;
        ctx.save(); ctx.translate(cx, cy); if (dir.x < 0) ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, -s * .6, w, s); ctx.restore();
      }
    }
    function step() {
      dir = nextDir;
      const h = { x: body[0].x + dir.x, y: body[0].y + dir.y };
      const hitWall = h.x < 0 || h.y < 0 || h.x >= COLS || h.y >= ROWS;
      const grow = apple && h.x === apple.x && h.y === apple.y;
      const hitSelf = body.slice(0, grow ? body.length : body.length - 1).some(b => b.x === h.x && b.y === h.y);
      if (hitWall || hitSelf) return end();
      body.unshift(h);
      if (grow) {
        score++; main.querySelector('#sc').textContent = score; eatFace = 4; sfx('good');
        if (score % 3 === 1) say(pick(G.eat), 'love', 'bounce');
        if (score % 5 === 0) { speed = Math.max(85, speed - 15); NG.celebrate(); }
        placeApple();
      } else body.pop();
      if (eatFace > 0) eatFace--;
      render();
      timer = setTimeout(step, speed);
    }
    NG._snake = () => ({ head: body[0], apple, dir, state, score });
    function turn(x, y) { if (state !== 'play') return; if (x === -dir.x && y === -dir.y) return; nextDir = { x, y }; }
    function start() { main.querySelector('#ov').hidden = true; size(); reset(); state = 'play'; render(); say(T('出发！去找苹果 🍎', '출발! 사과 찾으러 🍎'), 'happy', 'bounce'); clearTimeout(timer); timer = setTimeout(step, 400); }
    function end() {
      state = 'over'; clearTimeout(timer); render(); sfx('bad');
      const isBest = score > (data.best || 0); if (isBest) data.best = score; data.plays = (data.plays || 0) + 1; save(data);
      say(pick(G.crash), 'sad', 'shake');
      setTimeout(() => {
        const ov = main.querySelector('#ov'); ov.hidden = false;
        ov.innerHTML = `<h2>🍎 ${score}</h2><p>${L(endLine(score, 20, 8))}</p>${isBest && score ? `<p>🏆 ${L(T('新纪录', '신기록'))}</p>` : `<p class="muted">${L(T('最佳', '최고'))} ${data.best || 0}</p>`}
          <button class="btn btn--main btn--xl" id="go">${L(T('再玩一次', '다시 하기'))}</button>`;
        say(endLine(score, 20, 8), endFace(score, 20, 8), 'jump'); sfx('end');
      }, 700);
    }
    function pause() { if (state !== 'play') return; state = 'paused'; clearTimeout(timer); const ov = main.querySelector('#ov'); ov.hidden = false; ov.innerHTML = `<h2>${L(T('暂停', '일시정지'))}</h2><button class="btn btn--main btn--xl" id="resume">${L(T('继续', '계속'))}</button>`; }
    main.addEventListener('click', e => {
      if (e.target.closest('#go')) return start();
      if (e.target.closest('#resume')) { main.querySelector('#ov').hidden = true; state = 'play'; timer = setTimeout(step, 300); return; }
      const d = e.target.closest('[data-d]'); if (d) { const [x, y] = d.dataset.d.split(',').map(Number); turn(x, y); }
    });
    let sx0 = null, sy0 = null;
    main.addEventListener('pointerdown', e => { if (e.target.closest('#cv')) { sx0 = e.clientX; sy0 = e.clientY; } });
    addEventListener('pointerup', e => {
      if (sx0 == null) return; const dx = e.clientX - sx0, dy = e.clientY - sy0; sx0 = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx), 0) : turn(0, Math.sign(dy));
    });
    addEventListener('keydown', e => {
      const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }[e.key];
      if (m) { e.preventDefault(); turn(...m); }
    });
    addEventListener('resize', () => { if (cv) { size(); render(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    const st = document.createElement('style');
    st.textContent = `.pad{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:360px;margin:0 auto;width:100%}
      .pad button{min-height:52px;border-radius:16px;background:var(--card);box-shadow:0 2px 8px rgba(0,0,0,.08);font-size:20px;color: var(--deep-fg)}
      .pad button:active{transform:scale(.94);background:var(--tint)}`;
    document.head.appendChild(st);
    draw(); reset(); render(); say(G.ready, 'happy', 'wave');
  }

  /* ===================================================== cups 三杯猜球（王泓森的想法）
     专注力训练：红色珠子放进一只杯子 → 杯子交换位置 → 点出珠子在哪只杯。
     答对进下一关（换得更多、更快）；答错本局结束。按天记录「专注力训练 DAY n」。 */
  function cups() {
    const SLOT = [.2, .5, .8];
    let order, ballCup, level, busy, cupEls, ballEl, stageEl;
    data.days = data.days || [];
    const dayNo = () => data.days.length + (data.days.includes(dayKey()) ? 0 : 1);
    function draw() {
      main.innerHTML = `
        <div class="hud"><span>${L(T(`专注力训练 DAY ${dayNo()}`, `집중력 훈련 DAY ${dayNo()}`))}</span><span id="best"></span></div>
        <div class="playfield" id="cupStage" style="aspect-ratio:4/3;background:radial-gradient(ellipse at 50% 85%,#F7E6D2 0 35%,transparent 36%),linear-gradient(180deg,#FFF6EC,#F6E0C8)">
          <div class="cup-q" id="q"></div>
          <div class="ball" id="ball"></div>
          ${[0, 1, 2].map(i => `<button class="cup" data-cup="${i}" aria-label="cup"><span class="cup__body"></span></button>`).join('')}
          <div class="cup-nums">${[1, 2, 3].map(n => `<span>${n}</span>`).join('')}</div>
          <div class="overlay" id="ov"><h2>${L(NG.appCfg.name)}</h2><p>${L(G.ready)}</p><button class="btn btn--main btn--xl" id="go">${L(T('开始训练', '훈련 시작'))}</button></div>
        </div>
        <p class="muted center" id="lv"></p>`;
      stageEl = main.querySelector('#cupStage'); ballEl = main.querySelector('#ball'); showBest();
      cupEls = [...main.querySelectorAll('.cup')];
    }
    function showBest() { main.querySelector('#best').innerHTML = `${L(T('最佳', '최고'))} ${data.best ? L(T(`第 ${data.best} 关`, `${data.best}단계`)) : '—'}`; }
    function place(cup, x, lift = 0, y = 0) { cupEls[cup].style.left = (x * 100) + '%'; cupEls[cup].style.transform = `translate(-50%, ${-lift - y}px)`; }
    function layout() { order.forEach((cup, slot) => place(cup, SLOT[slot])); }
    const wait = ms => new Promise(r => setTimeout(r, ms));
    function anim(T, fn) { return new Promise(res => { const t0 = performance.now(); (function f(now) { const k = Math.min(1, (now - t0) / T); fn(k); if (k < 1) requestAnimationFrame(f); else res(); })(t0); }); }
    async function lift(cup, show) {
      const slot = order.indexOf(cup);
      if (show && cup === ballCup) { ballEl.style.left = (SLOT[slot] * 100) + '%'; ballEl.style.opacity = 1; }
      await anim(260, k => place(cup, SLOT[slot], k * 70));
      await wait(show ? 650 : 300);
      await anim(260, k => place(cup, SLOT[slot], (1 - k) * 70));
      ballEl.style.opacity = 0;
    }
    async function swap(a, b, T) {                                   // 交换两个位置上的杯子：一个从上面绕，一个从下面绕
      const ca = order[a], cb = order[b], xa = SLOT[a], xb = SLOT[b], h = 34 + Math.abs(a - b) * 10;
      await anim(T, k => { const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, s = Math.sin(Math.PI * k) * h;
        place(ca, xa + (xb - xa) * e, 0, s); place(cb, xb + (xa - xb) * e, 0, -s * .6); });
      order[a] = cb; order[b] = ca;
    }
    function q(text) { main.querySelector('#q').innerHTML = text ? L(text) : ''; }
    async function round() {
      busy = true; cupEls.forEach(el => el.classList.remove('pick', 'good', 'bad'));
      const swaps = 3 + level * 2, T = Math.max(170, 520 - level * 45);
      main.querySelector('#lv').innerHTML = L(T_(`第 ${level} 关 · 交换 ${swaps} 次`, `${level}단계 · ${swaps}번 섞기`));
      ballCup = Math.floor(Math.random() * 3);
      q(pick(G.watch)); say(pick(G.watch), 'surprised');
      await lift(ballCup, true); await wait(250); q(null);
      for (let i = 0; i < swaps; i++) {
        const a = Math.floor(Math.random() * 3); let b = Math.floor(Math.random() * 2); if (b >= a) b++;
        sfx('tap'); await swap(Math.min(a, b), Math.max(a, b), T);
      }
      q(pick(G.ask)); say(pick(G.ask), 'happy'); busy = false; stageEl.classList.add('asking');
    }
    const T_ = (zh, ko) => [zh, ko];
    async function guess(cup) {
      if (busy) return; busy = true; stageEl.classList.remove('asking'); q(null);
      const ok = cup === ballCup;
      cupEls[cup].classList.add(ok ? 'good' : 'bad');
      if (!ok) cupEls[ballCup].classList.add('pick');
      await lift(ballCup, true);
      if (ok) {
        sfx('good'); level++; say(pick(G.right), 'proud', 'jump'); NG.celebrate();
        if (level - 1 > (data.best || 0)) { data.best = level - 1; save(data); showBest(); }
        await wait(500); round();
      } else {
        sfx('bad'); say(pick(G.wrong), 'sad', 'shake');
        const sc = level - 1; if (!data.days.includes(dayKey())) data.days.push(dayKey()); data.last = dayKey(); save(data);
        await wait(700);
        const ov = main.querySelector('#ov'); ov.hidden = false;
        ov.innerHTML = `<h2>${L(T_(`过了 ${sc} 关`, `${sc}단계 통과`))}</h2><p>${L(endLine(sc, 6, 3))}</p><p class="muted">${L(T_(`今天是专注力训练 DAY ${data.days.length}`, `오늘은 집중력 훈련 DAY ${data.days.length}`))}</p>
          <button class="btn btn--main btn--xl" id="go">${L(T_('再练一次', '한 번 더'))}</button>`;
        say(endLine(sc, 6, 3), endFace(sc, 6, 3), 'bounce'); sfx('end');
      }
    }
    function start() { main.querySelector('#ov').hidden = true; level = 1; order = [0, 1, 2]; layout(); round(); }
    main.addEventListener('click', e => {
      if (e.target.closest('#go')) return start();
      const c = e.target.closest('[data-cup]'); if (c && !busy && stageEl.classList.contains('asking')) guess(+c.dataset.cup);
    });
    const st = document.createElement('style');
    st.textContent = `
      .cup{position:absolute;bottom:20%;width:24%;aspect-ratio:1/1.05;padding:0;border:0;background:none;will-change:left,transform}
      .cup__body{position:absolute;inset:0;border-radius:20% 20% 8% 8%/26% 26% 8% 8%;clip-path:polygon(16% 0,84% 0,100% 100%,0 100%);
        background:linear-gradient(90deg,#9AA3AD,#D7DCE1 38%,#BCC3CB 62%,#8D96A0);box-shadow:inset 0 -10px 0 rgba(0,0,0,.08)}
      .cup__body::before{content:"";position:absolute;left:16%;right:16%;top:-4%;height:16%;border-radius:50%;background:#C9CED4;box-shadow:inset 0 2px 0 rgba(255,255,255,.6)}
      .cup::after{content:"";position:absolute;left:4%;right:4%;bottom:-6%;height:10%;border-radius:50%;background:rgba(80,60,40,.14);z-index:-1}
      .asking .cup{cursor:pointer}.asking .cup:hover .cup__body{filter:brightness(1.06)}
      .cup.good .cup__body{background:linear-gradient(90deg,#7DBE8C,#C9EBCF 40%,#A8DAB2 62%,#6FAE7E)}
      .cup.bad .cup__body{background:linear-gradient(90deg,#C99090,#F0CFCF 40%,#E2B2B2 62%,#B88080)}
      .ball{position:absolute;bottom:21%;width:9%;aspect-ratio:1;border-radius:50%;transform:translateX(-50%);opacity:0;transition:opacity .15s;
        background:radial-gradient(circle at 35% 30%,#fff 0 12%,#FF6B5E 22%,#D62F2F 70%,#A31F1F);box-shadow:0 0 14px rgba(255,90,80,.55)}
      .cup-nums{position:absolute;left:0;right:0;bottom:6%;display:flex;justify-content:space-around;padding:0 8%;font-weight:800;color: var(--deep-fg);opacity:.7}
      .cup-q{position:absolute;top:8%;left:0;right:0;text-align:center;font-weight:800;font-size:20px;color: var(--deep-fg)}`;
    document.head.appendChild(st);
    draw(); order = [0, 1, 2]; layout(); say(G.ready, 'happy', 'wave');
    NG._cups = () => ({ ballCup, busy, order: [...order] });
  }

  /* ===================================================== slope 奶油雪坡（原创无尽滑行）
     奶兔坐着爱心抱枕雪橇往下滑：点一下跳，空中按住后空翻，落地要和坡面平行。
     画面全部用代码画：天色从黄昏 → 深夜 → 黎明循环，远山 / 小松树分层视差，配色取自奶兔色卡。 */
  function slope() {
    const PAL = c.palette || ['#FEFDEB', '#F8D4CB', '#F3C4BE', '#C4A29D', '#7E4044'];
    const SKY = [   // [时刻, 天顶, 地平线, 太阳/月亮]
      [0, '#F7B9B4', '#FFE6CF', '#FFF4DC'],      // 黄昏
      [.33, '#2A2547', '#7B5C86', '#FFF1D6'],    // 深夜
      [.66, '#B9C7EA', '#FBD9D1', '#FFF7E6'],    // 黎明
      [1, '#F7B9B4', '#FFE6CF', '#FFF4DC']
    ];
    const CYCLE = 95;   // 一整轮天色（秒）
    let cv, ctx, W, H, dpr, raf = 0, last = 0, state = 'ready';
    let P, camX, camY, rocks, hearts, flakes, stars, trail, terr, t, dist, nHeart, flips, combo, holding, lastPhase, lives = 3, safeT = 0;
    const img = {}; ['happy', 'love', 'surprised', 'sad', 'proud'].forEach(f => { const i = new Image(); i.src = face(f); img[f] = i; });
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const mix = (a, b2, k) => { const A = hex(a), B2 = hex(b2); return `rgb(${A.map((v, i) => Math.round(v + (B2[i] - v) * k)).join(',')})`; };
    const rnd = (a, b2) => a + Math.random() * (b2 - a);
    function skyAt(p) { for (let i = 0; i < SKY.length - 1; i++) { const [t0, ...a] = SKY[i], [t1, ...b2] = SKY[i + 1]; if (p <= t1) { const k = (p - t0) / (t1 - t0), e = k * k * (3 - 2 * k); return a.map((col, j) => mix(col, b2[j], e)); } } return SKY[0].slice(1); }
    const nightness = p => Math.max(0, 1 - Math.abs(p - .33) / .2);
    function draw() {
      main.innerHTML = `
        <div class="hud"><span>🏔 <b id="dist">0</b> m</span><span>🤍 <b id="hrt">0</b></span><span id="lives">💗💗💗</span><span>${L(T('最佳', '최고'))} ${data.best || 0} m</span></div>
        <div class="playfield" id="pf" style="aspect-ratio:4/5;max-height:62vh;background:#FFE6CF">
          <canvas id="cv" style="position:absolute;inset:0;width:100%;height:100%;touch-action:none"></canvas>
          <div class="overlay" id="ov" style="background:linear-gradient(180deg,rgba(255,240,232,.25),rgba(255,240,232,.7));-webkit-backdrop-filter:none;backdrop-filter:none">
            <h2 style="font-size:36px;letter-spacing:.08em;color:#7E4044">${L(NG.appCfg.name)}</h2><p style="color:#7E4044;font-weight:600">${L(G.ready)}</p>
            <button class="btn btn--main btn--xl" id="go">${L(T('出发', '출발'))}</button></div>
        </div>
        <p class="muted center">${L(T('点击跳跃 · 空中按住后空翻（松手会自己摆正）· 有 3 次机会', '탭 = 점프 · 공중에서 꾹 = 백플립 (떼면 자동으로 균형) · 기회 3번'))}</p>`;
      cv = main.querySelector('#cv'); ctx = cv.getContext('2d'); size();
    }
    function size() { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; }
    /* 地形：几层正弦叠加 + 整体往下的坡度 + 偶尔的小跳台 */
    function makeTerrain() {
      const waves = [[220, 26, rnd(0, 6)], [97, 9, rnd(0, 6)], [530, 60, rnd(0, 6)]];
      const kick = [];
      return {
        kick,
        y(x) { let y = x * .34; for (const [l, a, ph] of waves) y += Math.sin(x / l + ph) * a; for (const k of kick) { const d = (x - k.x) / k.w; if (d > -1 && d < 0) y -= k.h * (1 + d) * (1 + d) * (1 - (1 + d)) * 4; } return y; },
        slope(x) { return Math.atan2(this.y(x + 2) - this.y(x - 2), 4); }
      };
    }
    function reset() {
      terr = makeTerrain(); t = 0; dist = 0; nHeart = 0; flips = 0; combo = 0; holding = false; lastPhase = 0;
      P = { x: 120, y: 0, vy: 0, ang: 0, spin: 0, air: false, speed: 200, face: 'happy', crashT: 0 }; lives = 3; safeT = 1.5;
      P.y = terr.y(P.x); camX = P.x - W * .3; camY = P.y - H * .62;
      rocks = []; hearts = []; trail = [];
      for (let x = 900; x < 3200; x += rnd(560, 920)) spawnAt(x);
      flakes = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: rnd(.8, 2.4), v: rnd(10, 30), s: rnd(0, 6) }));
      stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * .55, r: rnd(.4, 1.4), tw: rnd(0, 6) }));
      main.querySelector('#dist').textContent = 0; main.querySelector('#hrt').textContent = 0;
    }
    function spawnAt(x) {
      const r = Math.random();
      if (r < .24) rocks.push({ x, s: rnd(11, 17) });
      else if (r < .65) terr.kick.push({ x: x + 60, w: 90, h: rnd(22, 34) });
      if (Math.random() < .8) { const n = 4 + (Math.random() * 3 | 0), base = x + rnd(-200, 120); for (let i = 0; i < n; i++) hearts.push({ x: base + i * 34, dy: 40 + Math.sin(i / (n - 1) * Math.PI) * 44, got: false }); }
    }
    /* —— 画 —— */
    function ridge(par, base, amp, len, col, seed) {   // 远处山脉 / 小山丘
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
      for (let sx = 0; sx <= W + 8; sx += 8) { const wx = sx + camX * par; ctx.lineTo(sx, base + Math.sin(wx / len + seed) * amp + Math.sin(wx / (len * .37) + seed * 2) * amp * .35); }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      return sx => { const wx = sx + camX * par; return base + Math.sin(wx / len + seed) * amp + Math.sin(wx / (len * .37) + seed * 2) * amp * .35; };
    }
    function peaks(par, base, hgt, gap, col, snow, seed) {   // 一排尖山：每座山的高度按序号固定，横向视差移动
      const off = camX * par, i0 = Math.floor((off - gap) / gap), pts = [];
      for (let i = i0; i <= i0 + Math.ceil(W / gap) + 2; i++) {
        const h = hgt * (.55 + ((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1 + 1) % 1 * .45);
        pts.push([i * gap - off, base - h], [i * gap + gap / 2 - off, base - h * .35]);
      }
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0][0], H);
      pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(pts[pts.length - 1][0], H); ctx.closePath(); ctx.fill();
      ctx.fillStyle = snow;   // 雪顶：每座山尖往下一小段
      for (let k = 0; k < pts.length - 1; k += 2) { const [x, y] = pts[k], dy = (base - y) * .22; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + gap * .5 * .22, y + dy); ctx.lineTo(x + gap * .08, y + dy * .8); ctx.lineTo(x, y + dy * 1.05); ctx.lineTo(x - gap * .08, y + dy * .8); ctx.lineTo(x - gap * .5 * .22, y + dy); ctx.closePath(); ctx.fill(); }
    }
    function fog(y, col, a) { const g2 = ctx.createLinearGradient(0, y - 50, 0, y + 30); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, col); ctx.globalAlpha = a; ctx.fillStyle = g2; ctx.fillRect(0, y - 50, W, H - y + 50); ctx.globalAlpha = 1; }
    function pine(x, y, h, col) {   // 圆圆的小松树
      ctx.fillStyle = col;
      for (let i = 0; i < 3; i++) { const w = h * (.55 - i * .12), yy = y - h * (.18 + i * .26); ctx.beginPath(); ctx.moveTo(x - w / 2, yy + h * .22); ctx.quadraticCurveTo(x, yy - h * .28, x + w / 2, yy + h * .22); ctx.closePath(); ctx.fill(); }
      ctx.fillRect(x - h * .03, y - h * .2, h * .06, h * .2);
    }
    function heartPath(x, y, s) { ctx.beginPath(); ctx.moveTo(x, y + s * .35); ctx.bezierCurveTo(x - s, y - s * .35, x - s * .45, y - s * 1.05, x, y - s * .5); ctx.bezierCurveTo(x + s * .45, y - s * 1.05, x + s, y - s * .35, x, y + s * .35); ctx.closePath(); }
    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ph = (t / CYCLE) % 1, [top, hor, orb] = skyAt(ph), nt = nightness(ph);
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(.62, hor); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (nt > 0) { stars.forEach(s => { ctx.globalAlpha = nt * (.55 + .45 * Math.sin(t * 2 + s.tw)); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1; }
      // 太阳 / 月亮：沿弧线移动，带一圈光晕
      const ox = W * (.18 + .64 * ((ph * 3) % 1)), oy = H * (.34 - Math.sin(((ph * 3) % 1) * Math.PI) * .16);
      const glow = ctx.createRadialGradient(ox, oy, 4, ox, oy, 90); glow.addColorStop(0, orb); glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(ox, oy, 90, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(ox, oy, 20, 0, 7); ctx.fill();
      if (nt > .5) { ctx.fillStyle = top; ctx.beginPath(); ctx.arc(ox + 8, oy - 5, 17, 0, 7); ctx.fill(); }
      // 远景：带雪顶的尖山；中景：圆山丘 + 小松树；每层之间一层薄雾（越远越接近天色）
      const far = mix(PAL[3], top, .5 + nt * .1), mid = mix(PAL[2], top, .3 + nt * .35), near = mix(PAL[1], '#3A3250', nt * .55);
      peaks(.04, H * .52, H * .3, 140, far, mix('#FFFFFF', top, .25 + nt * .4), 11);
      fog(H * .44, hor, .35);
      peaks(.09, H * .6, H * .2, 95, mix(PAL[3], top, .3 + nt * .3), mix('#FFFFFF', top, .15 + nt * .45), 29);
      fog(H * .54, hor, .3);
      const hill = ridge(.16, H * .66, 26, 120, mid, 4.1);
      for (let sx = -((camX * .16) % 34); sx < W + 34; sx += 34) { const wx = Math.round((sx + camX * .16) / 34); if (((wx * 7919) >>> 0) % 7 < 3) pine(sx, hill(sx) + 8, 26 + ((wx * 31) >>> 0) % 14, mix(PAL[4], top, .35 + nt * .25)); }
      fog(H * .66, hor, .22);
      ridge(.28, H * .76, 20, 90, near, 2.2);
      // 前景雪坡
      const snowTop = mix('#FFFDF7', '#C9C4E0', nt * .7), snowBot = mix(PAL[1], '#5A4E78', nt * .7);
      const sg = ctx.createLinearGradient(0, H * .35, 0, H); sg.addColorStop(0, snowTop); sg.addColorStop(1, snowBot);
      ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(0, H);
      for (let sx = 0; sx <= W + 6; sx += 6) ctx.lineTo(sx, terr.y(sx + camX) - camY);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let sx = 0; sx <= W + 6; sx += 6) { const yy = terr.y(sx + camX) - camY; sx ? ctx.lineTo(sx, yy) : ctx.moveTo(sx, yy); } ctx.stroke();
      // 雪橇划痕
      ctx.strokeStyle = mix(PAL[2], '#FFFFFF', .2); ctx.globalAlpha = .55; ctx.lineWidth = 2; ctx.beginPath();
      trail.forEach((p2, i) => { const sx = p2.x - camX, yy = p2.y - camY + 2; i ? ctx.lineTo(sx, yy) : ctx.moveTo(sx, yy); }); ctx.stroke(); ctx.globalAlpha = 1;
      // 石头
      rocks.forEach(r => { const sx = r.x - camX, yy0 = terr.y(r.x) - camY;
        if (sx > W - 10 && sx < W + W * .7) {   // 还在屏幕外的石头：在右边缘先亮一个「!」
          const by = Math.min(H - 20, Math.max(20, yy0 - r.s - 26)) + Math.sin(t * 8) * 3; ctx.fillStyle = '#FF8FA3'; ctx.beginPath(); ctx.arc(W - 16, by, 10, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = '800 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', W - 16, by + 1);
        }
        if (sx < -40 || sx > W + 40) return; const yy = yy0;
        ctx.fillStyle = mix('#9C8E98', '#4A4060', nt * .6); ctx.beginPath(); ctx.ellipse(sx, yy - r.s * .35, r.s, r.s * .7, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(sx - r.s * .3, yy - r.s * .7, r.s * .35, r.s * .16, -.3, 0, 7); ctx.fill();
        if (r.x > P.x + 30) {   // 前方石头提示：小小的「!」上下跳
          const by = yy - r.s - 26 + Math.sin(t * 8) * 3; ctx.fillStyle = '#FF8FA3'; ctx.beginPath(); ctx.arc(sx, by, 10, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = '800 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', sx, by + 1);
        } });
      // 小爱心
      hearts.forEach(h => { if (h.got) return; const sx = h.x - camX; if (sx < -20 || sx > W + 20) return; const yy = terr.y(h.x) - h.dy - camY + Math.sin(t * 4 + h.x) * 3;
        ctx.save(); ctx.shadowColor = '#FF9FB0'; ctx.shadowBlur = 10; ctx.fillStyle = '#FF8FA3'; heartPath(sx, yy, 9); ctx.fill(); ctx.restore(); });
      // 奶兔 + 爱心抱枕雪橇
      const px = P.x - camX, py = P.y - camY;
      ctx.save(); ctx.translate(px, py); ctx.rotate(P.ang);
      ctx.save(); ctx.translate(0, -6); ctx.rotate(Math.PI / 2 * 0); ctx.fillStyle = '#F3A9B4'; ctx.strokeStyle = '#7E4044'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 26, 8, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFD2DA'; heartPath(-14, 2, 7); ctx.fill(); ctx.restore();
      ctx.globalAlpha = safeT > 0 && state === 'play' ? .45 + .55 * Math.abs(Math.sin(t * 14)) : 1;
      const im = img[P.face]; if (im.complete && im.naturalWidth) { const h = 56, w = h * im.naturalWidth / im.naturalHeight; ctx.drawImage(im, -w / 2, -h - 8, w, h); }
      ctx.globalAlpha = 1; ctx.restore();
      // 飘雪
      ctx.fillStyle = 'rgba(255,255,255,.9)'; flakes.forEach(f => { ctx.globalAlpha = .5 + nt * .4; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
    }
    /* —— 逻辑 —— */
    const norm = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
    function step(dt) {
      t += dt; if (safeT > 0) safeT -= dt;
      const sl = terr.slope(P.x);
      if (!P.air) {
        P.speed = Math.min(440, Math.max(190, P.speed + (Math.sin(sl) * 200 - 20) * dt));
        P.x += P.speed * Math.cos(sl) * dt; P.y = terr.y(P.x); P.ang += (sl - P.ang) * Math.min(1, dt * 18);
        // 冲上跳台会被抛起来
        const sl2 = terr.slope(P.x + 6); if (sl2 - sl < -.18 && sl2 < -.05) { P.air = true; P.vy = Math.sin(sl2) * P.speed; P.spin = 0; }
        trail.push({ x: P.x, y: P.y }); if (trail.length > 90) trail.shift();
        if (safeT <= 0 && rocks.some(r => Math.abs(r.x - P.x) < r.s * .4)) return crash();
      } else {
        P.x += P.speed * dt; P.vy += 860 * dt; P.y += P.vy * dt;
        if (holding) { P.ang -= 4.6 * dt; P.spin += 4.6 * dt; P.face = 'surprised'; }
        else { P.face = 'love'; const want = terr.slope(P.x); P.ang += norm(want - P.ang) * Math.min(1, dt * 9); }   // 松手后自己慢慢摆正
        const gy = terr.y(P.x);
        if (P.y >= gy) {
          const diff = Math.abs(norm(P.ang - terr.slope(P.x)));
          if (diff > 1.3) {   // 没转正就落地：只是踉跄一下，减速，不扣机会
            P.air = false; P.y = gy; P.ang = terr.slope(P.x); P.spin = 0; P.speed = Math.max(190, P.speed * .65); P.face = 'surprised';
            say(T('差点摔倒～稳住稳住', '하마터면 넘어질 뻔~ 침착하게'), 'surprised', 'shake'); sfx('bad'); return;
          }
          const f = Math.floor((P.spin + 1.2) / (Math.PI * 2));
          P.air = false; P.y = gy; P.ang = terr.slope(P.x); P.face = 'happy'; sfx('tap');
          if (f > 0) { flips += f; combo++; P.speed = Math.min(600, P.speed + 60 * f); dist += 15 * f; say(pick(G.flip), 'proud', 'jump'); NG.celebrate(); sfx('done'); }
        }
      }
      // 收集爱心
      hearts.forEach(h => { if (!h.got && Math.abs(h.x - P.x) < 18 && Math.abs((terr.y(h.x) - h.dy) - (P.y - 30)) < 34) { h.got = true; nHeart++; sfx('good'); main.querySelector('#hrt').textContent = nHeart; if (nHeart % 8 === 0) say(pick(G.heart), 'love', 'bounce'); } });
      // 往前生成，往后清理
      const far = Math.max(...rocks.map(r => r.x), ...terr.kick.map(k => k.x), P.x + 1500);
      if (far < P.x + 2600) spawnAt(far + rnd(560, 920));
      rocks = rocks.filter(r => r.x > P.x - 400); hearts = hearts.filter(h => h.x > P.x - 400); terr.kick = terr.kick.filter(k => k.x > P.x - 400);
      dist += P.speed * dt / 40; main.querySelector('#dist').textContent = Math.floor(dist);
      // 镜头平滑跟随
      camX += (P.x - W * .3 - camX) * Math.min(1, dt * 6); camY += (P.y - H * .62 - camY) * Math.min(1, dt * 4);
      flakes.forEach(f => { f.y += f.v * dt; f.x -= (P.speed * .12 + Math.sin(t + f.s) * 10) * dt; if (f.y > H) { f.y = -4; f.x = Math.random() * W; } if (f.x < -4) f.x = W + 4; });
      const ph = (t / CYCLE) % 1, phase = ph < .2 ? 0 : ph < .5 ? 1 : ph < .8 ? 2 : 0;
      if (phase !== lastPhase) { lastPhase = phase; if (phase === 1) say(pick(G.night), 'sleep'); if (phase === 2) say(pick(G.dawn), 'happy', 'wave'); }
    }
    function loop(now) {
      const dt = Math.min(.035, (now - last) / 1000); last = now;
      if (state === 'play') step(dt);
      else if (state === 'crash') { P.crashT += dt; P.ang += 7 * dt; P.x += P.speed * .3 * dt; P.speed *= .96; if (P.crashT > 1.1) return end(); t += dt; }
      render(); raf = requestAnimationFrame(loop);
    }
    function crash() {
      sfx('bad'); say(pick(G.crash), 'sad', 'shake');
      if (--lives > 0) {   // 还有命：原地爬起来接着滑，1.8 秒内不会再摔
        main.querySelector('#lives').textContent = '💗'.repeat(lives) + '🤍'.repeat(3 - lives);
        P.air = false; P.y = terr.y(P.x); P.ang = terr.slope(P.x); P.spin = 0; P.speed = Math.max(190, P.speed * .7); P.face = 'sad';
        rocks = rocks.filter(r => Math.abs(r.x - P.x) > 60); safeT = 1.8; return;
      }
      main.querySelector('#lives').textContent = '🤍🤍🤍'; state = 'crash'; P.face = 'sad';
    }
    function end() {
      state = 'over'; cancelAnimationFrame(raf); render();
      const d = Math.floor(dist), isBest = d > (data.best || 0); if (isBest) data.best = d; data.plays = (data.plays || 0) + 1; data.last = dayKey(); save(data);
      const ov = main.querySelector('#ov'); ov.hidden = false; ov.style.background = 'rgba(255,240,232,.82)';
      ov.innerHTML = `<h2 style="color:#7E4044">${d} m</h2><p style="color:#7E4044">🤍 ${nHeart} · ${L(T(`后空翻 ${flips} 次`, `백플립 ${flips}번`))}</p><p>${L(endLine(d, 900, 350))}</p>${isBest ? `<p>🏆 ${L(T('新纪录', '신기록'))}</p>` : `<p class="muted">${L(T('最佳', '최고'))} ${data.best} m</p>`}
        <button class="btn btn--main btn--xl" id="go">${L(T('再滑一次', '한 번 더'))}</button>`;
      say(endLine(d, 900, 350), endFace(d, 900, 350), 'bounce'); sfx('end');
    }
    function start() { main.querySelector('#ov').hidden = true; size(); reset(); state = 'play'; say(T('出发啦，抱紧抱枕！', '출발, 쿠션 꼭 잡아!'), 'happy', 'bounce'); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); }
    function press() { if (state !== 'play') return; holding = true; if (!P.air) { P.air = true; P.vy = -470 - P.speed * .2 + Math.sin(terr.slope(P.x)) * P.speed * .3; P.spin = 0; sfx('tap'); } }
    function release() { holding = false; }
    function pause() { if (state !== 'play') return; state = 'paused'; const ov = main.querySelector('#ov'); ov.hidden = false; ov.innerHTML = `<h2 style="color:#7E4044">${L(T('暂停', '일시정지'))}</h2><button class="btn btn--main btn--xl" id="resume">${L(T('继续', '계속'))}</button>`; }
    main.addEventListener('click', e => {
      if (e.target.closest('#go')) return start();
      if (e.target.closest('#resume')) { main.querySelector('#ov').hidden = true; state = 'play'; last = performance.now(); }
    });
    main.addEventListener('pointerdown', e => { if (e.target.closest('#cv')) { e.preventDefault(); press(); } });
    addEventListener('pointerup', release); addEventListener('pointercancel', release);
    addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); press(); } });
    addEventListener('keyup', e => { if (e.code === 'Space') release(); });
    addEventListener('resize', () => { if (cv) size(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    draw(); reset(); t = 6; render(); raf = requestAnimationFrame(function idle(now) { if (state !== 'ready') return; t += .016; camX += 1.2; render(); requestAnimationFrame(idle); });
    say(G.ready, 'happy', 'wave');
    NG._slopeT = v => { t = v; };   // 测试用：直接跳到某个时刻
    NG._slope = () => ({ state, air: P.air, x: P.x, dist: Math.floor(dist), ang: P.ang, rocks: rocks.map(r => r.x).filter(x => x > P.x).slice(0, 2), slope: terr.slope(P.x) });
  }

  ({ ball, fortune, quiz, match, reaction, whack, hop, ice, snake, cups, slope, catch: catchGame })[mode]();
})();
