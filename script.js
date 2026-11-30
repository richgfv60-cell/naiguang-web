/* ==========================================================================
   奶油动物镇 · 页面功能
   --------------------------------------------------------------------------
   这里负责：生成页面、语言切换、滚动动画、点击放大等。
   ★ 想改文字请去 data.js，这个文件一般不需要动 ★
   ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p, start, end) => clamp((p - start) / (end - start));   // 把进度映射到某个区间
const easeOut = t => 1 - Math.pow(1 - t, 3);                            // 缓出曲线
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const byId = id => CHARACTERS.find(c => c.id === id);

/* 图片路径 */
const img = (c, file) => `assets/${c.id}/${file}`;
const hero = c => img(c, 'hero.png');

/* --------------------------------------------------------------------------
   语言
   - L(文字)：同时输出中文和韩文两份，CSS 只显示当前语言那份
   - tx(文字)：只取当前语言的纯文字（用于图片说明等）
   -------------------------------------------------------------------------- */
function getLang() {
  return document.documentElement.dataset.lang === 'ko' ? 'ko' : 'zh';
}
function setLang(lang) {
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang === 'ko' ? 'ko' : 'zh-CN';
  try { localStorage.setItem('lang', lang); } catch (e) { /* 浏览器不允许存储时忽略 */ }
}
function L(v, tag = 'span') {
  if (v == null) return '';
  if (typeof v !== 'object') return String(v);
  return `<${tag} class="l-zh" lang="zh-CN">${v.zh}</${tag}><${tag} class="l-ko" lang="ko">${v.ko}</${tag}>`;
}
/* 两种语言各是一个列表时：每种语言分别生成一组 */
function Llist(v, render, tag = 'div', cls = '') {
  return ['zh', 'ko'].map(k =>
    `<${tag} class="l-${k}${cls ? ' ' + cls : ''}" lang="${k === 'ko' ? 'ko' : 'zh-CN'}">${v[k].map(render).join('')}</${tag}>`
  ).join('');
}
/* 小应用的文字是 [中文, 한국어] 数组，转成 {zh, ko} */
function arr2(v) { return Array.isArray(v) ? { zh: v[0], ko: v[1] } : v; }
function tx(v) { return v == null ? '' : typeof v === 'object' ? v[getLang()] : String(v); }
function both(v) { return typeof v === 'object' ? `${v.zh} ${v.ko}` : String(v); }

/* --------------------------------------------------------------------------
   滚动动画引擎
   - 窗口大小变化时，每个「场景」记录自己在页面上的位置
   - 滚动时只读 scrollY，在同一帧里统一改 transform / opacity → 稳定 60fps
   -------------------------------------------------------------------------- */
const scenes = [];
let ticking = false;
function addScene(scene) { scenes.push(scene); }
function measureAll() {
  const y = window.scrollY;
  scenes.forEach(s => {
    const r = s.el.getBoundingClientRect();
    s.top = r.top + y;
    s.height = r.height;
  });
}
function updateAll() {
  ticking = false;
  if (reduceMotion.matches) return;
  const y = window.scrollY, vh = window.innerHeight;
  scenes.forEach(s => s.update(y, vh));
}
function requestUpdate() {
  if (!ticking) { ticking = true; requestAnimationFrame(updateAll); }
}
function startEngine() {
  measureAll();
  updateAll();
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', () => { measureAll(); requestUpdate(); });
  window.addEventListener('load', () => { measureAll(); requestUpdate(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { measureAll(); requestUpdate(); }).observe(document.body);
  reduceMotion.addEventListener?.('change', () => {
    if (reduceMotion.matches) $$('[style*="transform"], [style*="opacity"]').forEach(el => { el.style.transform = ''; el.style.opacity = ''; });
    requestUpdate();
  });
}
/* 吸顶舞台的进度：0 = 刚吸顶，1 = 即将离开 */
const stickyProgress = (s, y, vh) => clamp((y - s.top) / Math.max(1, s.height - vh));
/* 普通元素进入屏幕的进度：0 = 刚从底部出现，1 = 走完 span 个屏幕高度 */
const enterProgress = (s, y, vh, span = 0.9) => clamp((y + vh - s.top) / (vh * span));

/* --------------------------------------------------------------------------
   滚动淡入：元素进入屏幕时加 .is-in，结束后移除标记，让悬停动画恢复正常
   -------------------------------------------------------------------------- */
function initReveal() {
  const els = $$('[data-reveal]');
  if (!('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('is-in');
      io.unobserve(el);
      const delay = parseFloat(getComputedStyle(el).getPropertyValue('--d')) || 0;
      setTimeout(() => { el.removeAttribute('data-reveal'); el.classList.remove('is-in'); }, 1200 + delay * 1000);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  els.forEach(el => io.observe(el));
}

/* --------------------------------------------------------------------------
   逐字点亮：data-scrub-text 里的文字随滚动一个字一个字变亮
   -------------------------------------------------------------------------- */
function initScrubText() {
  $$('[data-scrub-text]').forEach(el => {
    const groups = $$('.l-zh, .l-ko', el);
    const targets = groups.length ? groups : [el];
    const sets = targets.map(t => {
      const text = t.textContent;
      t.textContent = '';
      t.classList.add('scrub-text');
      t.setAttribute('aria-label', text);
      return Array.from(text).map(ch => {
        const span = document.createElement('span');
        span.className = 'ch';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = ch;
        t.appendChild(span);
        return span;
      });
    });
    let last = -1;
    addScene({
      el,
      update(y, vh) {
        const p = clamp((y + vh * 0.85 - this.top) / (this.height + vh * 0.5));
        if (Math.abs(p - last) < 0.002) return;
        last = p;
        sets.forEach(chars => {
          const lit = p * chars.length;
          chars.forEach((c, i) => { c.style.opacity = (0.18 + 0.82 * clamp(lit - i)).toFixed(3); });
        });
      }
    });
  });
}

/* --------------------------------------------------------------------------
   导航栏
   -------------------------------------------------------------------------- */
/* --------------------------------------------------------------------------
   夜间模式：点按钮后，新主题从按钮的位置画圆铺满整页（像 Telegram 那样）
   不支持 View Transitions 的浏览器：颜色柔和过渡
   -------------------------------------------------------------------------- */
function toggleTheme(btn) {
  const dark = document.documentElement.dataset.theme !== 'dark';
  const apply = () => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
    $('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12131B' : (document.body.dataset.page === 'character' && currentChar ? currentChar.tint : '#FBF8F2'));
  };
  const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('theme-anim'); apply(); setTimeout(() => document.documentElement.classList.remove('theme-anim'), 600); return;
  }
  document.startViewTransition(apply).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.22,.61,.36,1)', pseudoElement: '::view-transition-new(root)' });
  });
}

function renderNav(prefix = '') {
  const n = UI.nav;
  $('#nav').innerHTML = `
    <div class="nav__inner">
      <a class="nav__logo" href="index.html">${L(TOWN.name)}</a>
      <nav class="nav__links" aria-label="主导航">
        <a href="${prefix}#world">${L(n.world)}</a>
        <a href="${prefix}#characters">${L(n.characters)}</a>
        <a href="${prefix}#apps">${L({ zh: '应用', ko: '앱' })}</a>
        <a href="${prefix}#game">${L({ zh: '小游戏', ko: '게임' })}</a>
        <a href="${prefix}#making">${L(n.making)}</a>
        <a href="${prefix}#team">${L(n.team)}</a>
        <a href="${prefix.replace(/index\.html$/, '')}demo.html">▶ ${L({ zh: '演示', ko: '데모' })}</a>
      </nav>
      <button class="theme-btn" type="button" aria-label="夜间模式 / 다크 모드" title="夜间模式 / 다크 모드">
        <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>
        <svg class="moon" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z"/></svg>
      </button>
      <button class="lang-btn" type="button" aria-label="切换语言 / 언어 변경"><span>中</span><span>한</span></button>
      <button class="nav__toggle" type="button" aria-label="菜单" aria-expanded="false"><span></span><span></span></button>
    </div>`;
  const nav = $('#nav');
  $('.nav__toggle', nav).addEventListener('click', e => {
    const open = nav.classList.toggle('is-open');
    e.currentTarget.setAttribute('aria-expanded', open);
  });
  $$('.nav__links a', nav).forEach(a => a.addEventListener('click', () => nav.classList.remove('is-open')));
  $('.theme-btn', nav).addEventListener('click', e => toggleTheme(e.currentTarget));
  $('.lang-btn', nav).addEventListener('click', () => {
    setLang(getLang() === 'zh' ? 'ko' : 'zh');
    if (document.body.dataset.page === 'character') setCharacterTitle();
  });
}

/* --------------------------------------------------------------------------
   小提示 + 复制
   -------------------------------------------------------------------------- */
let toastTimer;
function toast(msg) {
  let el = $('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), 1600);
}
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); } finally { ta.remove(); }
  return Promise.resolve();
}

/* --------------------------------------------------------------------------
   灯箱：点击图片放大、下载、左右切换（键盘 ← → Esc 也可以）
   用法：给图片外层加 data-zoom="组名"，同组图片可以左右切换
   -------------------------------------------------------------------------- */
const lightbox = {
  items: [], index: 0, el: null,
  build() {
    this.el = document.createElement('div');
    this.el.className = 'lightbox';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = `
      <button class="lb-btn lightbox__close" aria-label="关闭">×</button>
      <img class="lightbox__img" alt="">
      <div class="lightbox__bar">
        <button class="lb-btn" data-lb="prev" aria-label="上一张">‹</button>
        <span class="lightbox__caption"></span>
        <button class="lb-btn" data-lb="next" aria-label="下一张">›</button>
        <a class="lb-btn lb-btn--dark" data-lb="download" download>${L(UI.download)}</a>
      </div>`;
    document.body.appendChild(this.el);
    this.el.addEventListener('click', e => {
      const act = e.target.closest('[data-lb]')?.dataset.lb;
      if (act === 'prev') this.go(-1);
      else if (act === 'next') this.go(1);
      else if (e.target === this.el || e.target.closest('.lightbox__close')) this.close();
    });
    document.addEventListener('keydown', e => {
      if (!this.el.classList.contains('is-open')) return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowLeft') this.go(-1);
      if (e.key === 'ArrowRight') this.go(1);
    });
  },
  open(items, index) {
    if (!this.el) this.build();
    this.items = items; this.index = index;
    this.render();
    this.el.classList.add('is-open');
    this.el.setAttribute('aria-hidden', 'false');
    $('.lightbox__close', this.el).focus();
  },
  close() { this.el.classList.remove('is-open'); this.el.setAttribute('aria-hidden', 'true'); },
  go(step) { this.index = (this.index + step + this.items.length) % this.items.length; this.render(); },
  render() {
    const it = this.items[this.index];
    const im = $('.lightbox__img', this.el);
    im.src = it.src; im.alt = it.caption;
    $('.lightbox__caption', this.el).textContent = it.caption;
    const dl = $('[data-lb="download"]', this.el);
    dl.href = it.src;
    dl.setAttribute('download', it.src.split('/').slice(-2).join('_'));
    $$('[data-lb="prev"], [data-lb="next"]', this.el).forEach(b => { b.style.visibility = this.items.length > 1 ? '' : 'hidden'; });
  }
};
function initZoom() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-zoom]');
    if (!t) return;
    const group = $$(`[data-zoom="${t.dataset.zoom}"]`);
    const items = group.map(g => ({ src: g.dataset.src, caption: tx(JSON.parse(g.dataset.caption)) }));
    lightbox.open(items, group.indexOf(t));
  });
}
/* 生成一个可放大的元素属性 */
const zoomAttrs = (group, src, caption) =>
  `data-zoom="${group}" data-src="${src}" data-caption='${JSON.stringify(caption).replace(/'/g, '&#39;')}'`;


/* ==========================================================================
   首页
   ========================================================================== */
