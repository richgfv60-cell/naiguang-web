/* ==========================================================================
   记录型应用（实操 1）
   模式：mood 心情日记 · todo 待办 · idea 点子待办 · habit 习惯打卡 · water 喝水
        lend 借出登记 · focus 专注计时 · diary 一句话日记 + 月历
   ========================================================================== */
(function () {
  const { c, cfg, L, t, esc, load, save, dayKey, daysBetween, face, react, greet, say, toast } = NG;
  const mode = NG.appCfg.mode;
  const main = NG.shell({ small: false });
  const data = load();
  const T = (zh, ko) => [zh, ko];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const ph = (zh, ko) => `placeholder="${esc(NG.lang() === 'ko' ? ko : zh)}" data-ph-zh="${esc(zh)}" data-ph-ko="${esc(ko)}"`;

  function touch() { data.last = dayKey(); save(data); }
  function lastDays(n) { const out = []; const d = new Date(); for (let i = n - 1; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push(dayKey(x)); } return out; }
  const WEEK = { zh: ['日', '一', '二', '三', '四', '五', '六'], ko: ['일', '월', '화', '수', '목', '금', '토'] };
  const wd = k => { const [y, m, d] = k.split('-').map(Number); const w = new Date(y, m - 1, d).getDay(); return L([WEEK.zh[w], WEEK.ko[w]]); };
  function bars(values, max, labelFn) {
    return `<div class="bars">${values.map(v => `<div class="bars__col"><div class="bars__bar" style="height:${Math.min(100, (v.v / max) * 100)}%"></div><span>${labelFn(v)}</span></div>`).join('')}</div>`;
  }
  const style = document.createElement('style');
  style.textContent = `
    .bars{display:flex;gap:8px;align-items:flex-end;height:110px;padding-top:6px}
    .bars__col{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;font-size:12px;color:var(--ink-2)}
    .bars__bar{width:100%;max-width:26px;min-height:3px;border-radius:8px 8px 4px 4px;background:var(--deep);opacity:.85}
    .strip{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center;font-size:12px;color:var(--ink-2)}
    .strip__cell{aspect-ratio:1;border-radius:12px;background:var(--bg);display:flex;align-items:center;justify-content:center}
    .strip__cell img{width:80%;height:80%;object-fit:contain}
    .entry{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}
    .entry:first-child{border-top:0}
    .entry img{width:40px;height:40px;object-fit:contain;flex:none}
    .tag{font-size:12px;padding:2px 8px;border-radius:10px;background:color-mix(in srgb,var(--tint) 70%,#fff);color: var(--deep-fg);white-space:nowrap}
    .glass{position:relative;width:120px;height:170px;margin:4px auto 10px;border:4px solid var(--deep);border-top-width:2px;border-radius:10px 10px 30px 30px;overflow:hidden;background:var(--card)}
    .glass__water{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(180deg,#BFE3F5,#8FCBEA);transition:height .5s cubic-bezier(.22,.61,.36,1)}
    .glass__marks{position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 calc(12.5% - 1px),rgba(0,0,0,.06) calc(12.5% - 1px) 12.5%)}
    .ring{position:relative;width:210px;height:210px;margin:0 auto}
    .ring svg{width:100%;height:100%;transform:rotate(-90deg)}
    .ring__t{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:42px;font-weight:800;color: var(--deep-fg);font-variant-numeric:tabular-nums}
    .ring__t small{font-size:13px;font-weight:500;color:var(--ink-2)}
    .cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
    .cal__h{font-size:12px;color:var(--ink-2);padding:2px 0}
    .cal__d{aspect-ratio:1;border-radius:10px;background:var(--bg);font-size:12px;position:relative;display:flex;align-items:flex-start;justify-content:flex-start;padding:3px;color:var(--ink-2);min-height:40px}
    .cal__d img{position:absolute;inset:14% 8% 4%;width:84%;height:82%;object-fit:contain}
    .cal__d.is-today{outline:2px solid var(--deep)}
    .cal__d.is-pick{background:color-mix(in srgb,var(--tint) 70%,#fff)}
    .who img{width:26px;height:26px}
  `;
  document.head.appendChild(style);

  /* ======================================================== mood 心情日记 */
  function mood() {
    data.entries = data.entries || [];
    let pickK = null;
    const moodBy = k => cfg.moods.find(m => m.k === k);
    function streak() {
      const days = new Set(data.entries.map(e => e.d)); let n = 0; const d = new Date();
      while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }
    function draw() {
      const week = lastDays(7).map(k => ({ k, e: data.entries.find(e => e.d === k) }));
      main.innerHTML = `
        <div class="card">
          <h3>${L(T('今天的心情章', '오늘의 기분 도장'))}</h3>
          <div class="chips" id="moods">${cfg.moods.map(m => `<button class="chip ${pickK === m.k ? 'is-on' : ''}" data-m="${m.k}"><img src="${face(m.face)}" alt="">${L(m.name)}</button>`).join('')}</div>
          <textarea class="input" id="txt" maxlength="80" style="margin-top:12px" ${ph('想说的一句话（可以不写）', '하고 싶은 한마디 (안 써도 돼)')}></textarea>
          <button class="btn btn--main btn--wide btn--xl" id="go" style="margin-top:12px" ${pickK ? '' : 'disabled'}>${L(T('盖章', '도장 찍기'))}</button>
        </div>
        <div class="card"><h3>${L(T('这一周', '이번 주'))} · ${L(T(`连续 ${streak()} 天`, `${streak()}일 연속`))}</h3>
          <div class="strip">${week.map(w => `<div>${wd(w.k)}<div class="strip__cell">${w.e ? `<img src="${face(moodBy(w.e.m).face)}" alt="">` : ''}</div></div>`).join('')}</div>
        </div>
        ${data.entries.length ? `<div class="card"><h3>${L(T('写给奶兔的信', '우유 토끼에게 쓴 편지'))}</h3>
          ${data.entries.slice(0, 6).map(e => `<div class="entry"><img src="${face(moodBy(e.m).face)}" alt=""><div class="grow"><div class="muted">${e.d.slice(5)} ${new Date(e.ts).toTimeString().slice(0, 5)} · ${L(moodBy(e.m).name)}</div><div>${e.text ? esc(e.text) : '<span class="muted">…</span>'}</div></div></div>`).join('')}</div>` : ''}`;
      const txt = main.querySelector('#txt'); txt.value = draft;
      txt.addEventListener('input', () => { draft = txt.value; });
    }
    let draft = '';
    main.addEventListener('click', e => {
      const m = e.target.closest('[data-m]');
      if (m) { pickK = m.dataset.m; const md = moodBy(pickK); draw(); say(md.reply[0], md.face, 'bounce'); return; }
      if (e.target.closest('#go')) {
        if (!pickK) return toast(T('先选一个心情', '기분을 먼저 골라 줘'));
        const firstToday = !data.entries.some(x => x.d === dayKey());
        const md = moodBy(pickK);
        data.entries.unshift({ d: dayKey(), ts: Date.now(), m: pickK, text: draft.trim().slice(0, 80) });
        data.entries = data.entries.slice(0, 400);
        touch(); draft = ''; pickK = null; draw();
        const s = streak();
        if (firstToday && [3, 7, 14, 21, 30, 50, 100].includes(s)) react('done');
        else react('recorded', { line: NG.pick(md.reply), face: md.face });
      }
    });
    draw();
    return data.entries.length > 0;
  }

  /* ============================================== todo / idea 待办·点子 */
  function list(kind) {
    data.items = data.items || [];
    const isIdea = kind === 'idea';
    const STALE = 3;
    let draft = '';
    function draw() {
      const open = data.items.filter(i => !i.done), done = data.items.filter(i => i.done);
      main.innerHTML = `
        <div class="card">
          <div class="row"><input class="input grow" id="txt" maxlength="60" ${isIdea ? ph('写下一个点子……', '아이디어 하나 적기…') : ph('新线索：要做的事', '새 단서: 할 일')}>
          <button class="btn btn--main" id="add" style="min-width:76px">${L(isIdea ? T('记下', '적기') : T('登记', '등록'))}</button></div>
        </div>
        <div class="card">
          <h3>${L(isIdea ? T(`还没做的点子 · ${open.length}`, `아직인 아이디어 · ${open.length}`) : T(`待侦查 · ${open.length}`, `수사 대기 · ${open.length}`))}</h3>
          ${open.length ? `<ul class="list">${open.map(i => {
            const age = daysBetween(i.at, dayKey());
            return `<li class="item" data-id="${i.id}"><button class="check" data-done aria-label="完成 / 완료"><i></i></button>
              <span class="item__text">${esc(i.text)}</span>${isIdea && age >= STALE ? `<span class="tag">💤 ${L(T(`${age} 天`, `${age}일`))}</span>` : ''}
              <button class="icon-btn" data-del aria-label="删除 / 삭제">×</button></li>`;
          }).join('')}</ul>` : `<p class="muted center">${L(isIdea ? T('点子都做完啦！', '아이디어를 다 해냈어!') : T('没有待办，干净。', '할 일 없음. 깔끔.'))}</p>`}
        </div>
        ${done.length ? `<div class="card"><div class="row"><h3 class="grow" style="margin:0">${L(isIdea ? T(`做到了 💡 ${done.length}`, `해냈다 💡 ${done.length}`) : T(`已破案 🔍 ${done.length}`, `해결 🔍 ${done.length}`))}</h3>
          <button class="btn btn--ghost" id="clear">${L(T('清理', '정리'))}</button></div>
          <ul class="list" style="margin-top:8px">${done.slice(0, 8).map(i => `<li class="item is-done" data-id="${i.id}"><button class="check" data-undo aria-label="取消 / 취소"><i></i></button><span class="item__text">${esc(i.text)}</span></li>`).join('')}</ul></div>` : ''}`;
      const txt = main.querySelector('#txt'); txt.value = draft;
      txt.addEventListener('input', () => { draft = txt.value; });
      txt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) add(); });
    }
    function add() {
      const v = draft.trim();
      if (!v) { toast(T('先写点什么吧', '먼저 뭔가 적어 줘')); main.querySelector('#txt').focus(); return; }
      data.items.unshift({ id: uid(), text: v.slice(0, 60), at: dayKey(), done: false });
      draft = ''; touch(); draw(); react('recorded');
      const open = data.items.filter(i => !i.done).length;
      if (open >= 7) setTimeout(() => react('worried'), 1600);
    }
    main.addEventListener('click', e => {
      if (e.target.closest('#add')) return add();
      if (e.target.closest('#clear')) { data.items = data.items.filter(i => !i.done); save(data); draw(); return; }
      const li = e.target.closest('[data-id]'); if (!li) return;
      const it = data.items.find(i => i.id === li.dataset.id);
      if (e.target.closest('[data-done]')) { it.done = true; it.doneAt = dayKey(); touch(); draw(); react('done'); }
      else if (e.target.closest('[data-undo]')) { it.done = false; save(data); draw(); }
      else if (e.target.closest('[data-del]')) { data.items = data.items.filter(i => i !== it); save(data); draw(); }
    });
    draw();
    const stale = data.items.some(i => !i.done && daysBetween(i.at, dayKey()) >= STALE);
    const many = data.items.filter(i => !i.done).length >= 7;
    return { has: data.items.length > 0, worried: (isIdea && stale) || many };
  }

  /* ======================================================= habit 习惯打卡 */
  function habit() {
    data.names = data.names || cfg.habits.map(h => ({ zh: h[0], ko: h[1] }));
    data.log = data.log || {};
    let editing = false;
    const today = () => (data.log[dayKey()] = data.log[dayKey()] || [false, false, false, false]);
    function draw() {
      const td = data.log[dayKey()] || [false, false, false, false];
      const n = td.filter(Boolean).length;
      main.innerHTML = `
        <div class="card">
          <div class="row"><h3 class="grow" style="margin:0">${L(T('今日计划', '오늘의 계획'))} · <b style="color: var(--deep-fg)">${n} / 4</b></h3>
          <button class="btn btn--ghost" id="edit">${L(editing ? T('完成', '완료') : T('改名字', '이름 바꾸기'))}</button></div>
          <ul class="list" style="margin-top:10px">${data.names.map((nm, i) => editing
            ? `<li class="item"><input class="input" data-name="${i}" maxlength="16" value="${esc(t(nm))}"></li>`
            : `<li class="item ${td[i] ? 'is-done' : ''}" data-i="${i}"><button class="check" aria-label="打卡 / 체크"><i></i></button><span class="item__text">${L(nm)}</span></li>`).join('')}</ul>
        </div>
        <div class="card"><h3>${L(T('最近 7 天', '최근 7일'))}</h3>
          ${bars(lastDays(7).map(k => ({ k, v: (data.log[k] || []).filter(Boolean).length })), 4, v => wd(v.k))}
        </div>`;
    }
    main.addEventListener('click', e => {
      if (e.target.closest('#edit')) {
        if (editing) main.querySelectorAll('[data-name]').forEach(inp => {
          const v = inp.value.trim(); if (v) data.names[+inp.dataset.name] = { zh: v, ko: v };
        });
        editing = !editing; save(data); draw(); return;
      }
      const li = e.target.closest('[data-i]'); if (!li) return;
      const td = today(); const i = +li.dataset.i;
      td[i] = !td[i]; touch(); draw();
      if (td[i]) react(td.every(Boolean) ? 'done' : 'recorded');
    });
    draw();
    return Object.keys(data.log).length > 0;
  }

  /* ========================================================= water 喝水 */
  function water() {
    data.log = data.log || {};
    const goal = cfg.goal || 8;
    const lv = n => n >= 6 ? 'love' : n >= 3 ? 'happy' : 'sleep';
    function draw() {
      const n = data.log[dayKey()] || 0;
      main.innerHTML = `
        <div class="card center">
          <div class="glass" aria-hidden="true"><div class="glass__water" style="height:${Math.min(100, n / goal * 100)}%"></div><div class="glass__marks"></div></div>
          <div class="big">${n} <span style="font-size:18px;color:var(--ink-2)">/ ${goal}</span></div>
          <p class="muted">${L(n >= 6 ? T('水润润', '촉촉') : n >= 3 ? T('普通', '보통') : T('有点干', '조금 건조'))}</p>
          <button class="btn btn--main btn--wide btn--xl" id="plus" style="margin-top:10px">☁️ ${L(T('喝了一杯', '한 잔 마셨어'))}</button>
          <button class="btn btn--ghost btn--wide" id="minus" style="margin-top:8px" ${n ? '' : 'disabled'}>${L(T('减一杯', '한 잔 빼기'))}</button>
        </div>
        <div class="card"><h3>${L(T('最近 7 天', '최근 7일'))}</h3>${bars(lastDays(7).map(k => ({ k, v: data.log[k] || 0 })), goal, v => wd(v.k))}</div>`;
    }
    main.addEventListener('click', e => {
      const k = dayKey();
      if (e.target.closest('#plus')) {
        const n = Math.min(20, (data.log[k] || 0) + 1); data.log[k] = n; touch(); draw();
        if (n === goal) react('done', { face: 'love' }); else react('recorded', { face: lv(n) });
      } else if (e.target.closest('#minus')) {
        data.log[k] = Math.max(0, (data.log[k] || 0) - 1); save(data); draw(); NG.setFace(lv(data.log[k]));
      }
    });
    draw(); NG.setFace(lv(data.log[dayKey()] || 0));
    return Object.keys(data.log).length > 0;
  }

  /* ===================================================== lend 借出登记簿 */
  function lend() {
    data.items = data.items || [];
    data.no = data.no || 0;
    const others = CHARACTERS.filter(x => x.id !== c.id);
    let who = null, what = '', otherName = '';
    const whoLabel = w => { const r = CHARACTERS.find(x => x.id === w); return r ? L(r.name) : esc(w); };
    function draw() {
      const out = data.items.filter(i => !i.back), back = data.items.filter(i => i.back);
      main.innerHTML = `
        <div class="card">
          <h3>${L(T('借出了什么？', '무엇을 빌려줬어?'))}</h3>
          <input class="input" id="what" maxlength="30" ${ph('例：小铜钥匙、伞、充电器', '예: 작은 열쇠, 우산, 충전기')}>
          <h3 style="margin-top:12px">${L(T('借给谁？', '누구에게?'))}</h3>
          <div class="chips who">${others.map(o => `<button class="chip ${who === o.id ? 'is-on' : ''}" data-who="${o.id}"><img src="${face('happy', o.id)}" alt="">${L(o.name)}</button>`).join('')}
            <button class="chip ${who === '_' ? 'is-on' : ''}" data-who="_">${L(T('其他人', '다른 사람'))}</button></div>
          ${who === '_' ? `<input class="input" id="other" maxlength="16" style="margin-top:8px" ${ph('名字', '이름')}>` : ''}
          <button class="btn btn--main btn--wide btn--xl" id="go" style="margin-top:12px">${L(T('登记', '장부에 적기'))}</button>
        </div>
        <div class="card"><h3>${L(T(`借出中 · ${out.length}`, `대여 중 · ${out.length}`))}</h3>
          ${out.length ? `<ul class="list">${out.map(i => { const age = daysBetween(i.at, dayKey()); return `<li class="item" data-id="${i.id}">
            <div class="item__text"><b>#${i.no} ${esc(i.what)}</b><div class="muted">→ ${whoLabel(i.who)} · ${L(age ? T(`${age} 天`, `${age}일째`) : T('今天', '오늘'))}${age >= 7 ? ' ⚠️' : ''}</div></div>
            <button class="btn" data-back>${L(T('已归还', '반납 완료'))}</button></li>`; }).join('')}</ul>`
          : `<p class="muted center">${L(T('全部在库，安心 ✨', '전부 보관 중, 안심 ✨'))}</p>`}
        </div>
        ${back.length ? `<div class="card"><h3>${L(T(`已归还 · ${back.length}`, `반납 완료 · ${back.length}`))}</h3>
          <ul class="list">${back.slice(0, 6).map(i => `<li class="item is-done"><span class="item__text">#${i.no} ${esc(i.what)} · ${whoLabel(i.who)}</span><span class="muted">${i.backAt.slice(5)}</span></li>`).join('')}</ul></div>` : ''}`;
      const w = main.querySelector('#what'); w.value = what; w.addEventListener('input', () => { what = w.value; });
      const o = main.querySelector('#other'); if (o) { o.value = otherName; o.addEventListener('input', () => { otherName = o.value; }); }
    }
    main.addEventListener('click', e => {
      const wb = e.target.closest('[data-who]');
      if (wb) { who = wb.dataset.who; draw(); return; }
      if (e.target.closest('#go')) {
        const v = what.trim();
        if (!v) return toast(T('写下借出的东西', '빌려준 물건을 적어 줘'));
        if (!who) return toast(T('选一下借给谁', '누구에게 빌려줬는지 골라 줘'));
        const w = who === '_' ? (otherName.trim() || (NG.lang() === 'ko' ? '누군가' : '某人')) : who;
        data.no += 1;
        data.items.unshift({ id: uid(), no: data.no, what: v.slice(0, 30), who: w, at: dayKey(), back: false });
        what = ''; who = null; otherName = ''; touch(); draw();
        react('recorded', { line: NG.fill(NG.pick(NG.lines.recorded), { n: data.no }) });
        return;
      }
      const li = e.target.closest('[data-id]');
      if (li && e.target.closest('[data-back]')) {
        const it = data.items.find(i => i.id === li.dataset.id); it.back = true; it.backAt = dayKey(); touch(); draw(); react('done');
      }
    });
    draw();
    return { has: data.items.length > 0, worried: data.items.some(i => !i.back && daysBetween(i.at, dayKey()) >= 7) };
  }

  /* ======================================================= focus 专注计时 */
  function focus() {
    data.sessions = data.sessions || {};
    let mins = data.lastMin || 25, left = mins * 60000, running = false, frozen = false, lastTick = 0, timer = null;
    const R = 92, C = 2 * Math.PI * R;
    const fmt = ms => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    function draw() {
      const td = data.sessions[dayKey()] || { n: 0, m: 0 };
      main.innerHTML = `
        <div class="card center">
          <div class="chips" style="justify-content:center;margin-bottom:10px">${[10, 25, 45].map(m => `<button class="chip ${m === mins ? 'is-on' : ''}" data-min="${m}" ${running ? 'disabled' : ''}>${m} ${L(T('分钟', '분'))}</button>`).join('')}</div>
          <div class="ring"><svg viewBox="0 0 210 210"><circle cx="105" cy="105" r="${R}" fill="none" stroke="var(--line)" stroke-width="12"/>
            <circle id="arc" cx="105" cy="105" r="${R}" fill="none" stroke="var(--deep)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
            <div class="ring__t"><span id="clock">${fmt(left)}</span><small id="state">${L(frozen ? T('石化中……', '굳는 중…') : running ? T('奶熊守着你', '우유 곰이 지키는 중') : T('准备好了吗', '준비됐어?'))}</small></div></div>
          ${running ? `<button class="btn btn--ghost btn--wide" id="quit" style="margin-top:12px">${L(T('先放弃（不扣分）', '그만두기 (감점 없음)'))}</button>`
                    : `<button class="btn btn--main btn--wide btn--xl" id="start" style="margin-top:12px">${L(left < mins * 60000 ? T('继续', '계속') : T('开始专注', '집중 시작'))}</button>`}
        </div>
        <div class="card"><h3>${L(T(`今天 · ${td.n} 次 · ${td.m} 分钟`, `오늘 · ${td.n}회 · ${td.m}분`))}</h3>
          ${bars(lastDays(7).map(k => ({ k, v: (data.sessions[k] || { m: 0 }).m })), 120, v => wd(v.k))}</div>`;
      paint();
    }
    function paint() {
      const arc = main.querySelector('#arc'); if (arc) arc.style.strokeDashoffset = String(C * (1 - left / (mins * 60000)));
      const cl = main.querySelector('#clock'); if (cl) cl.textContent = fmt(left);
    }
    function tick() {
      const now = performance.now(); left -= now - lastTick; lastTick = now;
      if (left <= 0) { finish(); return; }
      paint();
    }
    function start() { running = true; frozen = false; lastTick = performance.now(); timer = setInterval(tick, 250); draw(); react('recorded'); }
    function stop() { clearInterval(timer); timer = null; running = false; }
    function finish() {
      stop(); const k = dayKey(); const s = data.sessions[k] = data.sessions[k] || { n: 0, m: 0 };
      s.n += 1; s.m += mins; left = mins * 60000; touch(); draw(); react('done');
    }
    document.addEventListener('visibilitychange', () => {
      if (!running) return;
      if (document.hidden) { clearInterval(timer); timer = null; frozen = true; NG.charEl.classList.add('freeze'); say(NG.lines.frozen[0], 'surprised'); }
      else if (frozen) { frozen = false; NG.charEl.classList.remove('freeze'); lastTick = performance.now(); timer = setInterval(tick, 250); draw(); say(NG.lines.frozen[1], 'happy', 'bounce'); }
    });
    main.addEventListener('click', e => {
      const m = e.target.closest('[data-min]');
      if (m && !running) { mins = +m.dataset.min; data.lastMin = mins; left = mins * 60000; save(data); draw(); return; }
      if (e.target.closest('#start')) start();
      else if (e.target.closest('#quit')) { stop(); left = mins * 60000; draw(); say(T('嗯。下次再来。', '응. 다음에 또 하자.'), 'happy'); }
    });
    draw();
    return Object.keys(data.sessions).length > 0;
  }

  /* ============================================ diary 一句话日记 + 月历 */
  function diary() {
    data.entries = data.entries || {};
    let stamp = 'happy', view = new Date(), picked = dayKey(), draft = (data.entries[dayKey()] || {}).t || '';
    if (data.entries[dayKey()]) stamp = data.entries[dayKey()].s;
    const monthCount = (y, m) => Object.keys(data.entries).filter(k => k.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).length;
    function draw() {
      const y = view.getFullYear(), m = view.getMonth();
      const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
      const cells = [];
      for (let i = 0; i < first; i++) cells.push('<div></div>');
      for (let d = 1; d <= days; d++) {
        const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; const e = data.entries[k];
        cells.push(`<button class="cal__d ${k === dayKey() ? 'is-today' : ''} ${k === picked ? 'is-pick' : ''}" data-day="${k}">${d}${e ? `<img src="${face(e.s)}" alt="">` : ''}</button>`);
      }
      const pe = data.entries[picked];
      const has = !!data.entries[dayKey()];
      const cnt = monthCount(y, m);
      main.innerHTML = `
        <div class="card">
          <h3>${L(T('今天的一句话', '오늘의 한 줄'))}</h3>
          <input class="input" id="txt" maxlength="60" ${ph('今天发生了什么？', '오늘 무슨 일이 있었어?')}>
          <div class="chips" style="margin-top:10px">${cfg.stamps.map(s => `<button class="chip ${s === stamp ? 'is-on' : ''}" data-s="${s}" aria-label="${s}"><img src="${face(s)}" alt=""></button>`).join('')}</div>
          <button class="btn btn--main btn--wide btn--xl" id="go" style="margin-top:12px">${L(has ? T('改写今天', '오늘 다시 쓰기') : T('印到日历上', '달력에 찍기'))}</button>
        </div>
        <div class="card">
          <div class="row"><button class="icon-btn" data-mv="-1" aria-label="上个月 / 이전 달">‹</button>
            <h3 class="grow center" style="margin:0">${y}.${String(m + 1).padStart(2, '0')} · ${L(T(`${cnt} / 10 格`, `${cnt} / 10칸`))}</h3>
            <button class="icon-btn" data-mv="1" aria-label="下个月 / 다음 달">›</button></div>
          <div class="cal" style="margin-top:8px">${WEEK.zh.map((_, i) => `<div class="cal__h">${L([WEEK.zh[i], WEEK.ko[i]])}</div>`).join('')}${cells.join('')}</div>
          <div class="entry" style="margin-top:10px">${pe ? `<img src="${face(pe.s)}" alt=""><div><div class="muted">${picked}</div>${esc(pe.t)}</div>` : `<div class="muted">${picked} · ${L(T('这天还没有故事', '이 날은 아직 이야기가 없어'))}</div>`}</div>
        </div>`;
      const txt = main.querySelector('#txt'); txt.value = draft;
      txt.addEventListener('input', () => { draft = txt.value; });
    }
    main.addEventListener('click', e => {
      const s = e.target.closest('[data-s]'); if (s) { stamp = s.dataset.s; draw(); NG.setFace(stamp); return; }
      const mv = e.target.closest('[data-mv]'); if (mv) { view = new Date(view.getFullYear(), view.getMonth() + +mv.dataset.mv, 1); draw(); return; }
      const d = e.target.closest('[data-day]'); if (d) { picked = d.dataset.day; draw(); return; }
      if (e.target.closest('#go')) {
        const v = draft.trim();
        if (!v) { toast(T('写一句话再印上去吧', '한 줄 쓰고 찍어 줘')); return; }
        const k = dayKey(); const isNew = !data.entries[k];
        data.entries[k] = { t: v.slice(0, 60), s: stamp }; picked = k; view = new Date(); touch(); draw();
        const now = new Date();
        if (isNew && monthCount(now.getFullYear(), now.getMonth()) === 10) react('done');
        else react('recorded');
      }
    });
    draw();
    return Object.keys(data.entries).length > 0;
  }

  /* ===================================================== feed 小石屋日记（董昊鑫）
     记录角色的日常 · 故事 · 心情；置顶显示角色已经发布的漫画和短视频；
     每条日记都能生成 1:1 卡片分享到小镇 Instagram（社交账号联动） */
  function feed() {
    const A = NG.appCfg, IG = c.ig || '';
    const TYPES = [['daily', ['日常', '일상'], '☀️'], ['story', ['故事', '이야기'], '📖'], ['mood', ['心情', '기분'], '💭']];
    const FACES = ['happy', 'love', 'proud', 'surprised', 'sad', 'sleep'];
    data.posts = data.posts || [];
    let type = 'daily', stamp = 'happy', draft = '', photo = null, filter = 'all';
    const official = [
      ...(c.comics || []).map(m => ({ img: `assets/${c.id}/${m.file || `comic-${m.no}-zh.png`}`, type: m.type, title: m.title, desc: m.desc })),
      ...(c.shorts || []).map(v => ({ img: `assets/${c.id}/${v.poster || `short-${v.no}-poster.jpg`}`, type: v.type, title: v.title, desc: v.desc, video: true }))
    ];
    const st = document.createElement('style');
    st.textContent = `
      .social{display:flex;align-items:center;gap:12px}
      .social img{width:52px;height:52px;border-radius:50%;background:var(--tint);object-fit:contain;padding:3px}
      .social b{display:block}
      .ig{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 14px;border-radius:20px;color:#fff;font-weight:700;font-size:14px;text-decoration:none;background:linear-gradient(90deg,#F58529,#DD2A7B 60%,#8134AF);white-space:nowrap}
      .pins{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px;scroll-snap-type:x mandatory}
      .pin{flex:none;width:132px;scroll-snap-align:start;text-decoration:none;color:inherit}
      .pin img{width:132px;height:132px;object-fit:cover;border-radius:14px;background:var(--bg)}
      .pin span{display:block;font-size:12px;color:var(--ink-2);margin-top:4px}
      .pin b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .ph{display:flex;gap:8px;align-items:center;margin-top:10px}
      .ph img{width:56px;height:56px;object-fit:cover;border-radius:10px}
      .post{background:var(--card);border-radius:20px;padding:14px;box-shadow:0 2px 10px rgba(0,0,0,.04)}
      .post__h{display:flex;align-items:center;gap:10px}
      .post__h img{width:40px;height:40px;border-radius:50%;background:var(--tint);object-fit:contain;padding:2px}
      .post__h div{flex:1;min-width:0}
      .post__h small{display:block;color:var(--ink-2);font-size:12px}
      .post__face{width:44px;height:44px;object-fit:contain}
      .post__text{margin:10px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
      .post__img{width:100%;border-radius:14px;margin-top:10px;aspect-ratio:1;object-fit:cover}
      .post__act{display:flex;gap:4px;margin-top:8px}
      .post__act button{min-height:44px;padding:0 12px;border-radius:22px;color:var(--ink-2);font-weight:700}
      .post__act button.on{color:#E8505B}
      .tag2{font-size:12px;padding:2px 8px;border-radius:10px;background:color-mix(in srgb,var(--tint) 70%,#fff);color: var(--deep-fg);font-weight:700}`;
    document.head.appendChild(st);
    function draw() {
      const list = data.posts.filter(p => filter === 'all' || p.type === filter);
      const tName = k => TYPES.find(x => x[0] === k);
      main.innerHTML = `
        <div class="card" style="display:flex;flex-direction:column;gap:12px">
          ${c.ig ? `<div class="social"><img src="${face('happy')}" alt="">
            <div class="grow"><b>@${c.ig}</b><span class="muted">${L([`${c.name.zh}的 Instagram`, `${c.name.ko}의 인스타그램`])}</span></div>
            <a class="ig" href="https://www.instagram.com/${c.ig}/" target="_blank" rel="noopener">${L(['关注', '팔로우'])}</a></div>` : ''}
</div>
        ${official.length ? `<div class="card"><h3>📌 ${L([`${c.name.zh}已经发布的故事`, `${c.name.ko}가 올린 이야기`])}</h3>
          <div class="pins">${official.map(o => `<a class="pin" href="${NG.ROOT}character.html?id=${c.id}#${o.video ? 'shorts' : 'comics'}"><img src="${NG.ROOT}${o.img}" alt="" loading="lazy"><span>${o.video ? '▶ ' : ''}${L(o.type)}</span><b>${L(o.title)}</b></a>`).join('')}</div></div>` : ''}
        <div class="card">
          <h3>${L(['写今天的日记', '오늘의 일기 쓰기'])}</h3>
          <div class="chips">${TYPES.map(([k, n, i]) => `<button class="chip ${type === k ? 'is-on' : ''}" data-type="${k}">${i} ${L(n)}</button>`).join('')}</div>
          <div class="chips" style="margin-top:8px">${FACES.map(f => `<button class="chip ${stamp === f ? 'is-on' : ''}" data-face="${f}" aria-label="${f}"><img src="${face(f)}" alt=""></button>`).join('')}</div>
          <textarea class="input" id="txt" maxlength="140" style="margin-top:10px" placeholder="${esc(t(['奶熊今天……', '우유 곰은 오늘……']))}" data-ph-zh="奶熊今天……" data-ph-ko="우유 곰은 오늘……"></textarea>
          <div class="ph"><label class="btn btn--ghost" style="min-height:44px">📷 ${L(['加照片', '사진 추가'])}<input type="file" accept="image/*" id="file" hidden></label>
            ${photo ? `<img src="${photo}" alt=""><button class="icon-btn" id="rmph" aria-label="删除照片 / 사진 삭제">×</button>` : ''}</div>
          <button class="btn btn--main btn--wide btn--xl" id="go" style="margin-top:12px">${L(['记下来', '기록하기'])}</button>
        </div>
        <div class="chips">${[['all', ['全部', '전체'], '']].concat(TYPES).map(([k, n, i]) => `<button class="chip ${filter === k ? 'is-on' : ''}" data-filter="${k}">${i} ${L(n)} ${k === 'all' ? data.posts.length : data.posts.filter(p => p.type === k).length}</button>`).join('')}</div>
        ${list.length ? list.map(p => `<article class="post" data-id="${p.id}">
            <div class="post__h"><img src="${face('happy')}" alt=""><div><b>${L(c.name)}</b><small>${p.d} · <span class="tag2">${tName(p.type)[2]} ${L(tName(p.type)[1])}</span></small></div><img class="post__face" src="${face(p.face)}" alt=""></div>
            ${p.text ? `<p class="post__text">${esc(p.text)}</p>` : ''}
            ${p.photo ? `<img class="post__img" src="${p.photo}" alt="">` : ''}
            <div class="post__act"><button data-like class="${p.liked ? 'on' : ''}">♥ ${p.liked ? 1 : 0}</button><button data-share>↗ ${L(['分享到 Instagram', '인스타에 공유'])}</button><span class="grow"></span><button data-del aria-label="删除 / 삭제">🗑</button></div>
          </article>`).join('') : `<p class="muted center">${L(['还没有这一类的日记。', '이 종류의 일기는 아직 없어요.'])}</p>`}`;
      const tx = main.querySelector('#txt'); tx.value = draft; tx.addEventListener('input', () => { draft = tx.value; });
      main.querySelector('#file').addEventListener('change', e => { const f = e.target.files[0]; if (f) shrink(f).then(u => { photo = u; draw(); }); });
    }
    /* 照片缩到 640px 以内再存，避免把手机存储占满 */
    function shrink(file) {
      return new Promise(res => {
        const im = new Image(); im.onload = () => {
          const k = Math.min(1, 640 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
          cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(im.src); res(cv.toDataURL('image/jpeg', .72));
        }; im.onerror = () => res(null); im.src = URL.createObjectURL(file);
      });
    }
    const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    /* 1:1 分享卡（1080×1080，和小镇 Instagram 的正方形规格一致） */
    async function card(p) {
      const W = 1080, cv = document.createElement('canvas'); cv.width = cv.height = W; const x = cv.getContext('2d');
      const fam = getComputedStyle(document.body).fontFamily;
      x.fillStyle = c.tint; x.fillRect(0, 0, W, W);
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(60, 60, W - 120, W - 120, 48) : x.rect(60, 60, W - 120, W - 120); x.fill();
      const [fi, pi] = await Promise.all([loadImg(face(p.face)), p.photo ? loadImg(p.photo) : null]);
      const tp = TYPES.find(tt => tt[0] === p.type);
      x.fillStyle = c.deep; x.font = `800 44px ${fam}`; x.fillText(`${tp[2]} ${t(c.name)} · ${t(tp[1])}`, 120, 170);
      x.fillStyle = '#9A8F90'; x.font = `500 32px ${fam}`; x.fillText(p.d, 120, 220);
      if (fi) x.drawImage(fi, W - 300, 100, 180, 180 * fi.height / fi.width);
      let y = 300;
      if (pi) { const h = 420, w = Math.min(W - 240, h * pi.width / pi.height); x.save(); x.beginPath(); x.rect((W - w) / 2, y, w, h); x.clip(); x.drawImage(pi, (W - w) / 2, y, w, h); x.restore(); y += h + 40; }
      x.fillStyle = '#2A2426'; x.font = `600 ${pi ? 38 : 52}px ${fam}`;
      const lh = pi ? 54 : 74, maxW = W - 240; let line = '';
      for (const ch of (p.text || '')) {
        if (ch === '\n' || x.measureText(line + ch).width > maxW) { x.fillText(line, 120, y + lh); y += lh; line = ch === '\n' ? '' : ch; if (y > W - 220) break; } else line += ch;
      }
      if (line && y <= W - 220) x.fillText(line, 120, y + lh);
      x.fillStyle = c.deep; x.font = `700 32px ${fam}`; x.fillText(`${IG ? '@' + IG + ' · ' : ''}${t(['奶油动物镇', '크림 동물 마을'])}`, 120, W - 110);
      return cv;
    }
    async function share(p) {
      const cv = await card(p), caption = `${p.text || ''}\n\n#奶油动物镇 #${t(c.name)} @${IG}`;
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      const file = new File([blob], `${c.id}-${p.id}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {          // 手机：系统分享面板里选 Instagram
        try { await navigator.share({ files: [file], text: caption }); react('recorded', { line: NG.pick(NG.lines.shared) }); } catch (e) {}
        return;
      }
      if (window.AndroidBridge && AndroidBridge.saveImage) AndroidBridge.saveImage(cv.toDataURL('image/png'));
      else { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = file.name; a.click(); }
      try { await navigator.clipboard.writeText(caption); } catch (e) {}
      toast(['卡片已保存、文字已复制，正在打开 Instagram', '카드 저장 · 문구 복사 완료, 인스타그램을 열어요']);
      setTimeout(() => IG && window.open(`https://www.instagram.com/${IG}/`, '_blank'), 900);
      react('recorded', { line: NG.pick(NG.lines.shared) });
    }
    function streak() { const s = new Set(data.posts.map(p => p.d)); let n = 0; const d = new Date(); while (s.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); } return n; }
    main.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.type) { type = b.dataset.type; draw(); return; }
      if (b.dataset.face) { stamp = b.dataset.face; NG.setFace(stamp); draw(); return; }
      if (b.dataset.filter) { filter = b.dataset.filter; draw(); return; }
      if (b.id === 'rmph') { photo = null; draw(); return; }
      if (b.id === 'go') {
        const v = draft.trim(); if (!v && !photo) { toast(['写一句话或加一张照片吧', '한 줄 쓰거나 사진을 붙여 줘']); return; }
        const first = !data.posts.some(p => p.d === dayKey());
        data.posts.unshift({ id: Date.now().toString(36), d: dayKey(), type, face: stamp, text: v.slice(0, 140), photo, liked: false });
        if (!save(data)) { data.posts.shift(); return; }
        draft = ''; photo = null; data.last = dayKey(); save(data); filter = 'all'; draw();
        if (first && [3, 7, 14, 30].includes(streak())) react('done'); else react('recorded', { face: stamp });
        return;
      }
      const art = b.closest('[data-id]'); if (!art) return;
      const p = data.posts.find(x => x.id === art.dataset.id);
      if (b.hasAttribute('data-like')) { p.liked = !p.liked; save(data); draw(); if (p.liked) say(['嗯。（脸红）', '응. (얼굴 빨개짐)'], 'love', 'bounce'); }
      else if (b.hasAttribute('data-share')) share(p);
      else if (b.hasAttribute('data-del') && confirm(t(['删除这篇日记？', '이 일기를 지울까요?']))) { data.posts = data.posts.filter(x => x !== p); save(data); draw(); }
    });
    draw();
    return data.posts.length > 0;
  }

  /* ===================================================== sleep 睡眠侦查（岳耀森）
     睡前点「我要睡了」，醒来点「我醒了」；忘了点可以手动补记。
     记录：几点睡、几点醒、睡了多久、睡得怎么样；最近 7 天柱状图 + 侦查报告。不扣分。 */
  function sleep() {
    data.nights = data.nights || [];
    const Q = [['sleep', ['很香', '꿀잠']], ['happy', ['还行', '괜찮음']], ['surprised', ['醒了几次', '몇 번 깸']], ['sad', ['没睡好', '잘 못 잠']]];
    let quality = 'happy', ask = null, manual = false, tBed = '23:30', tWake = '07:30';
    const hm = ts => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    const dur = n => (n.end - n.start) / 36e5;
    const fmtH = h => { const m = Math.round(h * 60); return NG.lang() === 'ko' ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${Math.floor(m / 60)} 小时 ${m % 60} 分`; };
    const bedMin = ts => { const d = new Date(ts); let m = d.getHours() * 60 + d.getMinutes(); if (m < 12 * 60) m += 24 * 60; return m; };   // 凌晨算作前一晚之后
    const clock = m => { m = Math.round(m) % (24 * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    function add(start, end, q) {
      const n = { id: Date.now().toString(36), start, end, q, d: dayKey(new Date(end)) };
      data.nights = data.nights.filter(x => x.d !== n.d); data.nights.unshift(n); data.nights.sort((a, b) => b.end - a.end); data.nights = data.nights.slice(0, 120);
      data.last = dayKey(); save(data);
      const h = dur(n);
      if (h >= 7 && h <= 10) react('done', { face: 'proud' });
      else if (h < 6) react('recorded', { line: NG.pick(NG.lines.short), face: 'sad' });
      else if (bedMin(start) >= 25 * 60) react('recorded', { line: NG.pick(NG.lines.late), face: 'surprised' });
      else react('recorded');
    }
    function report() {
      const week = data.nights.filter(n => (Date.now() - n.end) < 7 * 864e5);
      if (!week.length) return '';
      const avg = week.reduce((a, n) => a + dur(n), 0) / week.length;
      const bed = week.map(n => bedMin(n.start)), avgBed = bed.reduce((a, b) => a + b, 0) / bed.length;
      const spread = Math.max(...bed) - Math.min(...bed);
      const good = week.filter(n => n.q === 'sleep' || n.q === 'happy').length;
      const lines = [
        [`平均睡了 ${fmtH(avg)}`, `평균 ${fmtH(avg)} 잤어`],
        [`平均 ${clock(avgBed)} 睡着`, `평균 ${clock(avgBed)}에 잠들었어`],
        spread <= 60 ? ['入睡时间很规律 👍', '잠드는 시간이 아주 규칙적이야 👍'] : [`入睡时间前后差了 ${Math.round(spread / 60 * 10) / 10} 小时`, `잠드는 시간이 ${Math.round(spread / 60 * 10) / 10}시간 차이 나`],
        [`${week.length} 晚里有 ${good} 晚睡得不错`, `${week.length}번 중 ${good}번은 잘 잤어`]
      ];
      const verdict = avg >= 7 ? ['结论：睡眠充足。……哼，还行。', '결론: 수면 충분. …흥, 괜찮네.'] : avg >= 6 ? ['结论：再早睡一点点就完美了。', '결론: 조금만 일찍 자면 완벽해.'] : ['结论：最近有点缺觉，今晚早点休息吧。', '결론: 요즘 잠이 부족해. 오늘은 일찍 쉬자.'];
      return `<div class="card"><h3>🔍 ${L(['本周侦查报告', '이번 주 수사 보고서'])}</h3><ul class="list" style="gap:4px">${lines.map(l => `<li>· ${L(l)}</li>`).join('')}</ul><p style="margin:10px 0 0;font-weight:700;color: var(--deep-fg)">${L(verdict)}</p></div>`;
    }
    function draw() {
      const now = Date.now(), sl = data.sleeping;
      const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(dayKey(d)); }
      const wdN = { zh: ['日', '一', '二', '三', '四', '五', '六'], ko: ['일', '월', '화', '수', '목', '금', '토'] };
      const wd = k => { const [y, m, d] = k.split('-').map(Number); const w = new Date(y, m - 1, d).getDay(); return L([wdN.zh[w], wdN.ko[w]]); };
      const yday = new Date(); yday.setDate(yday.getDate() - 1);
      main.innerHTML = `
        <div class="card center">
          ${sl ? `<div class="big" style="font-size:28px">🌙 ${L(['睡眠中', '자는 중'])}</div><p class="muted">${L([`${hm(sl.start)} 开始 · 已经 ${fmtH((now - sl.start) / 36e5)}`, `${hm(sl.start)} 시작 · ${fmtH((now - sl.start) / 36e5)} 지남`])}</p>
                 <button class="btn btn--main btn--wide btn--xl" id="wake">☀️ ${L(['我醒了', '일어났어'])}</button>
                 <button class="btn btn--ghost btn--wide" id="cancel" style="margin-top:8px">${L(['点错了，取消', '잘못 눌렀어, 취소'])}</button>`
             : `<button class="btn btn--main btn--wide btn--xl" id="bed">🌙 ${L(['我要睡了', '이제 잘게'])}</button>
                 <button class="btn btn--ghost btn--wide" id="manual" style="margin-top:8px">✏️ ${L(['手动补记昨晚', '어젯밤 직접 적기'])}</button>`}
        </div>
        ${ask ? `<div class="card"><h3>${L(['睡得怎么样？', '잘 잤어?'])} · ${fmtH((ask.end - ask.start) / 36e5)}</h3>
          <div class="chips">${Q.map(([f, n]) => `<button class="chip ${quality === f ? 'is-on' : ''}" data-q="${f}"><img src="${face(f)}" alt="">${L(n)}</button>`).join('')}</div>
          <button class="btn btn--main btn--wide" id="saveQ" style="margin-top:12px">${L(['交给侦查员', '수사관에게 제출'])}</button></div>` : ''}
        ${manual ? `<div class="card"><h3>${L(['昨晚', '어젯밤'])} · ${dayKey(yday)}</h3>
          <div class="row"><label class="grow">${L(['几点睡', '잔 시간'])}<input class="input" type="time" id="tBed" value="${tBed}"></label>
          <label class="grow">${L(['几点醒', '깬 시간'])}<input class="input" type="time" id="tWake" value="${tWake}"></label></div>
          <div class="chips" style="margin-top:10px">${Q.map(([f, n]) => `<button class="chip ${quality === f ? 'is-on' : ''}" data-q="${f}"><img src="${face(f)}" alt="">${L(n)}</button>`).join('')}</div>
          <div class="row" style="margin-top:12px"><button class="btn btn--ghost" id="mCancel">${L(['取消', '취소'])}</button><button class="btn btn--main" id="mSave">${L(['登记', '등록'])}</button></div></div>` : ''}
        <div class="card"><h3>${L(['最近 7 天 · 小时', '최근 7일 · 시간'])}</h3>
          <div class="bars">${days.map(k => { const n = data.nights.find(x => x.d === k); const h = n ? dur(n) : 0; return `<div class="bars__col"><b style="font-size:11px;color: var(--deep-fg)">${h ? h.toFixed(1) : ''}</b><div class="bars__bar" style="height:${Math.min(100, h / 10 * 100)}%;${h && h < 6 ? 'opacity:.45' : ''}"></div><span>${wd(k)}</span></div>`; }).join('')}</div>
          <p class="muted" style="margin:6px 0 0">${L(['参考：大多数人每晚需要 7～9 小时', '참고: 대부분은 하룻밤 7~9시간이 필요해요'])}</p></div>
        ${report()}
        ${data.nights.length ? `<div class="card"><h3>${L(['睡眠档案', '수면 기록'])}</h3><ul class="list">${data.nights.slice(0, 10).map(n => `
          <li class="item" data-id="${n.id}"><img src="${face(n.q)}" alt="" style="width:36px;height:36px;object-fit:contain"><span class="item__text"><b>${n.d.slice(5)}</b> · ${hm(n.start)} → ${hm(n.end)}<br><span class="muted">${fmtH(dur(n))}</span></span><button class="icon-btn" data-del aria-label="删除 / 삭제">×</button></li>`).join('')}</ul></div>` : ''}`;
    }
    main.addEventListener('input', e => { if (e.target.id === 'tBed') tBed = e.target.value; if (e.target.id === 'tWake') tWake = e.target.value; });
    main.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.q) { quality = b.dataset.q; draw(); return; }
      if (b.id === 'bed') { data.sleeping = { start: Date.now() }; save(data); draw(); say(NG.pick(NG.lines.sleeping), 'sleep'); return; }
      if (b.id === 'cancel') { delete data.sleeping; save(data); draw(); say(['哼，取消了。', '흥, 취소했어.'], 'happy'); return; }
      if (b.id === 'wake') {
        const st = data.sleeping.start, en = Date.now();
        delete data.sleeping; save(data);
        if (en - st < 20 * 60000) { draw(); say(['才 20 分钟不到？这次就不记了。', '20분도 안 됐어? 이번엔 안 적을게.'], 'surprised'); return; }
        ask = { start: st, end: en }; quality = 'happy'; draw(); say(['醒啦。睡得怎么样？', '일어났구나. 잘 잤어?'], 'happy', 'bounce'); return;
      }
      if (b.id === 'saveQ') { add(ask.start, ask.end, quality); ask = null; draw(); return; }
      if (b.id === 'manual') { manual = true; quality = 'happy'; draw(); return; }
      if (b.id === 'mCancel') { manual = false; draw(); return; }
      if (b.id === 'mSave') {
        const [bh, bm] = tBed.split(':').map(Number), [wh, wm] = tWake.split(':').map(Number);
        const wake = new Date(); wake.setHours(wh, wm, 0, 0);
        const bed = new Date(wake); bed.setHours(bh, bm, 0, 0); if (bed >= wake) bed.setDate(bed.getDate() - 1);
        if (wake - bed > 16 * 36e5) { toast(['时间好像不对，检查一下？', '시간이 이상해. 확인해 줄래?']); return; }
        manual = false; add(+bed, +wake, quality); draw(); return;
      }
      if (b.hasAttribute('data-del')) { const id = b.closest('[data-id]').dataset.id; data.nights = data.nights.filter(n => n.id !== id); save(data); draw(); }
    });
    draw();
    if (data.sleeping) setTimeout(() => say(['还在睡眠中……醒了记得点「我醒了」。', '아직 자는 중… 일어나면 「일어났어」 눌러.'], 'sleep'), 2800);
    return data.nights.length > 0 || !!data.sleeping;
  }

  /* ===================================================== dress 储藏室衣橱（马祖豪的想法）
     QQ 秀式换装：先选一套衣服（9 套 + 原本的样子），再叠帽子、眼镜、颈部、手持、贴纸和背景。
     拖动配件可以微调位置；搭配可以存 3 套进衣柜，也能拍成 1:1 照片分享。 */
  function dress() {
    const A = NG.appCfg;
    document.body.classList.add('is-dress');
    const ITEMS = {
      hat: ['', '🎩', '👒', '🎓', '👑', '🧢', '🎀', '🍄'],
      glasses: ['', '🕶️', '👓', '🥸'],
      neck: ['', '🎀', '🧣', '📿', '🏅', '🌼'],
      hand: ['', '🌰', '🔑', '🎈', '🌂', '💐', '🧁', '📦'],
      sticker: ['', '✨', '💕', '⭐', '💤', '🌈']
    };
    const CATS = [['outfit', ['衣服', '옷'], '👕'], ['hat', ['帽子', '모자'], '🎩'], ['glasses', ['眼镜', '안경'], '👓'], ['neck', ['颈部', '목'], '🎀'],
      ['hand', ['手持', '손'], '🎈'], ['sticker', ['贴纸', '스티커'], '✨'], ['bg', ['背景', '배경'], '🖼️']];
    const BGS = [
      { n: ['奶油色', '크림'], css: `linear-gradient(180deg,#FFF8EC,${c.tint})` },
      { n: ['储藏室', '저장고'], css: 'repeating-linear-gradient(90deg,#E9CDA8 0 38px,#E2C298 38px 40px),linear-gradient(#E9CDA8,#E9CDA8)' },
      { n: ['樱花粉', '벚꽃'], css: 'radial-gradient(circle at 20% 25%,#fff 0 6px,transparent 7px),radial-gradient(circle at 75% 60%,#fff 0 5px,transparent 6px),radial-gradient(circle at 45% 85%,#fff 0 4px,transparent 5px),linear-gradient(160deg,#FFE3EA,#F7C6D3)' },
      { n: ['天空', '하늘'], css: 'linear-gradient(180deg,#BFE3F7,#EAF7FD)' },
      { n: ['森林', '숲'], img: 'assets/town/forest.jpg' },
      { n: ['小镇夜晚', '마을의 밤'], img: 'assets/town/night.jpg' }
    ];
    const SLOTS = ['hat', 'glasses', 'neck', 'hand', 'sticker'];
    const blank = () => ({ outfit: 0, hat: '', glasses: '', neck: '', hand: '', sticker: '', bg: 0, off: {} });
    data.look = data.look || blank(); data.closet = data.closet || [null, null, null];
    let cat = 'outfit', look = data.look;
    const base = () => look.outfit ? `${NG.ROOT}assets/${c.id}/outfit/${look.outfit}.png` : `${NG.ROOT}assets/${c.id}/hero.png`;
    const anchors = () => look.outfit ? A.outfitAnchors : A.anchors;
    const st = document.createElement('style');
    st.textContent = `
      .dr{position:relative;aspect-ratio:1;width:min(100%,42vh);margin:0 auto;border-radius:24px;overflow:hidden;box-shadow:0 8px 26px rgba(0,0,0,.08);touch-action:none;background-size:cover;background-position:center}
      .dr__fig{position:absolute;left:50%;bottom:4%;height:76%;transform:translateX(-50%);aspect-ratio:var(--ar);transition:opacity .2s}
      .dr__fig>img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 8px 10px rgba(0,0,0,.12));pointer-events:none;user-select:none;-webkit-user-drag:none}
      .dr__it{position:absolute;transform:translate(-50%,-50%);line-height:1;cursor:grab;user-select:none;-webkit-user-select:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.12));animation:popIn .3s ease-out}
      .dr__it.drag{cursor:grabbing;filter:drop-shadow(0 6px 8px rgba(0,0,0,.2))}
      @keyframes popIn{from{transform:translate(-50%,-50%) scale(.3);opacity:0}}
      .cats{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}
      .cats .chip{flex:none}
      .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
      .opt{aspect-ratio:1;border-radius:16px;background:var(--card);box-shadow:0 1px 6px rgba(0,0,0,.05);display:flex;align-items:center;justify-content:center;font-size:30px;border:2.5px solid transparent;padding:4px;overflow:hidden;position:relative}
      .opt.on{border-color:var(--deep);background:color-mix(in srgb,var(--tint) 55%,#fff)}
      .opt img{max-width:100%;max-height:100%;object-fit:contain}
      .opt small{position:absolute;left:0;right:0;bottom:3px;font-size:10px;text-align:center;color:var(--ink-2)}
      .opt.none{font-size:13px;color:var(--ink-2)}
      .closet{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
      .slot{border-radius:16px;background:var(--card);box-shadow:0 1px 6px rgba(0,0,0,.05);padding:8px;text-align:center;font-size:12px;color:var(--ink-2);min-height:96px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
      .slot img{height:56px;object-fit:contain}
      .is-dress .stage{flex-direction:row;gap:10px;padding:4px 16px}.is-dress .stage .char{width:64px;height:64px;margin:0;order:-1;flex:none}.is-dress .stage .bubble{flex:1;font-size:14px;text-align:left}.is-dress .stage .bubble::after{display:none}`;
    document.head.appendChild(st);
    function stage() {
      const bg = BGS[look.bg] || BGS[0], an = anchors(), ar = look.outfit ? '370/396' : '564/718';
      return `<div class="dr" id="dr" style="${bg.img ? `background-image:url(${NG.ROOT}${bg.img})` : `background:${bg.css}`}">
        <div class="dr__fig" id="fig" style="--ar:${ar}"><img src="${base()}" alt="">
          ${SLOTS.map(k => { if (!look[k]) return ''; const [x, y, sz] = an[k], o = look.off[k] || [0, 0];
            return `<span class="dr__it" data-slot="${k}" style="left:${(x + o[0]) * 100}%;top:${(y + o[1]) * 100}%;font-size:calc(var(--fw) * ${sz} * .62)">${look[k]}</span>`; }).join('')}
        </div></div>`;
    }
    function options() {
      if (cat === 'outfit') return [0, ...A.outfits.map((_, i) => i + 1)].map(i => `<button class="opt ${look.outfit === i ? 'on' : ''}" data-outfit="${i}" aria-label="${i ? t(A.outfits[i - 1]) : t(['原本的样子', '원래 모습'])}">
          <img src="${NG.ROOT}assets/${c.id}/${i ? `outfit/${i}.png` : 'hero.png'}" alt="" loading="lazy"></button>`).join('');
      if (cat === 'bg') return BGS.map((b, i) => `<button class="opt ${look.bg === i ? 'on' : ''}" data-bg="${i}" style="${b.img ? `background:url(${NG.ROOT}${b.img}) center/cover` : `background:${b.css}`}"><small style="background:rgba(255,255,255,.75)">${L(b.n)}</small></button>`).join('');
      return ITEMS[cat].map(e => `<button class="opt ${e ? '' : 'none'} ${look[cat] === e ? 'on' : ''}" data-item="${e}">${e || L(['不戴', '없음'])}</button>`).join('');
    }
    function draw() {
      main.innerHTML = `
        ${stage()}
        <p class="muted center" style="margin:-4px 0 0">${look.outfit ? L(A.outfits[look.outfit - 1]) : L(['原本的样子', '원래 모습'])} · ${L(['拖动配件可以调整位置', '소품을 끌어서 위치 조절'])}</p>
        <div class="cats">${CATS.map(([k, n, i]) => `<button class="chip ${cat === k ? 'is-on' : ''}" data-cat="${k}">${i} ${L(n)}</button>`).join('')}</div>
        <div class="grid">${options()}</div>
        <div class="row"><button class="btn grow" id="rand">🎲 ${L(['随机搭配', '랜덤 코디'])}</button><button class="btn grow" id="reset">↺ ${L(['全部脱下', '모두 벗기'])}</button></div>
        <div class="card"><h3>👗 ${L(['我的衣柜', '내 옷장'])}</h3>
          <div class="closet">${data.closet.map((s, i) => `<div class="slot">${s ? `<img src="${NG.ROOT}assets/${c.id}/${s.outfit ? `outfit/${s.outfit}.png` : 'hero.png'}" alt="">
            <div class="row" style="gap:4px"><button class="btn" style="min-height:36px;padding:0 10px;font-size:12px" data-wear="${i}">${L(['穿上', '입기'])}</button><button class="icon-btn" style="width:36px;height:36px;font-size:16px" data-clear="${i}" aria-label="清空 / 비우기">×</button></div>`
            : `<button class="btn btn--ghost" style="min-height:44px;padding:0 10px;font-size:13px;white-space:nowrap" data-store="${i}">+ ${L(['存这套', '저장'])}</button>`}</div>`).join('')}</div></div>
        <button class="btn btn--main btn--wide btn--xl" id="shot">📸 ${L(['拍一张 · 分享', '찰칵 · 공유'])}</button>`;
      fit(); bindDrag();
    }
    function fit() { const f = main.querySelector('#fig'); if (f) f.style.setProperty('--fw', f.clientWidth + 'px'); }
    function bindDrag() {
      const fig = main.querySelector('#fig');
      fig.querySelectorAll('.dr__it').forEach(el => {
        el.addEventListener('pointerdown', e => {
          e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('drag');
          const k = el.dataset.slot, r = fig.getBoundingClientRect(), o = look.off[k] || [0, 0], sx = e.clientX, sy = e.clientY;
          const move = ev => { const nx = o[0] + (ev.clientX - sx) / r.width, ny = o[1] + (ev.clientY - sy) / r.height; look.off[k] = [nx, ny];
            const [x, y] = anchors()[k]; el.style.left = (x + nx) * 100 + '%'; el.style.top = (y + ny) * 100 + '%'; };
          const up = () => { el.classList.remove('drag'); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); persist(); };
          el.addEventListener('pointermove', move); el.addEventListener('pointerup', up);
        });
      });
    }
    function persist() { data.look = look; data.last = dayKey(); save(data); }
    function wear(changed) { persist(); draw(); if (changed && Math.random() < .6) react('recorded'); }
    main.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cat) { cat = b.dataset.cat; draw(); return; }
      if (b.dataset.outfit != null) { look.outfit = +b.dataset.outfit; look.off = {}; wear(true); return; }
      if (b.dataset.bg != null) { look.bg = +b.dataset.bg; wear(false); return; }
      if (b.dataset.item != null) { look[cat] = look[cat] === b.dataset.item ? '' : b.dataset.item; delete look.off[cat]; wear(!!look[cat]); return; }
      if (b.id === 'rand') {
        const r = arr => arr[Math.floor(Math.random() * arr.length)];
        look = { outfit: Math.floor(Math.random() * (A.outfits.length + 1)), bg: Math.floor(Math.random() * BGS.length), off: {} };
        SLOTS.forEach(k => { look[k] = Math.random() < .55 ? r(ITEMS[k].filter(Boolean)) : ''; });
        persist(); draw(); react('recorded', { line: NG.pick(NG.lines.random), face: 'surprised' }); return;
      }
      if (b.id === 'reset') { look = blank(); persist(); draw(); say(['恢复原样啦，干干净净。', '원래대로 돌아왔어, 깔끔.'], 'happy'); return; }
      if (b.dataset.store != null) { data.closet[+b.dataset.store] = JSON.parse(JSON.stringify(look)); persist(); draw(); react('done', { line: NG.fill(NG.pick(NG.lines.done), { n: +b.dataset.store + 1 }) }); return; }
      if (b.dataset.wear != null) { look = JSON.parse(JSON.stringify(data.closet[+b.dataset.wear])); persist(); draw(); say(['换上了！', '갈아입었어!'], 'proud', 'bounce'); return; }
      if (b.dataset.clear != null) { data.closet[+b.dataset.clear] = null; persist(); draw(); return; }
      if (b.id === 'shot') shoot();
    });
    addEventListener('resize', fit);
    const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    async function shoot() {
      const S = 1080, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
      const bg = BGS[look.bg] || BGS[0];
      if (bg.img) { const im = await loadImg(NG.ROOT + bg.img); if (im) { const k = Math.max(S / im.width, S / im.height); x.drawImage(im, (S - im.width * k) / 2, (S - im.height * k) / 2, im.width * k, im.height * k); } }
      else { const g = x.createLinearGradient(0, 0, 0, S); const cols = (bg.css.match(/#[0-9A-Fa-f]{6}/g) || ['#FFF8EC', c.tint]); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[cols.length - 1]); x.fillStyle = g; x.fillRect(0, 0, S, S); }
      const im = await loadImg(base()); if (!im) return;
      const fh = S * .76, fw = fh * im.width / im.height, fx = (S - fw) / 2, fy = S * .96 - fh;
      x.save(); x.shadowColor = 'rgba(0,0,0,.12)'; x.shadowBlur = 20; x.shadowOffsetY = 10; x.drawImage(im, fx, fy, fw, fh); x.restore();
      const an = anchors();
      SLOTS.forEach(k => { if (!look[k]) return; const [ax, ay, sz] = an[k], o = look.off[k] || [0, 0];
        x.font = `${fw * sz * .62}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(look[k], fx + (ax + o[0]) * fw, fy + (ay + o[1]) * fh); });
      x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(0, S - 64, S, 64);
      x.fillStyle = c.deep; x.font = `700 30px ${getComputedStyle(document.body).fontFamily}`; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(`${t(c.name)} · ${t(A.name)}${c.ig ? '  @' + c.ig : ''}`, 32, S - 32);
      const blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], `${c.id}-look.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: `#奶油动物镇 #${t(c.name)}` }); } catch (e) {} return; }
      if (window.AndroidBridge && AndroidBridge.saveImage) { toast(AndroidBridge.saveImage(cv.toDataURL('image/png')) ? ['照片已存到相册', '사진을 앨범에 저장했어'] : ['这台手机暂时不能保存', '이 폰에선 저장이 안 돼요']); return; }
      const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = file.name; a.click();
      toast(['照片已保存', '사진을 저장했어']); say(['咔嚓！拍得真好看。', '찰칵! 잘 나왔다.'], 'proud', 'bounce');
    }
    draw();
    return !!data.last;
  }

  /* —— 启动 —— */
  const run = { mood, todo: () => list('todo'), idea: () => list('idea'), habit, water, lend, focus, diary, feed, sleep, dress }[mode];
  const res = run();
  const has = typeof res === 'object' ? res.has : res;
  NG.introCards(data, () => {
    greet(data.last, has);
    if (typeof res === 'object' && res.worried && has) setTimeout(() => react('worried'), 2600);
  });
})();