function renderHome() {
  const T = TOWN, W = T.world, P = T.purpose, C = T.classify, U = T.users, F = T.platform, A = T.ai, S = T.style;
  const charsInOrder = CHARACTERS;

  $('#app').innerHTML = `
  <!-- ============ 1. 开场 ============ -->
  <section class="intro" id="intro">
    <div class="intro__stage">
      <div class="intro__glow"></div>
      <div class="intro__title">
        <p class="intro__en">${T.en}</p>
        <h1 class="intro__h1">${L(T.name)}</h1>
        <p class="intro__sub">${L(T.tagline)}</p>
      </div>
      <div class="intro__caption">
        <h2 class="headline">${L(T.castTitle)}</h2>
        <p class="lead">${L(T.castLine)}</p>
      </div>
      <ul class="intro__cast">
        ${charsInOrder.map(c => `<li class="cast__item"><img src="${hero(c)}" alt="${both(c.name)}"><span>${L(c.name)}</span></li>`).join('')}
      </ul>
      <div class="intro__hint">${L(UI.scroll)}</div>
    </div>
  </section>

  <!-- ============ 2. 世界观 ============ -->
  <div class="night" id="world">
    <section class="section">
      <div class="container">
        <span class="eyebrow" data-reveal>${L(UI.nav.world)}</span>
        <p class="headline headline--md" data-scrub-text>${L(W.oneLine)}</p>
      </div>
    </section>

    <section class="bleed" id="bleed">
      <div class="bleed__stage">
        <div class="bleed__frame"><img src="assets/town/night.jpg" alt="${both(T.name)}"></div>
        <div class="bleed__caption">
          <h2 class="headline">${L(W.enterTitle)}</h2>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <span class="eyebrow" data-reveal>${L(W.enterTitle)}</span>
        <p class="headline headline--md" data-reveal>${L({ zh: '闭园之后，倒走三步。', ko: '폐장 후, 뒤로 세 걸음.' })}</p>
        <p class="lead" data-reveal>${L(W.enter)}</p>

        <div class="block-gap">
          <span class="eyebrow" data-reveal>${L({ zh: '禁忌 · 迷信', ko: '금기 · 미신' })}</span>
          <div class="grid-3">
            ${W.taboos.map((t, i) => `
              <div class="taboo" data-reveal style="--d:${i * 0.1}s">
                <div class="taboo__no">0${i + 1}</div>
                <p class="taboo__text">${L(t)}</p>
              </div>`).join('')}
          </div>
          <div class="cost" data-reveal>
            <div>
              <span class="eyebrow">${L({ zh: '代价', ko: '대가' })}</span>
              <p class="cost__text">${L(W.cost)}</p>
            </div>
            <div class="swatch-mini">
              ${W.colors.map(c => `<div><i style="background:${c.hex}"></i>${L(c.name)}</div>`).join('')}
            </div>
          </div>
        </div>

        <div class="block-gap">
          <span class="eyebrow" data-reveal>${L({ zh: '每位居民的奇怪性质', ko: '주민들의 이상한 성질' })}</span>
          <h2 class="headline headline--md" data-reveal>${L({ zh: '一种小动物，加一种说不清的体质。', ko: '작은 동물 하나, 그리고 설명할 수 없는 체질 하나.' })}</h2>
          <div class="quirks block-gap">
            ${CHARACTERS.map((c, i) => `
              <div class="quirk" data-reveal style="--d:${(i % 2) * 0.08}s">
                <img src="${hero(c)}" alt="" loading="lazy">
                <div><div class="quirk__name">${L(c.name)}</div><div class="quirk__text">${L(c.quirk)}</div></div>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </section>
  </div>

  <!-- ============ 3. 角色目的 ============ -->
  <section class="section" id="purpose" style="--c-deep:#B07A6C;--c-tint:#F9DFDA">
    <div class="container">
      <span class="eyebrow" data-reveal>${L({ zh: '角色目的', ko: '캐릭터 목적' })}</span>
      <h2 class="headline" data-reveal>${L(P.summary)}</h2>
      <div class="block-gap">
        <span class="eyebrow" data-reveal>${L({ zh: '情感契约', ko: '정서적 계약' })}</span>
        <p class="contract" data-scrub-text>${L(P.contract)}</p>
      </div>
      <div class="grid-2 block-gap">
        <div class="panel" data-reveal>
          <div class="panel__label">${L({ zh: '我们不会说', ko: '우리가 하지 않는 말' })}</div>
          <ul class="words words--no" style="margin-top:12px">${P.dont.map(w => `<li>${L(w)}</li>`).join('')}</ul>
        </div>
        <div class="panel" data-reveal style="--d:.1s">
          <div class="panel__label">${L({ zh: '我们会说', ko: '우리가 하는 말' })}</div>
          <ul class="words words--yes" style="margin-top:12px">${P.say.map(w => `<li>${L(w)}</li>`).join('')}</ul>
        </div>
      </div>
      <div class="steps block-gap">
        ${P.funnel.map((s, i) => `
          <div class="panel step" data-reveal style="--d:${i * 0.1}s">
            <div class="step__no">STEP ${i + 1}</div>
            <div class="panel__title">${L(s.title)}</div>
            <p class="panel__text">${L(s.text)}</p>
          </div>`).join('')}
      </div>
    </div>
  </section>

  <!-- ============ 4. 角色分类 ============ -->
  <section class="section section--white" id="classify" style="--c-deep:#B07A6C;--c-tint:#F9DFDA">
    <div class="container">
      <span class="eyebrow" data-reveal>${L({ zh: '角色分类', ko: '캐릭터 분류' })}</span>
      <h2 class="headline" data-reveal>${L(C.summary)}</h2>
      <div class="grid-4 block-gap">
        <div data-reveal>
          <div class="stat__big stat__big--sm">${C.human}</div>
          <div class="stat__label">${L({ zh: '拟人化程度', ko: '의인화 정도' })}</div>
          <p class="stat__text">${L(C.humanDetail)}</p>
        </div>
        <div data-reveal style="--d:.08s">
          <div class="stat__big stat__big--sm">2.5<small>${L({ zh: '头身', ko: '등신' })}</small></div>
          <div class="stat__label">${L({ zh: '全员统一头身比例', ko: '전원 통일 등신 비율' })}</div>
          <div class="ratio">
            <span style="height:${C.ratio[0] * 44}px">${L({ zh: '头 1', ko: '머리 1' })}</span>
            <span style="height:${C.ratio[1] * 44}px">${L({ zh: '躯干 1', ko: '몸통 1' })}</span>
            <span style="height:${C.ratio[2] * 44}px">${L({ zh: '腿 0.5', ko: '다리 0.5' })}</span>
          </div>
        </div>
        <div data-reveal style="--d:.16s">
          <div class="stat__label">${L({ zh: '行动范围', ko: '행동 범위' })}</div>
          <p class="stat__text">${L(C.range)}</p>
        </div>
        <div data-reveal style="--d:.24s">
          <div class="stat__label">${L({ zh: '自我投射', ko: '자기 투영' })}</div>
          <p class="stat__text">${L(C.projection)}</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ============ 5. 目标用户 ============ -->
  <section class="section" id="users" style="--c-deep:#5E6E8C;--c-tint:#DCE3EF">
    <div class="container">
      <span class="eyebrow" data-reveal>${L({ zh: '目标用户', ko: '사용자 타깃' })}</span>
      <h2 class="headline headline--md" data-reveal>${L(U.summary)}</h2>
      <div class="layers block-gap">
        ${U.layers.map((l, i) => `
          <div class="layer" data-reveal style="--w:${100 - i * 6}%;--a:${30 + i * 15}%;--d:${i * 0.06}s">
            <div class="layer__name">${L(l.name)}</div>
            <div class="layer__who">${L(l.who)}</div>
            <div class="layer__moment">${L(l.moment)}</div>
          </div>`).join('')}
      </div>
      <div class="persona block-gap">
        <div class="panel" data-reveal>
          <div class="panel__label">${L({ zh: '代表人物', ko: '페르소나' })}</div>
          <div class="panel__title">${L(U.personaTitle)}</div>
          <p class="panel__text">${L(U.persona)}</p>
        </div>
        <div class="panel" data-reveal style="--d:.1s">
          <div class="panel__label">${L({ zh: '付费原因', ko: '구매 이유' })}</div>
          <p class="panel__title">${L(U.payReason)}</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ============ 6. 平台 ============ -->
  <section class="section section--white" id="platform" style="--c-deep:#5E6E8C;--c-tint:#DCE3EF">
    <div class="container">
      <span class="eyebrow" data-reveal>${L({ zh: '平台', ko: '플랫폼' })}</span>
      <h2 class="headline headline--md" data-reveal>${L(F.summary)}</h2>
      <div class="grid-3 block-gap">
        ${F.stats.map((s, i) => `
          <div data-reveal style="--d:${i * 0.08}s">
            <div class="stat__big">${L(s.big)}</div>
            <div class="stat__label">${L(s.label)}</div>
          </div>`).join('')}
      </div>
      <p class="lead" data-reveal>${L({ zh: '亮点：', ko: '하이라이트: ' })}<strong>${L(F.highlight)}</strong></p>
      <div class="killer block-gap" data-reveal="scale">
        <span class="eyebrow">${L({ zh: '杀手功能', ko: '킬러 기능' })}</span>
        <div class="killer__name">「${L(F.killerName)}」</div>
        <p class="killer__text">${L(F.killer)}</p>
      </div>
      <div class="steps block-gap">
        ${F.steps.map((s, i) => `
          <div class="panel step" data-reveal style="--d:${i * 0.1}s">
            <div class="step__no">${L({ zh: '扩展顺序', ko: '확장 순서' })} ${i + 1}</div>
            <div class="panel__title">${L(s)}</div>
          </div>`).join('')}
      </div>
    </div>
  </section>

  <!-- ============ 7. 小镇日常十件事 ============ -->
  <section class="section" id="daily">
    <div class="container--wide">
      <div class="container">
        <span class="eyebrow" data-reveal style="--c-deep:#B07A6C">${L({ zh: '小镇每天必需的 10 件事', ko: '마을에 매일 필요한 일 10가지' })}</span>
        <h2 class="headline headline--md" data-reveal>${L(T.dailyTitle)}</h2>
      </div>
      <div class="daily block-gap">
        ${T.daily.map((d, i) => {
          const c = d.owner && byId(d.owner);
          return `
          <div class="task${c ? '' : ' is-vacant'}" data-reveal style="--d:${(i % 5) * 0.06}s${c ? `;--c-deep:${c.deep}` : ''}">
            <div class="task__no">${String(i + 1).padStart(2, '0')}</div>
            <p class="task__text">${L(d.text)}</p>
            <div class="task__who">${c ? `<img src="${hero(c)}" alt="" loading="lazy">${L(c.name)}` : L(UI.vacant)}</div>
          </div>`;
        }).join('')}
      </div>
    </div>
  </section>

  <!-- ============ 8. 角色墙 ============ -->
  <section class="section section--tight" id="characters">
    <div class="container--wide">
      <div class="hero-img" data-reveal="scale"><img src="assets/town/forest.jpg" alt="${both(T.name)}" loading="lazy"></div>
      <div class="container block-gap">
        <span class="eyebrow" data-reveal style="--c-deep:#B07A6C">${L(UI.nav.characters)}</span>
        <h2 class="headline" data-reveal>${L({ zh: '认识一下，<br>镇上的八位居民。', ko: '마을의 여덟 주민을<br>소개할게요.' })}</h2>
      </div>
      <div class="wall block-gap">
        ${CHARACTERS.map((c, i) => `
          <a class="card" href="character.html?id=${c.id}" data-reveal style="--d:${(i % 4) * 0.08}s;--c-tint:${c.tint};--c-deep:${c.deep}">
            <span class="card__no">NO.${c.no}</span>
            <h3 class="card__name">${L(c.name)}</h3>
            <p class="card__role">${L(c.role)} · ${L(c.word)}</p>
            <div class="card__img"><img src="${hero(c)}" alt="${both(c.name)}" loading="lazy"></div>
            <span class="card__more">${L(UI.more)}</span>
          </a>`).join('')}
      </div>
    </div>
  </section>

  <!-- ============ 9. 小镇应用（第 4 周：用角色做我的应用） ============ -->
  ${typeof APPS === 'object' ? `
  <section class="section section--white" id="apps">
    <div class="container">
      <span class="eyebrow" data-reveal style="--c-deep:#B07A6C">${L({ zh: '小镇应用', ko: '마을 앱' })}</span>
      <h2 class="headline" data-reveal>${L({ zh: '居民们，<br>走进你的一天。', ko: '주민들이<br>너의 하루로 들어가요.' })}</h2>
      <p class="lead" data-reveal>${L({ zh: '每位居民都有自己的房间，里面挂着一个记录型应用和一个游戏型小应用。可以添加到手机主屏幕，记录只保存在你的手机里。', ko: '주민마다 자기 방이 있고, 기록형 앱 하나와 놀이형 미니앱 하나가 걸려 있어요. 홈 화면에 추가할 수 있고, 기록은 내 폰에만 저장돼요.' })}</p>
      <div class="trip-card block-gap" id="game" data-reveal="scale">
        <img src="trip/icon-192.png" alt="" loading="lazy">
        <div class="trip-card__t">
          <small>${L({ zh: '小游戏 · 放置旅行', ko: '미니게임 · 방치형 여행' })}</small>
          <b>${L({ zh: '奶油镇 · 出门去', ko: '크림 마을 · 다녀올게' })}</b>
          <span>${L({ zh: '选一位居民住进手机。收三叶草、准备便当，TA 会自己出门旅行，寄明信片、带特产回来。', ko: '주민 한 명을 골라 폰에 데려와요. 클로버를 모아 도시락을 챙겨 주면 혼자 여행을 떠나 엽서와 기념품을 보내요.' })}</span>
          <span class="trip-card__btns"><a class="trip-card__btn" href="trip/">${L({ zh: '网页版直接玩', ko: '웹에서 바로 하기' })} ›</a>
          <a class="trip-card__btn trip-card__btn--ghost" href="trip/cream-trip.apk" download>${L({ zh: '下载安卓 APK', ko: '안드로이드 APK 받기' })} ↓</a>
          <button type="button" class="trip-card__btn trip-card__btn--ghost" data-trip-install aria-expanded="false">📲 ${L({ zh: '放到主屏幕', ko: '홈 화면에 추가' })}</button></span>
          <div class="trip-install" hidden>
            <ol>${/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
              ? `<li>${L({ zh: '用 Safari 点下面的「打开游戏」', ko: 'Safari에서 아래 「게임 열기」 누르기' })}</li><li>${L({ zh: '点底部的「分享」按钮 ⬆️', ko: '아래쪽 「공유」 버튼 ⬆️ 누르기' })}</li><li>${L({ zh: '选「添加到主屏幕」', ko: '「홈 화면에 추가」 선택' })}</li>`
              : `<li>${L({ zh: '用 Chrome 点下面的「打开游戏」', ko: 'Chrome에서 아래 「게임 열기」 누르기' })}</li><li>${L({ zh: '点右上角 ⋮ 菜单', ko: '오른쪽 위 ⋮ 메뉴' })}</li><li>${L({ zh: '选「添加到主屏幕」或「安装应用」', ko: '「홈 화면에 추가」 또는 「앱 설치」 선택' })}</li>`}</ol>
            <p>${L({ zh: '主屏幕上会出现「出门去」图标，点开就是全屏的游戏，断网也能玩。安卓手机也可以直接下载上面的 APK。', ko: '홈 화면에 「出门去」 아이콘이 생기고, 누르면 전체 화면 게임이 열려요. 오프라인에서도 돼요. 안드로이드는 위의 APK를 받아도 돼요.' })}</p>
            <a class="trip-card__btn" href="trip/">${L({ zh: '打开游戏', ko: '게임 열기' })} ›</a>
          </div>
        </div>
      </div>
      <div class="apps-grid block-gap">
        ${CHARACTERS.map((c, i) => APPS[c.id] ? `
          <a class="app-room" href="characters/${c.id}/" data-reveal style="--d:${(i % 4) * 0.06}s;--c-tint:${c.tint};--c-deep:${c.deep}">
            <img class="app-room__icon" src="characters/${c.id}/icon-192.png" alt="" loading="lazy">
            <div class="app-room__text">
              <b>${L(c.name)}${L({ zh: '的房间', ko: '의 방' })}</b>
              <span>${L({ zh: appList(APPS[c.id]).map(([, a]) => a.name[0]).join(' · '), ko: appList(APPS[c.id]).map(([, a]) => a.name[1]).join(' · ') })}</span>
            </div>
            <span class="app-room__go">›</span>
          </a>` : '').join('')}
      </div>
      <div class="panel install-card block-gap" id="installCard" data-reveal></div>
    </div>
  </section>` : ''}

  <!-- ============ 10. 幕后 ============ -->
  <section class="section section--white" id="making" style="--c-deep:#B07A6C;--c-tint:#F9DFDA">
    <div class="container">
      <span class="eyebrow" data-reveal>${L({ zh: '幕后 · 与 AI 协作的方式', ko: '제작 과정 · AI와 일한 방식' })}</span>
      <h2 class="headline headline--md" data-reveal>${L(A.summary)}</h2>
    </div>
    <div class="container--wide block-gap">
      <div class="flow">
        ${A.flow.map((f, i) => `
          <div class="panel" data-reveal style="--d:${i * 0.08}s">
            <div class="panel__label">0${i + 1}</div>
            <div class="panel__title">${L(f.title)}</div>
            <p class="panel__text">${L(f.text)}</p>
          </div>`).join('')}
      </div>
    </div>
    <div class="container block-gap">
      <div class="grid-2">
        <div data-reveal>
          <span class="eyebrow">${L({ zh: '工具分工', ko: '도구별 역할' })}</span>
          <table class="table"><tbody>
            ${A.tools.map(t => `<tr><th>${L(t.name)}</th><td>${L(t.job)}</td></tr>`).join('')}
          </tbody></table>
        </div>
        <div data-reveal style="--d:.1s">
          <span class="eyebrow">${L({ zh: '使用检查清单', ko: '사용 체크리스트' })}</span>
          <ul class="checks">${A.checks.map(c => `<li>${L(c)}</li>`).join('')}</ul>
        </div>
      </div>
      <div class="block-gap" data-reveal>
        <span class="eyebrow">${L({ zh: '最常见的失败 → 修正', ko: '가장 흔했던 실패 → 수정' })}</span>
        <div class="fixline">
          <div class="panel"><div class="panel__label">${L({ zh: '失败', ko: '실패' })}</div><div class="panel__title">${L(A.fail)}</div></div>
          <div class="fixline__arrow">→</div>
          <div class="panel"><div class="panel__label">${L({ zh: '修正', ko: '수정' })}</div><div class="panel__title">${L(A.fix)}</div></div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="style" style="--c-deep:#B07A6C;--c-tint:#F9DFDA">
    <div class="container">
      <span class="eyebrow" data-reveal>${L({ zh: '风格比较与后续计划', ko: '스타일 비교와 다음 계획' })}</span>
      <h2 class="headline headline--md" data-reveal>${L(S.summary)}</h2>
    </div>
    <div class="container block-gap">
      <div class="grid-2" style="align-items:start">
        <figure class="panel zoomable" style="padding:0;overflow:hidden" data-reveal="scale" ${zoomAttrs('style', 'assets/town/style.jpg', { zh: '风格比较', ko: '스타일 비교' })}>
          <img src="assets/town/style.jpg" alt="" loading="lazy">
        </figure>
        <div data-reveal style="--d:.1s">
          <span class="eyebrow">${L({ zh: '选择理由', ko: '선택 이유' })}</span>
          <p class="panel__title" style="margin:0">${L(S.reason)}</p>
          <span class="eyebrow" style="margin-top:36px">${L({ zh: '团队遵守的四条规则', ko: '팀이 지킨 규칙 넷' })}</span>
          <ol class="rules">${S.rules.map(r => `<li>${L(r)}</li>`).join('')}</ol>
        </div>
      </div>
      <div class="block-gap">
        <span class="eyebrow" data-reveal>${L({ zh: '后续连载计划', ko: '연재 계획' })}</span>
        <div class="plan">
          ${S.plan.map((p, i) => { const c = byId(p.who); return `
            <div class="panel" data-reveal style="--d:${i * 0.08}s;--c-deep:${c.deep}">
              <div class="plan__day">${L(p.day)}</div>
              <p class="plan__line">${L(p.line)}</p>
              <div class="plan__who"><img src="${hero(c)}" alt="" loading="lazy">${L(c.name)}</div>
            </div>`; }).join('')}
        </div>
      </div>
      <div class="block-gap">
        <span class="eyebrow" data-reveal>${L({ zh: '周边', ko: '굿즈' })}</span>
        <div class="grid-2">
          ${['goods_1', 'goods_2'].map((g, i) => `
            <figure class="panel zoomable" style="padding:0;overflow:hidden;--d:${i * 0.1}s" data-reveal ${zoomAttrs('goods', `assets/town/${g}.jpg`, { zh: `周边 ${i + 1}`, ko: `굿즈 ${i + 1}` })}>
              <img src="assets/town/${g}.jpg" alt="" loading="lazy">
            </figure>`).join('')}
        </div>
      </div>
    </div>
  </section>

  <!-- ============ 11. 团队 ============ -->
  <section class="section section--white" id="team">
    <div class="container--wide">
      <div class="container">
        <span class="eyebrow" data-reveal style="--c-deep:#B07A6C">${L(UI.nav.team)} · ${T.team.name}</span>
        <h2 class="headline" data-reveal>${L({ zh: '八位成员，<br>八位居民。', ko: '여덟 명의 팀원,<br>여덟 명의 주민.' })}</h2>
        <p class="lead" data-reveal>${L(T.team.group)} · ${T.team.course}</p>
      </div>
      <div class="hero-img block-gap zoomable" data-reveal="scale" style="max-width:720px;margin-left:auto;margin-right:auto" ${zoomAttrs('family', 'assets/town/family.jpg', { zh: '全家福', ko: '단체 사진' })}>
        <img src="assets/town/family.jpg" alt="" loading="lazy">
      </div>
      <div class="team block-gap">
        ${CHARACTERS.map((c, i) => `
          <a class="member" href="character.html?id=${c.id}" data-reveal style="--d:${(i % 4) * 0.06}s;--c-tint:${c.tint};--c-deep:${c.deep}">
            <img src="${hero(c)}" alt="" loading="lazy">
            <div class="member__name">${c.member.zh}</div>
            <div class="member__ko">${c.member.ko}</div>
            <div class="member__sid">${c.member.sid}</div>
            <div class="member__role">${L(c.name)} · ${L(c.role)}</div>
          </a>`).join('')}
      </div>
    </div>
  </section>

  <section class="thanks">
    <p class="thanks__big" data-reveal>${L(T.thanks)}</p>
    <p class="thanks__en" data-reveal>THANKS FOR LISTENING</p>
  </section>`;

  /* —— 开场动画 —— */
  const title = $('.intro__title'), glow = $('.intro__glow'), caption = $('.intro__caption'), hint = $('.intro__hint');
  const cast = $$('.cast__item');
  addScene({
    el: $('#intro'),
    update(y, vh) {
      const p = stickyProgress(this, y, vh);
      const t = easeOut(range(p, 0.02, 0.18));
      title.style.opacity = (1 - t).toFixed(3);
      title.style.transform = `translate3d(0, ${(-t * vh * 0.12).toFixed(1)}px, 0) scale(${(1 - t * 0.18).toFixed(4)})`;
      glow.style.transform = `scale(${(0.9 + p * 0.5).toFixed(4)})`;
      cast.forEach((el, i) => {
        const start = 0.1 + i * 0.07;
        const e = easeOut(range(p, start, start + 0.14));
        el.style.opacity = e.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - e) * vh * 0.45).toFixed(1)}px, 0) scale(${(0.85 + e * 0.15).toFixed(4)})`;
      });
      const c = easeOut(range(p, 0.7, 0.85));
      caption.style.opacity = c.toFixed(3);
      caption.style.transform = `translate3d(0, ${((1 - c) * 30).toFixed(1)}px, 0)`;
      hint.style.opacity = (1 - range(p, 0, 0.04)).toFixed(3);
    }
  });

  /* —— 深夜小镇大图：从圆角小图放大到铺满全屏 —— */
  const frame = $('.bleed__frame'), frameImg = $('.bleed__frame img'), bleedCap = $('.bleed__caption');
  addScene({
    el: $('#bleed'),
    update(y, vh) {
      const p = stickyProgress(this, y, vh);
      const g = easeOut(range(p, 0, 0.55));
      frame.style.transform = `scale(${(0.62 + g * 0.38).toFixed(4)})`;
      frame.style.borderRadius = `${((1 - g) * 40).toFixed(1)}px`;
      frameImg.style.transform = `scale(${(1.25 - g * 0.25).toFixed(4)})`;
      const c = easeOut(range(p, 0.5, 0.75));
      bleedCap.style.opacity = c.toFixed(3);
      bleedCap.style.transform = `translate3d(0, ${((1 - c) * 30).toFixed(1)}px, 0)`;
    }
  });

  initCastInteract();
  /* 「放到手机主屏幕」卡片（app/install.js） */
  const ic = $('#installCard');
  if (ic && window.InstallCard) InstallCard(ic, { root: '' });
  /* 游戏卡片：点「放到主屏幕」展开步骤 */
  const tb = $('[data-trip-install]'), tp = $('.trip-install');
  if (tb && tp) tb.addEventListener('click', () => { tp.hidden = !tp.hidden; tb.setAttribute('aria-expanded', String(!tp.hidden)); });
}

/* --------------------------------------------------------------------------
   开场互动：光标跟随 · 悬停小弹 · 点击压扁 + 对话气泡
   - 滚动动画改的是 .cast__item 的 transform，这里只改里面 img 的
     CSS 变量（--tilt / --lx / --ly）和 rotate / translate / scale，互不冲突
   - 想调手感就改下面 4 个数字
   -------------------------------------------------------------------------- */
function initCastInteract() {
  const RADIUS = 360;     // 影响半径（px）：光标离角色多近开始有反应
  const MAX_TILT = 9;     // 最大歪头角度（度）
  const MAX_LEAN = 14;    // 最大靠近距离（px）
  const MAX_DRIFT = 12;   // 大标题反方向漂移的最大距离（px）

  const stage = $('.intro__stage'), h1 = $('.intro__h1');
  const items = $$('.cast__item'), imgs = items.map(it => $('img', it));
  if (!stage || !items.length) return;

  // 跟着光标走的暖色光圈（放在标题和角色后面）
  const spot = document.createElement('div');
  spot.className = 'intro__spot';
  spot.setAttribute('aria-hidden', 'true');
  stage.insertBefore(spot, $('.intro__title'));

  // 对话气泡
  const bubble = document.createElement('div');
  bubble.className = 'cast-bubble';
  bubble.setAttribute('role', 'status');
  stage.appendChild(bubble);
  let bubbleFor = -1;

  let px = null, py = null;          // 光标位置（null = 不在页面上）
  let sx = 0, sy = 0, spotOn = false; // 光圈当前位置（会慢慢追上光标）
  let raf = 0, touchTimer;

  // 角色滚出来（透明度 > 0.3）之后才有反应
  const isShown = el => parseFloat(el.style.opacity || getComputedStyle(el).opacity) > 0.3;

  function resetAll() {
    imgs.forEach(im => { im.style.removeProperty('--tilt'); im.style.removeProperty('--lx'); im.style.removeProperty('--ly'); });
    h1.style.translate = '';
    spot.classList.remove('is-on');
    spotOn = false;
  }

  function frame() {
    raf = 0;
    if (reduceMotion.matches) { resetAll(); return; }
    // 先统一读取位置……
    const sr = stage.getBoundingClientRect();
    const active = px !== null && py >= Math.max(0, sr.top) && py <= Math.min(innerHeight, sr.bottom);
    const rects = items.map(it => it.getBoundingClientRect());
    const shown = items.map(isShown);

    // ……再统一写入，避免反复测量导致卡顿
    items.forEach((it, i) => {
      let tilt = 0, lx = 0, ly = 0;
      if (active && shown[i]) {
        const r = rects[i];
        const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height * 0.45);
        const d = Math.hypot(dx, dy);
        if (d < RADIUS && d > 0) {
          const k = 1 - d / RADIUS;
          const s = k * k * (3 - 2 * k);           // 越近反应越大，边缘柔和过渡
          tilt = (dx / d) * MAX_TILT * s;
          lx = (dx / d) * MAX_LEAN * s;
          ly = (dy / d) * MAX_LEAN * s * 0.5;
        }
      }
      imgs[i].style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
      imgs[i].style.setProperty('--lx', `${lx.toFixed(1)}px`);
      imgs[i].style.setProperty('--ly', `${ly.toFixed(1)}px`);
    });

    let again = false;
    if (active) {
      const tx = px - sr.left, ty = py - sr.top;
      if (!spotOn) { sx = tx; sy = ty; spotOn = true; }
      sx += (tx - sx) * 0.12;                      // 每帧只追 12%，所以有一点延迟
      sy += (ty - sy) * 0.12;
      spot.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      spot.classList.add('is-on');
      again = Math.abs(tx - sx) > 0.5 || Math.abs(ty - sy) > 0.5;
      const nx = (px - (sr.left + sr.width / 2)) / (sr.width / 2);
      const ny = (py - (sr.top + sr.height / 2)) / (sr.height / 2);
      h1.style.translate = `${(-nx * MAX_DRIFT).toFixed(1)}px ${(-ny * MAX_DRIFT).toFixed(1)}px`;
    } else {
      spot.classList.remove('is-on');
      spotOn = false;
      h1.style.translate = '';
    }
    placeBubble();
    if (again) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const setPoint = (x, y) => { px = x; py = y; kick(); };
  const clearPoint = () => { px = null; py = null; kick(); };

  // 电脑：光标；手机：手指按住滑动
  window.addEventListener('pointermove', e => setPoint(e.clientX, e.clientY), { passive: true });
  window.addEventListener('mouseout', e => { if (!e.relatedTarget) clearPoint(); });
  window.addEventListener('touchstart', e => { clearTimeout(touchTimer); const t = e.touches[0]; setPoint(t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchmove', e => { const t = e.touches[0]; setPoint(t.clientX, t.clientY); }, { passive: true });
  window.addEventListener('touchend', () => { touchTimer = setTimeout(clearPoint, 600); }, { passive: true });
  window.addEventListener('scroll', kick, { passive: true });
  reduceMotion.addEventListener?.('change', kick);

  // 重新播放一次 CSS 动画
  function replay(el, cls) {
    el.classList.remove('is-hop', 'is-squash');
    void el.offsetWidth;
    el.classList.add(cls);
  }
  imgs.forEach((im, i) => {
    im.addEventListener('animationend', () => im.classList.remove('is-hop', 'is-squash'));

    // 悬停：小弹一下（只对鼠标）
    im.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || reduceMotion.matches || !isShown(items[i])) return;
      if (!im.classList.contains('is-squash')) replay(im, 'is-hop');
    });

    // 点击：压扁再弹起 + 气泡
    im.addEventListener('click', e => {
      if (!isShown(items[i])) return;
      e.stopPropagation();
      if (!reduceMotion.matches) replay(im, 'is-squash');
      showBubble(i);
    });
  });

  function showBubble(i) {
    const c = CHARACTERS[i];
    bubble.innerHTML = c.quote ? `「${L(c.quote)}」` : L(c.hook);
    bubbleFor = i;
    bubble.classList.remove('is-show');
    void bubble.offsetWidth;
    bubble.classList.add('is-show');
    placeBubble();
  }
  function hideBubble() {
    bubble.classList.remove('is-show');
    bubbleFor = -1;
  }
  // 气泡放在角色头顶；靠近屏幕边缘时往里收，小尾巴仍然指着角色
  function placeBubble() {
    if (bubbleFor < 0) return;
    if (!isShown(items[bubbleFor])) { hideBubble(); return; }
    const sr = stage.getBoundingClientRect(), r = imgs[bubbleFor].getBoundingClientRect();
    const cx = r.left + r.width / 2 - sr.left;
    const half = bubble.offsetWidth / 2, pad = 10;
    const left = Math.min(Math.max(cx, half + pad), sr.width - half - pad);
    bubble.style.left = `${left.toFixed(1)}px`;
    bubble.style.top = `${(r.top - sr.top).toFixed(1)}px`;
    bubble.style.setProperty('--tail', `${(cx - left + half).toFixed(1)}px`);
  }
  // 点空白处气泡消失；滚动时跟着角色走
  document.addEventListener('click', e => { if (!e.target.closest('.cast__item img')) hideBubble(); });
  window.addEventListener('scroll', () => { if (bubbleFor >= 0) placeBubble(); }, { passive: true });
}


/* ==========================================================================
   角色详情页
   ========================================================================== */
let currentChar;
/* --------------------------------------------------------------------------
   角色页快捷导航（苹果产品页那种悬浮分段栏）
   - 滚过首屏后从底部浮出；点分段平滑滚到那一节，当前所在的一节高亮（滑块跟着动）
   - 两头的 ‹ › 切换上一位 / 下一位居民，↑ 回到顶部
   - 键盘：← → 切换居民，J / K 下一节 / 上一节
   -------------------------------------------------------------------------- */
const SECTION_NAMES = {
  personality: { zh: '性格', ko: '성격' }, flaw: { zh: '弱点', ko: '약점' }, verbs: { zh: '动词', ko: '동사' }, reason: { zh: '理由', ko: '이유' },
  transform: { zh: '变身', ko: '변신' }, palette: { zh: '配色', ko: '컬러' }, lab: { zh: '造型实验', ko: '실험' }, sheet: { zh: '表情', ko: '표정' },
  poses: { zh: '姿势', ko: '포즈' }, comics: { zh: '漫画', ko: '만화' }, shorts: { zh: '视频', ko: '영상' }, apps: { zh: '应用', ko: '앱' }, credit: { zh: '设计者', ko: '디자이너' }
};
function goCharacter(id) {
  document.body.classList.add('is-leaving');
  setTimeout(() => { location.href = `character.html?id=${id}`; }, 280);
}
function initLocalNav(c, prev, next) {
  const secs = Object.keys(SECTION_NAMES).map(k => $('#' + k)).filter(Boolean);
  if (!secs.length) return;
  const bar = document.createElement('nav');
  bar.className = 'lnav'; bar.setAttribute('aria-label', '本页导航 / 페이지 이동');
  bar.style.setProperty('--c-deep', c.deep); bar.style.setProperty('--c-tint', c.tint);
  bar.innerHTML = `
    <button class="lnav__char" data-go-char="${prev.id}" style="--cd:${prev.deep}" aria-label="上一位 / 이전 주민"><span>‹</span><img src="${img(prev, 'face/happy.png')}" alt=""></button>
    <div class="lnav__track"><i class="lnav__pill"></i>
      ${secs.map(sct => `<button class="lnav__item" data-sec="${sct.id}">${L(SECTION_NAMES[sct.id])}</button>`).join('')}
    </div>
    <button class="lnav__top" aria-label="回到顶部 / 맨 위로">↑</button>
    <button class="lnav__char" data-go-char="${next.id}" style="--cd:${next.deep}" aria-label="下一位 / 다음 주민"><img src="${img(next, 'face/happy.png')}" alt=""><span>›</span></button>`;
  document.body.appendChild(bar);
  const track = $('.lnav__track', bar), pill = $('.lnav__pill', bar), items = $$('.lnav__item', bar);
  let active = -1;
  const navH = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 52);
  function movePill() {
    const b = items[active]; if (!b) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft}px)`;
  }
  function setActive(i) {
    if (i === active) return; active = i;
    items.forEach((b, k) => b.classList.toggle('is-on', k === i));
    movePill();
    const b = items[i]; if (b) track.scrollTo({ left: b.offsetLeft - track.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' });
  }
  function onScroll() {
    const y = scrollY, vh = innerHeight, hero = $('#chHero');
    bar.classList.toggle('is-shown', y > (hero ? hero.offsetHeight - vh * .6 : vh * .6));
    let i = -1; secs.forEach((sct, k) => { if (sct.getBoundingClientRect().top < vh * .45) i = k; });
    if (y + vh >= document.documentElement.scrollHeight - 4) i = secs.length - 1;   // 到底了：最后一节
    if (lockTo != null && Date.now() < lockUntil) i = lockTo;                          // 刚跳过去：保持选中的那一节
    setActive(i);
  }
  let lockTo = null, lockUntil = 0;
  const jump = i => { i = Math.max(0, Math.min(secs.length - 1, i)); lockTo = i; lockUntil = Date.now() + 3000; const sct = secs[i]; window.scrollTo({ top: sct.getBoundingClientRect().top + scrollY - navH() - 8, behavior: 'smooth' }); };
  bar.addEventListener('click', e => {
    if (scrubbed) { scrubbed = false; return; }   // 拖动结束时不再当成一次点击
    const it = e.target.closest('.lnav__item'); if (it) return jump(items.indexOf(it));
    if (e.target.closest('.lnav__top')) window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* 按住拖动：手指经过哪一节就高亮哪一节（上方浮出名字），松手跳过去；靠近两头会自动滚动 */
  const tip = document.createElement('div'); tip.className = 'lnav__tip'; bar.appendChild(tip);
  let scrub = null, scrubbed = false, hold = false, edgeT = 0;
  const itemAt = x => { let best = 0, bd = Infinity; items.forEach((b, k) => { const r = b.getBoundingClientRect(), d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (d < bd) { bd = d; best = k; } }); return best; };
  function hover(k) {
    if (!scrub || scrub.k === k) return; scrub.k = k;
    items.forEach((b, i) => b.classList.toggle('is-hover', i === k));
    const b = items[k]; pill.style.opacity = 1; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = `translateX(${b.offsetLeft}px)`;
    const r = b.getBoundingClientRect(), br = bar.getBoundingClientRect();
    tip.innerHTML = b.innerHTML; tip.style.left = (r.left + r.width / 2 - br.left) + 'px';
    if (navigator.vibrate) try { navigator.vibrate(4); } catch (e) {}
  }
  function edge() {   // 手指停在两头时，分段条自己往那边滚
    if (!scrub) return; const r = track.getBoundingClientRect(), x = scrub.x;
    const v = x < r.left + 36 ? -8 : x > r.right - 36 ? 8 : 0;
    if (v) { track.scrollLeft += v; hover(itemAt(Math.min(Math.max(x, r.left + 2), r.right - 2))); }
    edgeT = requestAnimationFrame(edge);
  }
  // 共用：开始 / 移动 / 结束（鼠标和手指都走这里）
  function begin(x, id) {
    scrub = { x, x0: x, k: -1, moved: false, id };
    clearTimeout(hold); hold = setTimeout(() => { if (scrub && !scrub.moved) start(); }, 260);   // 按住不动 0.26 秒也进入拖动
  }
  function start() { if (!scrub || bar.classList.contains('is-scrub')) return; bar.classList.add('is-scrub'); if (scrub.id != null) try { track.setPointerCapture(scrub.id); } catch (e) {} hover(itemAt(scrub.x)); cancelAnimationFrame(edgeT); edgeT = requestAnimationFrame(edge); }
  function moveTo(x) {
    if (!scrub) return false; scrub.x = x;
    if (!scrub.moved && Math.abs(x - scrub.x0) > 6) { scrub.moved = true; start(); }
    if (bar.classList.contains('is-scrub')) { hover(itemAt(x)); return true; }
    return false;
  }
  function end(go) {
    clearTimeout(hold); cancelAnimationFrame(edgeT);
    if (!scrub) return false; const k = scrub.k, was = bar.classList.contains('is-scrub'); scrub = null;
    bar.classList.remove('is-scrub'); items.forEach(b => b.classList.remove('is-hover'));
    if (was) { scrubbed = true; setTimeout(() => { scrubbed = false; }, 400); if (go && k >= 0) { active = -1; setActive(k); jump(k); } else { const a = active; active = -1; setActive(a); } }
    return was;
  }
  // 鼠标 / 触控笔
  track.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button !== 0) return; begin(e.clientX, e.pointerId); });
  track.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; if (moveTo(e.clientX)) e.preventDefault(); });
  track.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') end(true); });
  track.addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') end(false); });
  track.addEventListener('lostpointercapture', e => { if (e.pointerType !== 'touch' && scrub && bar.classList.contains('is-scrub')) end(true); });
  // 手指：用 touch 事件接管，拖动时不让浏览器自己横向滚动
  track.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(e.touches[0].clientX, null); }, { passive: true });
  track.addEventListener('touchmove', e => { if (scrub && e.touches.length === 1 && moveTo(e.touches[0].clientX)) e.preventDefault(); }, { passive: false });
  track.addEventListener('touchend', e => { if (end(true)) e.preventDefault(); }, { passive: false });   // 拖完不要再触发一次点击
  track.addEventListener('touchcancel', () => end(false));
  addEventListener('scroll', onScroll, { passive: true });
  let fixes = 0;
  addEventListener('scrollend', () => {
    if (lockTo == null) return;
    // 滚动途中图片才加载，页面会变长 → 没到位就再补一下（最多 3 次）
    const off = secs[lockTo].getBoundingClientRect().top - navH() - 8, atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    if (Math.abs(off) > 24 && !atEnd && fixes < 3) { fixes++; lockUntil = Date.now() + 3000; window.scrollTo({ top: scrollY + off, behavior: 'smooth' }); return; }
    lockTo = null; lockUntil = 0; fixes = 0;
  });
  addEventListener('resize', () => { movePill(); onScroll(); });
  document.querySelector('.lang-btn')?.addEventListener('click', () => setTimeout(movePill, 30));
  addEventListener('keydown', e => {
    if ((e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector('.zoom.is-open, .igv.is-open, .is-zoomed')) return;
    if (e.key === 'ArrowLeft') goCharacter(prev.id);
    else if (e.key === 'ArrowRight') goCharacter(next.id);
    else if (e.key === 'j' || e.key === 'J') jump(active + 1);
    else if (e.key === 'k' || e.key === 'K') jump(active - 1);
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go-char]'); if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); goCharacter(a.dataset.goChar);
  });
  addEventListener('pageshow', e => { if (e.persisted) document.body.classList.remove('is-leaving'); });   // 返回键回来时恢复
  onScroll();
}

function setCharacterTitle() {
  document.title = `${tx(currentChar.name)} · ${tx(currentChar.role)} — ${tx(TOWN.name)}`;
}

function renderCharacter() {
  const id = new URLSearchParams(location.search).get('id') || CHARACTERS[0].id;
  const idx = Math.max(0, CHARACTERS.findIndex(c => c.id === id));
  const c = CHARACTERS[idx];
  const next = CHARACTERS[(idx + 1) % CHARACTERS.length];
  const prev = CHARACTERS[(idx - 1 + CHARACTERS.length) % CHARACTERS.length];
  currentChar = c;

  const root = document.documentElement;
  root.style.setProperty('--c-tint', c.tint);
  root.style.setProperty('--c-deep', c.deep);
  $('meta[name="theme-color"]')?.setAttribute('content', c.tint);
  setCharacterTitle();

  const taskNo = String(TOWN.daily.findIndex(d => d.owner === c.id) + 1).padStart(2, '0');
  const capOf = (zh, ko) => ({ zh: `${c.name.zh} · ${zh}`, ko: `${c.name.ko} · ${ko}` });

  $('#app').innerHTML = `
    <!-- 1. 首屏 -->
    <section class="ch-hero" id="chHero">
      <div class="ch-hero__stage">
        <div class="ch-hero__text">
          <span class="eyebrow">NO.${c.no} · ${L(c.role)}</span>
          <h1 class="ch-hero__name">${L(c.name)}</h1>
        </div>
        <p class="ch-hero__line">${c.quote ? `「${L(c.quote)}」` : L(c.hook)}<small>${L(c.word)} · ${c.member.zh} ${c.member.ko}</small></p>
        <img class="ch-hero__img" src="${hero(c)}" alt="${both(c.name)}">
      </div>
    </section>

    <!-- 2. 性格 -->
    <section class="section" id="personality">
      <div class="container">
        <span class="eyebrow" data-reveal>${L({ zh: '性格一词', ko: '성격 한 단어' })}</span>
        <h2 class="headline" data-reveal>${L({ zh: c.word.zh + '。', ko: c.word.ko + '.' })}</h2>
        <p class="lead" data-reveal>${L({ zh: '奇怪的性质：', ko: '이상한 성질: ' })}<strong>${L(c.quirk)}</strong></p>
        <div class="facts block-gap">
          ${[[{ zh: '习惯', ko: '버릇' }, c.habit], [{ zh: '喜欢的', ko: '좋아하는 것' }, c.likes], [{ zh: '讨厌的', ko: '싫어하는 것' }, c.dislikes],
             [{ zh: '空间', ko: '공간' }, c.space], [{ zh: '基调', ko: '톤' }, c.tone], [{ zh: '小规则', ko: '작은 룰' }, c.rule]]
            .map(([k, v], i) => `
            <div class="fact" data-reveal style="--d:${(i % 3) * 0.08}s">
              <div class="fact__label">${L(k)}</div>
              <div class="fact__value">${L(v)}</div>
            </div>`).join('')}
        </div>
      </div>
    </section>

    <!-- 3. 形态与永久缺失 -->
    <section class="section flaw" id="flaw">
      <div class="container">
        <span class="eyebrow" data-reveal>01 · ${L({ zh: '永久缺失', ko: '영구 결핍' })}</span>
        <p class="flaw__text" data-scrub-text>${L(c.flaw)}</p>
        <p class="flaw__form" data-reveal>${L({ zh: '形态：', ko: '형태: ' })}${L(c.form)}</p>
      </div>
    </section>

    <!-- 4. 专属动词与日常工作 -->
    <section class="section center" id="verbs">
      <div class="container">
        <span class="eyebrow" data-reveal>02 · ${L({ zh: '专属动词', ko: '전용 동사' })}</span>
        ${Llist(c.verbs, v => `<span class="verb">${v}</span>`, 'div', 'verbs')}
        <div class="chip" data-reveal><b>${taskNo}</b>${L(c.work)}</div>
      </div>
    </section>

    <!-- 5. 理由与道具 -->
    <section class="section section--white" id="reason">
      <div class="container">
        <span class="eyebrow" data-reveal>03 · ${L({ zh: '做这件事的理由 · 道具', ko: '이 일을 하는 이유 · 소품' })}</span>
        <p class="reason" data-reveal>${L(c.reason)}</p>
        ${Llist(c.items, it => `<span class="item">${it}</span>`, 'div', 'items')}
      </div>
    </section>

    <!-- 6. 变形条件与四格 -->
    <section class="section" id="transform">
      <div class="container">
        <span class="eyebrow" data-reveal>04 · ${L({ zh: '变形条件与扩展', ko: '변형 조건과 확장' })}</span>
        <h2 class="headline headline--md" data-reveal>${L(c.transform)}</h2>
        <div class="block-gap">
          ${['zh', 'ko'].map(k => `
            <div class="comic l-${k}" lang="${k === 'ko' ? 'ko' : 'zh-CN'}">
              ${c.comic[k].map((t, i) => `
                <div class="panel4" data-reveal style="--d:${i * 0.1}s">
                  <div class="panel4__no">${i + 1}</div>
                  <p class="panel4__text">${t}</p>
                </div>`).join('')}
            </div>`).join('')}
        </div>
        <p class="lead" data-reveal>${L({ zh: '周边：', ko: '굿즈: ' })}<strong>${L(c.goods)}</strong></p>
      </div>
    </section>

    <!-- 7. 配色卡 -->
    <section class="section section--tight" id="palette">
      <div class="container">
        <span class="eyebrow" data-reveal>${L({ zh: '配色卡', ko: '컬러 팔레트' })}</span>
        <h2 class="headline headline--md" data-reveal>${L(c.tone)}</h2>
        <p class="lead" data-reveal>${L({ zh: '从定稿形象中提取的五种颜色。点击色块即可复制色号。', ko: '최종 이미지에서 뽑은 다섯 가지 색. 색을 클릭하면 코드가 복사돼요.' })}</p>
        <div class="swatches block-gap">
          ${c.palette.map((hex, i) => `
            <button class="swatch" type="button" data-hex="${hex}" data-reveal style="--d:${i * 0.07}s" aria-label="${hex}">
              <div class="swatch__color" style="background:${hex}"></div>
              <div class="swatch__info"><div class="swatch__hex">${hex}</div><div class="swatch__tip">${L(UI.clickCopy)}</div></div>
            </button>`).join('')}
        </div>
      </div>
    </section>

    <!-- 8. 造型实验 -->
    <section class="section" id="lab">
      <div class="container">
        <span class="eyebrow" data-reveal>I-2 · ${L({ zh: '造型实验（第 6 周）', ko: '조형 실험 (6주 차)' })}</span>
        <h2 class="headline headline--md" data-reveal>${L({ zh: '先放开去试，<br>再回到最适合的样子。', ko: '마음껏 실험해 보고,<br>가장 어울리는 모습으로.' })}</h2>
        ${Llist(c.experiment, r => `<li>${r}</li>`, 'ol', 'rules block-gap')}
      </div>
      <div class="container--wide block-gap">
        <div class="lab">
          ${[['card.jpg', { zh: '定稿', ko: '최종' }], ['ai_1.jpg', { zh: '实验 A', ko: '실험 A' }], ['ai_2.jpg', { zh: '实验 B', ko: '실험 B' }]].map(([f, label], i) => `
            <figure class="zoomable" data-reveal style="--d:${i * 0.08}s" ${zoomAttrs('lab', img(c, f), capOf(label.zh, label.ko))}>
              <img src="${img(c, f)}" alt="" loading="lazy">
              <figcaption><span class="tag">${L(label)}</span></figcaption>
            </figure>`).join('')}
        </div>
      </div>
    </section>

    <!-- 9. 表情表 -->
    <section class="section section--white" id="sheet">
      <div class="container">
        <span class="eyebrow" data-reveal>I-2 · ${L({ zh: '表情包（第 7 周）', ko: '이모티콘 (7주 차)' })}</span>
        <h2 class="headline headline--md" data-reveal>${L({ zh: '每一种心情，都有一张脸。', ko: '모든 기분에는 얼굴이 있어요.' })}</h2>
        <p class="lead" data-reveal>${L({ zh: `${c.name.zh}的表情包。点击放大查看，也可以直接下载。`, ko: `${c.name.ko}의 이모티콘. 클릭하면 크게 보고 다운로드할 수 있어요.` })}</p>
        <div class="sheet block-gap zoomable" id="sheetBox" ${zoomAttrs('sheet', img(c, 'sheet.jpg'), capOf('表情表', '표정 시트'))}>
          <img src="${img(c, 'sheet.jpg')}" alt="" loading="lazy">
        </div>
      </div>
    </section>

    <!-- 10. 三种姿势 -->
    <section class="section" id="poses">
      <div class="container--wide">
        <div class="container">
          <span class="eyebrow" data-reveal>I-2 · ${L({ zh: '3 种姿势（第 7 周）', ko: '포즈 3종 (7주 차)' })}</span>
          <h2 class="headline headline--md" data-reveal>${L({ zh: '伸展、收缩、放松。', ko: '펴고, 웅크리고, 쉬고.' })}</h2>
        </div>
        <div class="poses block-gap">
          ${c.poses.map((p, i) => `
            <div class="pose" data-reveal style="--d:${i * 0.08}s">
              <div class="pose__img zoomable" ${zoomAttrs('poses', img(c, `pose_${i + 1}.jpg`), { zh: `${c.name.zh} · ${p.name.zh}`, ko: `${c.name.ko} · ${p.name.ko}` })}>
                <img src="${img(c, `pose_${i + 1}.jpg`)}" alt="" loading="lazy">
              </div>
              <div class="pose__info"><div class="pose__name">${L(p.name)}</div><p class="pose__desc">${L(p.desc)}</p></div>
            </div>`).join('')}
        </div>
      </div>
    </section>

    ${c.comics ? `
    <!-- 10-2. 四格漫画（有 comics 数据的角色才显示） -->
    <section class="section section--white" id="comics">
      <div class="container--wide">
        <div class="container">
          <span class="eyebrow" data-reveal>W2 · ${L({ zh: '四格漫画（第 2 周）', ko: '4컷 만화 (2주 차)' })}</span>
          <h2 class="headline headline--md" data-reveal>${L({ zh: `${c.name.zh}的一天，画成四格。`, ko: `${c.name.ko}의 하루, 네 컷으로.` })}</h2>
          <p class="lead" data-reveal>${c.comics.some(m => !m.file)
            ? L({ zh: '点击可以放大查看和下载。右上角切换中 / 한，漫画里的台词也会跟着换。', ko: '클릭하면 크게 보고 다운로드할 수 있어요. 오른쪽 위에서 中 / 한을 바꾸면 대사도 바뀌어요.' })
            : L({ zh: '点击可以放大查看和下载。', ko: '클릭하면 크게 보고 다운로드할 수 있어요.' })}</p>
        </div>
        <div class="comics block-gap">
          ${c.comics.map((m, i) => `
            <article class="comic-card" data-reveal style="--d:${i * 0.08}s">
              ${(m.file ? [null] : ['zh', 'ko']).map(k => {
                // 有 file：一张图中韩通用；没有：comic-编号-zh.png / comic-编号-ko.png 跟着语言切换
                const src = img(c, m.file || `comic-${m.no}-${k}.png`);
                const [w, h] = m.size || [1080, 1350];
                const label = k ? m.title[k] : `${m.title.zh} ${m.title.ko}`;
                return `
                <button type="button" class="comic-card__img zoomable${k ? ` l-${k}` : ''}" ${zoomAttrs(`comics-${k || 'all'}`, src, { zh: `${c.name.zh} · #${m.no} ${m.title.zh}`, ko: `${c.name.ko} · #${m.no} ${m.title.ko}` })} aria-label="${label}">
                  <img src="${src}" alt="${label}" loading="lazy" width="${w}" height="${h}">
                </button>`;
              }).join('')}
              <div class="comic-card__info">
                <span class="tag">#${m.no} · ${L(m.type)}</span>
                <h3 class="comic-card__title">${L(m.title)}</h3>
                <p class="comic-card__desc">${L(m.desc)}</p>
              </div>
            </article>`).join('')}
        </div>
      </div>
    </section>` : ''}

    ${c.shorts || c.shortsPending ? `
    <!-- 10-3. 竖屏短视频：Instagram 帖子样式（有 shorts 数据的角色才显示；shortsPending = 还没交，显示占位卡） -->
    <section class="section" id="shorts">
      <div class="container--wide">
        <div class="container">
          <span class="eyebrow" data-reveal>W3 · ${L({ zh: '竖屏短视频（第 3 周）', ko: '세로 숏폼 (3주 차)' })}</span>
          <h2 class="headline headline--md" data-reveal>${L({ zh: '动得少，性格才看得见。', ko: '적게 움직여야 성격이 보인다.' })}</h2>
          <p class="lead" data-reveal>${c.shortsPending
            ? L({ zh: '视频还在准备中，上传后会出现在这里。', ko: '영상은 아직 준비 중이에요. 업로드하면 여기에 나타나요.' })
            : (c.shorts || []).some(v => (v.comments || []).length)
              ? L({ zh: '点视频进入全屏，看看镇上的居民都留了什么言。双击送爱心，长按拖动可以调进度。', ko: '영상을 누르면 전체 화면으로, 마을 주민들의 댓글도 볼 수 있어요. 두 번 누르면 하트, 길게 눌러 끌면 재생 위치를 바꿀 수 있어요.' })
              : L({ zh: '点视频进入全屏。双击送爱心，长按拖动可以调进度。', ko: '영상을 누르면 전체 화면으로. 두 번 누르면 하트, 길게 눌러 끌면 재생 위치를 바꿀 수 있어요.' })}</p>
        </div>
        <div class="shorts block-gap">
          ${c.shortsPending ? [1, 2].map(n => `
            <article class="ig ig--pending" data-reveal style="--d:${(n - 1) * 0.08}s">
              <header class="ig__head">
                <img class="ig__avatar" src="${hero(c)}" alt="">
                <div class="ig__who"><b>${L(c.name)}</b><span class="ig__music">#0${n}</span></div>
              </header>
              <div class="reel reel--pending">
                <img src="${hero(c)}" alt="">
                <p>${L({ zh: '视频准备中', ko: '영상 준비 중' })}</p>
                <span>${L({ zh: '上传后会出现在这里', ko: '업로드하면 여기에 나타나요' })}</span>
              </div>
            </article>`).join('') : ''}
          ${(c.shorts || []).map((v, i) => `
            <article class="ig" data-short="${i}" data-reveal style="--d:${i * 0.08}s">
              <header class="ig__head">
                <img class="ig__avatar" src="${hero(c)}" alt="">
                <div class="ig__who">
                  <b>${L(c.name)}</b>
                  <span class="ig__music">♫ ${L(v.music || { zh: '原创音频', ko: '오리지널 오디오' })}</span>
                </div>
              </header>
              <div class="reel${v.fit === 'contain' ? ' reel--contain' : ''}" tabindex="0" role="button" aria-label="${v.title.zh} / ${v.title.ko}">
                ${(v.file ? [null] : ['zh', 'ko']).map(k => `
                  <video class="reel__video${k ? ` l-${k}` : ''}" src="${shortSrc(c, v, k)}" poster="${shortPoster(c, v)}"
                    muted loop playsinline preload="metadata" aria-label="${k ? v.title[k] : v.title.zh}"></video>`).join('')}
                <span class="reel__play" aria-hidden="true"></span>
                <span class="reel__heart" aria-hidden="true">♥</span>
                <button type="button" class="reel__sound" aria-label="声音 / 소리"></button>
                <div class="reel__bar"><i></i><span class="reel__time"></span></div>
              </div>
              <div class="ig__actions">
                <button type="button" class="ig__btn ig__like" aria-label="♥"><span class="ig__icon ig__icon--heart"></span><b class="ig__n">${v.likes || 0}</b></button>
                <button type="button" class="ig__btn ig__open" aria-label="评论 / 댓글"><span class="ig__icon ig__icon--comment"></span><b>${(v.comments || []).length}</b></button>
                <button type="button" class="ig__btn ig__share" aria-label="分享 / 공유"><span class="ig__icon ig__icon--send"></span></button>
                <button type="button" class="ig__btn ig__save" aria-label="收藏 / 저장"><span class="ig__icon ig__icon--save"></span></button>
              </div>
              <p class="ig__caption"><b>${L(c.name)}</b> ${L(v.desc)}</p>
              ${(v.comments || []).length ? `<button type="button" class="ig__more ig__open">${L({ zh: `查看全部 ${v.comments.length} 条评论`, ko: `댓글 ${v.comments.length}개 모두 보기` })}</button>` : ''}
            </article>`).join('')}
        </div>
        ${c.shortsCredit ? `<p class="shorts__credit">${c.shortsCredit}</p>` : ''}
      </div>
    </section>` : ''}

    <!-- 10.5 角色的小应用（第 4 周） -->
    ${typeof APPS === 'object' && APPS[c.id] ? `
    <section class="section section--white" id="apps">
      <div class="container">
        <span class="eyebrow" data-reveal>${L({ zh: '角色的小应用', ko: '캐릭터 미니앱' })}</span>
        <h2 class="headline" data-reveal>${L({ zh: '走进我的一天。', ko: '나의 하루 속으로.' })}</h2>
        <p class="lead" data-reveal>「${L(arr2(APPS[c.id].sentence))}」</p>
        <div class="apps-grid apps-grid--2 block-gap">
          ${appList(APPS[c.id]).map(([k, a], i) => `
            <a class="app-room" href="characters/${c.id}/app-${k}/" data-reveal style="--d:${i * 0.08}s">
              <img class="app-room__icon app-room__icon--face" src="assets/${c.id}/face/${k === 'a' ? 'happy' : k === 'b' ? 'proud' : 'love'}.png" alt="" loading="lazy">
              <div class="app-room__text"><small>${L(appTag(k, a))}</small><b>${L(arr2(a.name))}</b><span>${L(arr2(a.sub))}</span><em class="app-room__by">${L(appCredit(a))}</em></div>
              <span class="app-room__go">›</span>
            </a>`).join('')}
        </div>
        <div class="apk-row" data-reveal>
          <span class="apk-row__t">🤖 ${L({ zh: '安卓单独安装', ko: '안드로이드 개별 설치' })}</span>
          ${appList(APPS[c.id]).map(([k, a]) => `<a class="apk-chip" href="download/apps/${c.id}-${k}.apk" download>⬇ ${L(arr2(a.name))}</a>`).join('')}
        </div>
        <a class="btn-room" href="characters/${c.id}/" data-reveal>${L({ zh: '进入我的房间 · 添加到主屏幕', ko: '내 방으로 · 홈 화면에 추가' })} ›</a>
      </div>
    </section>` : ''}

    <!-- 11. 设计者 + 下一位 -->
    <section class="section section--tight" id="credit">
      <div class="container">
        <div class="grid-2">
          <div class="panel" data-reveal>
            <div class="panel__label">${L({ zh: '角色设计', ko: '캐릭터 디자인' })}</div>
            <div class="panel__title">${c.member.zh} · ${c.member.ko}</div>
            <p class="panel__text">${c.member.sid}</p>
          </div>
          <div class="panel" data-reveal style="--d:.08s">
            <div class="panel__label">${L({ zh: '日常工作', ko: '일과' })} · ${taskNo}</div>
            <div class="panel__title">${L(c.work)}</div>
          </div>
        </div>
        ${c.ig ? `
        <!-- 角色设计者的 Instagram -->
        <div class="insta block-gap" data-reveal="scale">
          <div class="insta__info">
            <span class="insta__badge"><i class="insta__logo" aria-hidden="true"></i>Instagram · ${c.member.zh} ${c.member.ko}</span>
            <a class="insta__handle" href="https://www.instagram.com/${c.ig}/" target="_blank" rel="noopener">@${c.ig}</a>
            <p class="insta__text">${L({ zh: `${c.name.zh}的日常、四格漫画和表情包，都在这里更新。`, ko: `${c.name.ko}의 일상, 4컷 만화와 이모티콘을 여기서 올려요.` })}</p>
            <div class="insta__faces" aria-hidden="true">${['happy', 'love', 'proud', 'surprised', 'sleep', 'sad'].map(f => `<img src="${img(c, `face/${f}.png`)}" alt="" loading="lazy" style="--t:${c.tint}">`).join('')}</div>
            <a class="insta__btn" href="https://www.instagram.com/${c.ig}/" target="_blank" rel="noopener">${L({ zh: '在 Instagram 关注', ko: '인스타그램에서 팔로우' })} <span aria-hidden="true">↗</span></a>
          </div>
          ${c.igQr ? `<a class="insta__qr" href="https://www.instagram.com/${c.ig}/" target="_blank" rel="noopener" aria-label="Instagram @${c.ig}">
            <img class="qr-light" src="${img(c, c.igQr)}" alt="Instagram QR @${c.ig}" loading="lazy"><img class="qr-dark" src="${img(c, c.igQr.replace('.png', '-dark.png'))}" alt="Instagram QR @${c.ig}" loading="lazy"><span>${L({ zh: '手机扫码关注', ko: '휴대폰으로 스캔' })}</span></a>` : ''}
        </div>` : ''}
        ${c.douyin ? `
        <!-- 角色设计者的抖音 -->
        <div class="insta block-gap" data-reveal="scale">
          <div class="insta__info">
            <span class="insta__badge"><i class="dy__logo" aria-hidden="true">♪</i>${L({ zh: '抖音', ko: '더우인' })} · ${c.member.zh} ${c.member.ko}</span>
            <a class="insta__handle" href="${c.douyin}" target="_blank" rel="noopener">${L({ zh: `${c.name.zh}的抖音`, ko: `${c.name.ko}의 더우인` })}</a>
            <p class="insta__text">${L({ zh: `${c.name.zh}的短视频和日常，都在这里更新。`, ko: `${c.name.ko}의 숏폼과 일상을 여기서 올려요.` })}</p>
            <div class="insta__faces" aria-hidden="true">${['happy', 'love', 'proud', 'surprised', 'sleep', 'sad'].map(f => `<img src="${img(c, `face/${f}.png`)}" alt="" loading="lazy" style="--t:${c.tint}">`).join('')}</div>
            <a class="insta__btn" href="${c.douyin}" target="_blank" rel="noopener">${L({ zh: '在抖音关注', ko: '더우인에서 팔로우' })} <span aria-hidden="true">↗</span></a>
          </div>
          ${c.dyQr ? `<a class="insta__qr" href="${c.douyin}" target="_blank" rel="noopener" aria-label="抖音 QR">
            <img class="qr-light" src="${img(c, c.dyQr)}" alt="抖音 QR" loading="lazy"><img class="qr-dark" src="${img(c, c.dyQr.replace('.png', '-dark.png'))}" alt="抖音 QR" loading="lazy"><span>${L({ zh: '抖音扫码关注', ko: '더우인으로 스캔' })}</span></a>` : ''}
        </div>` : ''}
        <!-- 上一位 · 下一位（各自用自己的主题色） -->
        <div class="pager">
          <a class="next-link next-link--prev" href="character.html?id=${prev.id}" data-go-char="${prev.id}" data-reveal style="--c-deep:${prev.deep};--c-tint:${prev.tint}">
            <img src="${hero(prev)}" alt="">
            <div><div class="next-link__label">${L({ zh: '上一位居民', ko: '이전 주민' })}</div><div class="next-link__name">‹ ${L(prev.name)}</div></div>
          </a>
          <a class="next-link" href="character.html?id=${next.id}" data-go-char="${next.id}" data-reveal style="--d:.08s;--c-deep:${next.deep};--c-tint:${next.tint}">
            <div><div class="next-link__label">${L(UI.next)}</div><div class="next-link__name">${L(next.name)} ›</div></div>
            <img src="${hero(next)}" alt="">
          </a>
        </div>
      </div>
    </section>`;

  /* —— 短视频：Instagram 帖子 + 全屏查看 ——
     帖子：进入画面静音自动播放，右下角开关声音；点视频进入全屏；双击点赞；长按后左右拖动调进度
     全屏：右边（手机是底部弹出）是评论区，评论的人是镇上的其他居民 */
  if (c.shorts && c.shorts.length) initShorts(c);

  /* —— 配色卡：点击复制 —— */
  $$('.swatch').forEach(btn => btn.addEventListener('click', () => {
    copyText(btn.dataset.hex).then(() => toast(`${tx(UI.copied)} ${btn.dataset.hex}`));
  }));

  initLocalNav(c, prev, next);

  /* —— 首屏：名字退场 → 立绘放大 → 一句话出现 —— */
  const heroText = $('.ch-hero__text'), heroImg = $('.ch-hero__img'), heroLine = $('.ch-hero__line');
  /* 立绘高度按屏幕实际剩余空间算：不管手机、平板还是电脑，图都不会盖住上面的名字和那句话 */
  function fitHero() {
    const stage = $('.ch-hero__stage');
    if (!stage || getComputedStyle(heroImg).position !== 'absolute') { heroImg.style.height = ''; return; }
    const H = stage.clientHeight, gap = 16;
    const bottom = parseFloat(getComputedStyle(heroImg).bottom) || 0;
    const nameBottom = heroText.offsetTop + heroText.offsetHeight;
    const lineBottom = heroLine.offsetTop + heroLine.offsetHeight;
    const cap = H * (innerWidth <= 733 ? 0.48 : 0.58);
    // 开场：图顶在名字下面；滚动后图会上移 4% 屏高并放大 10%，图顶仍要在那句话下面
    const h = Math.min(cap, H - bottom - nameBottom - gap, (H - bottom - H * 0.04 - lineBottom - gap) / 1.05);
    heroImg.style.height = Math.max(160, h) + 'px';
  }
  fitHero();
  addEventListener('resize', fitHero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHero);
  heroImg.addEventListener('load', fitHero);
  addScene({
    el: $('#chHero'),
    update(y, vh) {
      const p = stickyProgress(this, y, vh);
      const t = easeOut(range(p, 0, 0.4));
      heroText.style.opacity = (1 - t).toFixed(3);
      heroText.style.transform = `translate3d(0, ${(-t * 60).toFixed(1)}px, 0) scale(${(1 - t * 0.08).toFixed(4)})`;
      const s = easeOut(range(p, 0, 0.9));
      heroImg.style.transform = `translate3d(-50%, ${(-s * vh * 0.04).toFixed(1)}px, 0) scale(${(1 + s * 0.1).toFixed(4)})`;
      const q = easeOut(range(p, 0.38, 0.68));
      heroLine.style.opacity = q.toFixed(3);
      heroLine.style.transform = `translate3d(0, ${((1 - q) * 40).toFixed(1)}px, 0)`;
    }
  });

  /* —— 专属动词：一个接一个放大出现 —— */
  $$('.verbs').forEach(group => {
    const words = $$('.verb', group);
    addScene({
      el: group,
      update(y, vh) {
        const p = enterProgress(this, y, vh, 0.8);
        words.forEach((w, i) => {
          const e = easeOut(range(p, i * 0.1, i * 0.1 + 0.5));
          w.style.opacity = (0.12 + e * 0.88).toFixed(3);
          w.style.transform = `translate3d(0, ${((1 - e) * 40).toFixed(1)}px, 0) scale(${(0.8 + e * 0.2).toFixed(4)})`;
        });
      }
    });
  });

  /* —— 表情表：进入时从 0.9 放大到原尺寸 —— */
  const sheet = $('#sheetBox');
  addScene({
    el: sheet,
    update(y, vh) {
      const p = easeOut(enterProgress(this, y, vh, 0.8));
      sheet.style.transform = `scale(${(0.9 + p * 0.1).toFixed(4)})`;
    }
  });
}


/* ==========================================================================
   短视频 · Instagram 样式（帖子卡片 + 全屏查看 + 居民评论）
   ========================================================================== */
/* 短视频文件：file = 一个视频（组员上传的），否则 short-编号-zh.mp4 / -ko.mp4 跟着语言换 */
/* 文件改名或替换后，浏览器可能还在用旧的缓存。改了视频就把这个数字改大一点 */
const ASSET_V = '20261117';
const shortSrc = (c, v, lang) => img(c, v.file || `short-${v.no}-${lang || 'zh'}.mp4`) + `?v=${ASSET_V}`;
const shortPoster = (c, v) => img(c, v.poster || `short-${v.no}-poster.jpg`) + `?v=${ASSET_V}`;
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* 给一个 .reel 加上手势：单击 / 双击 / 长按拖动调进度
   getVideo()：返回现在要控制的 <video>；onTap / onDouble：单击、双击时做什么 */
function attachReelGestures(reel, getVideo, { onTap, onDouble }) {
  const bar = $('.reel__bar i', reel), label = $('.reel__time', reel);
  let holdTimer, scrubbing = false, suppress = false, startX = 0, startY = 0, startT = 0, wasPlaying = false, lastTap = 0, tapTimer;

  const paint = v => {
    const d = v.duration || 1;
    bar.style.transform = `scaleX(${(v.currentTime / d).toFixed(4)})`;
    if (label) label.textContent = `${fmtTime(v.currentTime)} / ${fmtTime(d)}`;
  };
  reel._paint = paint;

  reel.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('.reel__sound')) return;
    startX = e.clientX; startY = e.clientY; scrubbing = false;
    suppress = false;                                     // 上一次拖动如果没有产生点击，这里清掉，免得吃掉这次点击
    holdTimer = setTimeout(() => {                      // 长按 → 进入拖动进度模式
      const v = getVideo();
      scrubbing = true; suppress = true;
      wasPlaying = !v.paused; startT = v.currentTime;
      v.pause();
      reel.classList.add('is-scrub');
      try { reel.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      paint(v);
    }, 320);
  });
  reel.addEventListener('pointermove', e => {
    if (!scrubbing) {
      if (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10) clearTimeout(holdTimer);   // 在滚动，不算长按
      return;
    }
    const v = getVideo(), d = v.duration || 0;
    const t = Math.min(Math.max(startT + (e.clientX - startX) / reel.clientWidth * d, 0), Math.max(d - 0.05, 0));
    v.currentTime = t;
    paint(v);
  });
  const end = () => {
    clearTimeout(holdTimer);
    if (!scrubbing) return;
    scrubbing = false;
    reel.classList.remove('is-scrub');
    const v = getVideo();
    if (wasPlaying || !v.paused) v.play().catch(() => {});
    else v.play().catch(() => {});
  };
  reel.addEventListener('pointerup', end);
  reel.addEventListener('pointercancel', end);
  reel.addEventListener('lostpointercapture', end);
  // 手机：拖动进度时不要让页面跟着滚
  reel.addEventListener('touchmove', e => { if (scrubbing) e.preventDefault(); }, { passive: false });
  reel.addEventListener('contextmenu', e => e.preventDefault());

  reel.addEventListener('click', e => {
    if (suppress) { suppress = false; return; }          // 拖完进度松手，不算点击
    if (e.target.closest('.reel__sound')) return;
    const now = Date.now();
    if (now - lastTap < 280) {                            // 双击
      clearTimeout(tapTimer); lastTap = 0;
      const h = $('.reel__heart', reel), box = reel.getBoundingClientRect();
      h.style.left = `${e.clientX - box.left}px`; h.style.top = `${e.clientY - box.top}px`;
      h.classList.remove('is-pop'); void h.offsetWidth; h.classList.add('is-pop');
      onDouble && onDouble();
      return;
    }
    lastTap = now;
    tapTimer = setTimeout(() => onTap && onTap(), 280);   // 单击
  });
}

function initShorts(c) {
  const shorts = c.shorts;
  const state = shorts.map(v => ({ liked: false, saved: false, likes: v.likes || 0, mine: [], heart: new Set() }));
  const cards = $$('.ig[data-short]');
  const curVideo = r => $$('.reel__video', r).find(v => v.offsetParent) || $('.reel__video', r);
  let soundOn = false, active = null;

  const syncReel = (r, v = curVideo(r)) => {
    r.classList.toggle('is-muted', v.muted);
    r.classList.toggle('is-paused', v.paused);
  };
  const playCard = r => {
    const v = curVideo(r);
    v.muted = !(soundOn && r === active);
    v.play().then(() => syncReel(r)).catch(() => { v.muted = true; v.play().catch(() => {}); syncReel(r); });
  };
  const stopCard = r => { $$('.reel__video', r).forEach(v => v.pause()); syncReel(r); };

  /* —— 点赞 / 收藏：帖子和全屏同步 —— */
  const refresh = i => {
    const s = state[i];
    $$(`[data-short="${i}"] .ig__like, .igv[data-cur="${i}"] .ig__like`).forEach(b => {
      b.classList.toggle('is-on', s.liked);
      const n = $('.ig__n', b); if (n) n.textContent = s.likes;
    });
    $$(`[data-short="${i}"] .ig__save, .igv[data-cur="${i}"] .ig__save`).forEach(b => b.classList.toggle('is-on', s.saved));
    const cnt = (shorts[i].comments || []).length + s.mine.length;
    $$(`.igv[data-cur="${i}"] .ig__ncomment`).forEach(b => { b.textContent = cnt; });
  };
  const like = (i, force) => {
    const s = state[i];
    if (force && s.liked) return;
    s.liked = !s.liked; s.likes += s.liked ? 1 : -1;
    refresh(i);
  };
  const share = i => {
    const url = `${location.href.split('#')[0]}#short-${shorts[i].no}`;
    copyText(url).then(() => toast(tx({ zh: '链接已复制', ko: '링크가 복사됐어요' })));
  };

  /* —— 帖子卡片 —— */
  const visible = new Set();
  const io = 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => {
    const r = e.target;
    if (e.isIntersecting) { visible.add(r); if (!reduceMotion.matches && !viewer.open) playCard(r); }
    else { visible.delete(r); stopCard(r); }
  }), { threshold: 0.6 });

  cards.forEach(card => {
    const i = +card.dataset.short, r = $('.reel', card);
    if (io) io.observe(r);
    $$('.reel__video', r).forEach(v => {
      v.addEventListener('timeupdate', () => { if (v === curVideo(r) && !r.classList.contains('is-scrub')) r._paint(v); });
      v.addEventListener('play', () => syncReel(r));
      v.addEventListener('pause', () => syncReel(r));
    });
    attachReelGestures(r, () => curVideo(r), {
      onTap: () => viewer.show(i, curVideo(r).currentTime),
      onDouble: () => like(i, true)
    });
    $('.reel__sound', r).addEventListener('click', e => {
      e.stopPropagation();
      const v = curVideo(r);
      soundOn = v.muted || v.paused;
      active = soundOn ? r : null;
      cards.forEach(o => { const or = $('.reel', o); if (or !== r) { $$('.reel__video', or).forEach(x => { x.muted = true; }); syncReel(or); } });
      if (v.paused) playCard(r); else { v.muted = !soundOn; syncReel(r); }
      r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash');
    });
    r.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); viewer.show(i, curVideo(r).currentTime); } });
    $('.ig__like', card).addEventListener('click', () => like(i));
    $('.ig__save', card).addEventListener('click', () => { state[i].saved = !state[i].saved; refresh(i); });
    $('.ig__share', card).addEventListener('click', () => share(i));
    $$('.ig__open', card).forEach(b => b.addEventListener('click', () => viewer.show(i, curVideo(r).currentTime, true)));
    syncReel(r);
  });

  /* —— 全屏查看 —— */
  const viewer = {
    open: false, i: 0, el: null,
    build() {
      const el = document.createElement('div');
      el.className = 'igv';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.innerHTML = `
        <button type="button" class="igv__close" aria-label="关闭 / 닫기">×</button>
        <button type="button" class="igv__nav igv__nav--prev" aria-label="上一个 / 이전">‹</button>
        <button type="button" class="igv__nav igv__nav--next" aria-label="下一个 / 다음">›</button>
        <div class="igv__box">
          <div class="igv__media">
            <div class="reel reel--big">
              <video class="reel__video" playsinline loop></video>
              <span class="reel__play" aria-hidden="true"></span>
              <span class="reel__heart" aria-hidden="true">♥</span>
              <button type="button" class="reel__sound" aria-label="声音 / 소리"></button>
              <div class="reel__bar"><i></i><span class="reel__time"></span></div>
              <div class="igv__rail">
                <button type="button" class="ig__btn ig__like"><span class="ig__icon ig__icon--heart"></span><b class="ig__n"></b></button>
                <button type="button" class="ig__btn igv__sheet-btn"><span class="ig__icon ig__icon--comment"></span><b class="ig__ncomment"></b></button>
                <button type="button" class="ig__btn ig__share"><span class="ig__icon ig__icon--send"></span></button>
              </div>
              <div class="igv__overlay-cap"></div>
            </div>
          </div>
          <aside class="igv__panel">
            <div class="igv__grab" aria-hidden="true"></div>
            <header class="ig__head igv__head"></header>
            <div class="igv__list"></div>
            <div class="ig__actions igv__actions">
              <button type="button" class="ig__btn ig__like"><span class="ig__icon ig__icon--heart"></span><b class="ig__n"></b></button>
              <button type="button" class="ig__btn igv__focus"><span class="ig__icon ig__icon--comment"></span><b class="ig__ncomment"></b></button>
              <button type="button" class="ig__btn ig__share"><span class="ig__icon ig__icon--send"></span></button>
              <button type="button" class="ig__btn ig__save"><span class="ig__icon ig__icon--save"></span></button>
            </div>
            <form class="igv__form">
              <input class="igv__input" maxlength="80" autocomplete="off">
              <button type="submit" class="igv__post"></button>
            </form>
          </aside>
        </div>`;
      document.body.appendChild(el);
      this.el = el;
      const reel = $('.reel', el), video = $('video', el);
      this.reel = reel; this.video = video;
      video.addEventListener('timeupdate', () => { if (!reel.classList.contains('is-scrub')) reel._paint(video); });
      video.addEventListener('play', () => syncReel(reel, video));
      video.addEventListener('pause', () => syncReel(reel, video));
      video.addEventListener('volumechange', () => syncReel(reel, video));
      attachReelGestures(reel, () => video, {
        onTap: () => { if (video.paused) { video.play().catch(() => {}); } else { video.muted = !video.muted; } reel.classList.remove('flash'); void reel.offsetWidth; reel.classList.add('flash'); },
        onDouble: () => like(this.i, true)
      });
      $('.reel__sound', reel).addEventListener('click', e => { e.stopPropagation(); video.muted = !video.muted; if (video.paused) video.play().catch(() => {}); });
      $('.igv__close', el).addEventListener('click', () => this.hide());
      el.addEventListener('click', e => { if (e.target === el) this.hide(); });
      $('.igv__nav--prev', el).addEventListener('click', () => this.show((this.i - 1 + shorts.length) % shorts.length, 0));
      $('.igv__nav--next', el).addEventListener('click', () => this.show((this.i + 1) % shorts.length, 0));
      $$('.ig__like', el).forEach(b => b.addEventListener('click', () => like(this.i)));
      $$('.ig__share', el).forEach(b => b.addEventListener('click', () => share(this.i)));
      $('.ig__save', el).addEventListener('click', () => { state[this.i].saved = !state[this.i].saved; refresh(this.i); });
      $('.igv__sheet-btn', el).addEventListener('click', () => el.classList.toggle('is-sheet'));
      $('.igv__grab', el).addEventListener('click', () => el.classList.remove('is-sheet'));
      $('.igv__focus', el).addEventListener('click', () => $('.igv__input', el).focus());
      // 评论区里点赞单条评论
      $('.igv__list', el).addEventListener('click', e => {
        const b = e.target.closest('.cmt__like'); if (!b) return;
        const key = b.dataset.key, set = state[this.i].heart;
        set.has(key) ? set.delete(key) : set.add(key);
        b.classList.toggle('is-on', set.has(key));
        const n = $('b', b); n.textContent = ((+b.dataset.base) + (set.has(key) ? 1 : 0)) || '';
      });
      // 自己留言（只保存在这次打开的页面里）
      $('.igv__form', el).addEventListener('submit', e => {
        e.preventDefault();
        const input = $('.igv__input', el), t = input.value.trim();
        if (!t) return;
        state[this.i].mine.push(t); input.value = '';
        this.renderList(true); refresh(this.i);
      });
      document.addEventListener('keydown', e => {
        if (!this.open || e.target.closest('.igv__form')) return;
        if (e.key === 'Escape') this.hide();
        if (e.key === 'ArrowRight') this.show((this.i + 1) % shorts.length, 0);
        if (e.key === 'ArrowLeft') this.show((this.i - 1 + shorts.length) % shorts.length, 0);
      });
      $('.lang-btn')?.addEventListener('click', () => setTimeout(() => { if (this.open) this.show(this.i, video.currentTime, el.classList.contains('is-sheet'), true); }, 0));
    },
    renderList(scroll) {
      const v = shorts[this.i], s = state[this.i], list = $('.igv__list', this.el);
      const row = (who, text, likes, key, isReply) => {
        const p = byId(who) || c;
        const on = s.heart.has(key);
        return `
          <div class="cmt${isReply ? ' cmt--reply' : ''}">
            <img class="cmt__avatar" src="${hero(p)}" alt="">
            <div class="cmt__body">
              <p><b>${L(p.name)}</b> ${typeof text === 'string' ? text.replace(/[<>&]/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[ch]) : L(text)}</p>
              <span class="cmt__meta">${L(p.role)}</span>
            </div>
            ${likes != null ? `<button type="button" class="cmt__like${on ? ' is-on' : ''}" data-key="${key}" data-base="${likes}" aria-label="♥"><span class="ig__icon ig__icon--heart"></span><b>${(likes + (on ? 1 : 0)) || ''}</b></button>` : ''}
          </div>`;
      };
      list.innerHTML = `
        <div class="cmt cmt--cap">
          <img class="cmt__avatar" src="${hero(c)}" alt="">
          <div class="cmt__body"><p><b>${L(c.name)}</b> ${L(v.desc)}</p><span class="cmt__meta">♫ ${L(v.music || '')}</span></div>
        </div>
        ${(v.comments || []).map((m, k) => row(m.who, m.text, m.likes, `c${k}`) + (m.reply ? row(c.id, m.reply, 0, `r${k}`, true) : '')).join('')}
        ${s.mine.map((t, k) => `
          <div class="cmt cmt--me">
            <span class="cmt__avatar cmt__avatar--me">${tx({ zh: '我', ko: '나' })}</span>
            <div class="cmt__body"><p><b>${tx({ zh: '我', ko: '나' })}</b> ${t.replace(/[<>&]/g, ch => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[ch])}</p><span class="cmt__meta">${tx({ zh: '刚刚', ko: '방금' })}</span></div>
          </div>`).join('')}`;
      if (scroll) list.scrollTop = list.scrollHeight;
    },
    show(i, t = 0, sheet = false, keepSound = false) {
      if (!this.el) this.build();
      const el = this.el, v = shorts[i], lang = getLang();
      const wasMuted = this.video.muted;
      this.i = i;
      el.dataset.cur = i;
      el.classList.toggle('is-sheet', !!sheet);
      $('.igv__head', el).innerHTML = `
        <img class="ig__avatar" src="${hero(c)}" alt="">
        <div class="ig__who"><b>${L(c.name)}</b><span class="ig__music">♫ ${L(v.music || '')}</span></div>`;
      $('.igv__overlay-cap', el).innerHTML = `<b>${L(c.name)}</b> ${L(v.title)}<span>♫ ${L(v.music || '')}</span>`;
      $('.igv__input', el).placeholder = tx({ zh: `以「我」的身份给${c.name.zh}留言…`, ko: `${c.name.ko}에게 댓글 남기기…` });
      $('.igv__post', el).textContent = tx({ zh: '发布', ko: '게시' });
      $$('.igv__nav', el).forEach(b => { b.hidden = shorts.length < 2; });
      this.renderList();
      refresh(i);
      const video = this.video;
      video.src = shortSrc(c, v, lang);
      video.poster = shortPoster(c, v);
      this.reel.classList.toggle('reel--contain', v.fit === 'contain');
      video.muted = keepSound ? wasMuted : false;     // 进入全屏默认打开声音（和 Instagram 一样）
      video.addEventListener('loadedmetadata', () => { try { video.currentTime = t; } catch (e) { /* 忽略 */ } }, { once: true });
      video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
      if (!this.open) {
        this.open = true;
        this.lastFocus = document.activeElement;
        cards.forEach(card => stopCard($('.reel', card)));
        document.documentElement.classList.add('igv-lock');
        requestAnimationFrame(() => el.classList.add('is-open'));
        $('.igv__close', el).focus();
      }
    },
    hide() {
      if (!this.open) return;
      this.open = false;
      this.video.pause();
      this.el.classList.remove('is-open', 'is-sheet');
      document.documentElement.classList.remove('igv-lock');
      this.lastFocus?.focus?.();
      visible.forEach(r => { if (!reduceMotion.matches) playCard(r); });
    }
  };

  // 切换语言：帖子里换成对应语言的那一版
  $('.lang-btn')?.addEventListener('click', () => setTimeout(() => cards.forEach(card => {
    const r = $('.reel', card);
    $$('.reel__video', r).forEach(v => { if (!v.offsetParent) { v.pause(); v.muted = true; } });
    if (visible.has(r) && !reduceMotion.matches && !viewer.open) playCard(r); else syncReel(r);
  }), 0));

  // 网址带 #short-01 时直接打开
  const m = location.hash.match(/^#short-(\d+)/);
  if (m) { const i = shorts.findIndex(v => v.no === m[1]); if (i >= 0) setTimeout(() => viewer.show(i, 0, true), 300); }
}


/* ==========================================================================
   启动
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch (e) { /* 忽略 */ }
  setLang(saved === 'ko' ? 'ko' : 'zh');

  const page = document.body.dataset.page;
  renderNav(page === 'home' ? '' : 'index.html');
  if (page === 'home') renderHome();
  if (page === 'character') renderCharacter();
  initZoom();
  initScrubText();
  initReveal();
  startEngine();
});
