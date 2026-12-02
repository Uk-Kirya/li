/* ==========================================================================
   Los—IT · main.js (vanilla, без зависимостей; Lenis — опционально)
   ========================================================================== */
(() => {
  'use strict';
  const doc = document.documentElement;
  doc.classList.remove('no-js');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isMobile = () => innerWidth <= 760;

  /* ---------- Плавный скролл (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis && !reduce && fine) {
    lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const scrollToEl = (el) => {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -90 });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  // Якорные ссылки (#id и /#id на той же странице) — плавный скролл
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || url.hash.length < 2) return;
    const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!el) return;
    e.preventDefault();
    closeMenu();
    scrollToEl(el);
    history.replaceState(null, '', url.hash);
  });

  /* ---------- Курсор: gooey-шлейф ----------
     20 точек догоняют друг друга; в простое — «дышат» по синусоиде.
     На ссылках/кнопках голова раздувается, data-cursor="текст" — подпись. */
  if (fine && !reduce) initCursor();
  function initCursor() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'goo-svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.innerHTML = '<defs><filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur"/><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 35 -15" result="goo"/><feComposite in="SourceGraphic" in2="goo" operator="atop"/></filter></defs>';
    document.body.appendChild(svg);

    const root = document.createElement('div');
    root.className = 'cursor';
    root.setAttribute('aria-hidden', 'true');
    document.body.appendChild(root);
    const label = document.createElement('div');
    label.className = 'cursor-label';
    document.body.appendChild(label);

    const AMOUNT = 20, SINE = Math.floor(AMOUNT * 0.3), W = 26, IDLE = 150;
    const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    let idle = false, timer, hover = 0, hoverT = 0, shown = false;
    const dots = Array.from({ length: AMOUNT }, (_, i) => {
      const el = document.createElement('span');
      root.appendChild(el);
      const scale = 1 - 0.05 * i;
      return { el, i, x: mouse.x, y: mouse.y, scale, range: W / 2 - (W / 2) * scale + 2, ax: 0, ay: 0, lx: 0, ly: 0 };
    });
    root.style.opacity = '0';

    const goIdle = () => { idle = true; dots.forEach((d) => { d.lx = d.x; d.ly = d.y; d.ax = Math.random() * Math.PI * 2; d.ay = Math.random() * Math.PI * 2; }); };
    addEventListener('pointermove', (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      label.style.left = e.clientX + 'px'; label.style.top = e.clientY + 'px';
      if (!shown) { shown = true; root.style.opacity = '1'; }
      clearTimeout(timer); idle = false; timer = setTimeout(goIdle, IDLE);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { root.style.opacity = '0'; shown = false; });

    const HOV = 'a, button, summary, label, input, select, textarea, [data-cursor], .media';
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest(HOV);
      hoverT = t ? 1 : 0;
      const txt = t && t.closest('[data-cursor]') ? t.closest('[data-cursor]').dataset.cursor : '';
      label.textContent = txt;
      label.classList.toggle('is-on', !!txt);
    });
    document.addEventListener('pointerdown', () => { hover = -0.5; });

    (function render() {
      hover += (hoverT - hover) * 0.15;
      let x = mouse.x, y = mouse.y;
      dots.forEach((d, i) => {
        const next = dots[i + 1] || dots[0];
        d.x = x; d.y = y;
        if (idle && i > SINE) {
          d.ax += 0.05; d.ay += 0.05;
          d.x = d.lx + Math.sin(d.ax) * d.range;
          d.y = d.ly + Math.sin(d.ay) * d.range;
        }
        const s = d.scale * (1 + hover * (i < 4 ? 1.2 - i * 0.2 : 0.15));
        d.el.style.transform = `translate3d(${d.x}px, ${d.y}px, 0) scale(${s})`;
        if (!idle || i <= SINE) { x += (next.x - d.x) * 0.35; y += (next.y - d.y) * 0.35; }
      });
      requestAnimationFrame(render);
    })();
  }

  /* ---------- Header: прячется при скролле вниз ---------- */
  const header = $('.header');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (header && !doc.classList.contains('menu-open')) header.classList.toggle('is-hidden', y > lastY && y > 300);
    lastY = y;
  }, { passive: true });

  /* ---------- Мобильное меню ---------- */
  const burger = $('.burger');
  function closeMenu() { doc.classList.remove('menu-open'); burger && burger.setAttribute('aria-expanded', 'false'); lenis && lenis.start(); }
  burger && burger.addEventListener('click', () => {
    const open = doc.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', String(open));
    if (lenis) open ? lenis.stop() : lenis.start();
  });
  $$('.mmenu a').forEach((a) => a.addEventListener('click', closeMenu));

  /* ---------- Переносы в заголовках ----------
     Расставляет мягкие переносы (&shy;) в длинных русских словах по слоговым правилам.
     Браузер ставит дефис только там, где слово реально не помещается. */
  const hyphenate = (() => {
    const A = '[абвгдеёжзийклмнопрстуфхцчшщъыьэюя]', G = '[аеёиоуыэюя]', S = '[бвгджзклмнпрстфхцчшщ]', X = '[йъь]';
    const rules = [
      new RegExp(`(${X})(${A}${A})`, 'ig'),
      new RegExp(`(${G})(${G}${A})`, 'ig'),
      new RegExp(`(${G}${S})(${S}${G})`, 'ig'),
      new RegExp(`(${S}${G})(${S}${G})`, 'ig'),
      new RegExp(`(${G}${S})(${S}${S}${G})`, 'ig'),
      new RegExp(`(${G}${S}${S})(${S}${S}${G})`, 'ig'),
    ];
    const word = (w) => {
      if (w.length < 8 || w.includes('­')) return w;
      rules.forEach((r) => { w = w.replace(r, '$1­$2').replace(r, '$1­$2'); });
      return w;
    };
    return (el) => {
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n; while ((n = tw.nextNode())) n.textContent = n.textContent.replace(/[а-яё]{8,}/gi, word);
    };
  })();
  $$('.h1, .h2, .h3, .display, .hero__title, .module__t, .fmt__title, .feature__title, .doc__body h2, .modal__title, .review__cta p, .footer__big, .manifesto').forEach(hyphenate);

  /* ---------- Разбивка заголовков на слова ---------- */
  function splitWords(el) {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'wd';
            const inner = document.createElement('span'); inner.textContent = p; inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.matches('svg, img, br, .no-split')) walk(n);
      });
    };
    walk(el);
  }
  $$('[data-split]').forEach(splitWords);

  /* ---------- Появление при скролле ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  $$('[data-reveal], [data-split]').forEach((el) => io.observe(el));

  /* ---------- Манифест: слова проявляются по мере скролла ---------- */
  $$('[data-manifesto]').forEach((el) => {
    const words = [];
    [...el.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
          const s = document.createElement('span'); s.className = 'w'; s.textContent = p; frag.appendChild(s); words.push(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) { n.classList.add('w'); words.push(n); }
    });
    const update = () => {
      const r = el.getBoundingClientRect();
      const p = Math.min(Math.max((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35), 0), 1);
      const n = Math.round(p * words.length * 1.05);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    addEventListener('scroll', update, { passive: true }); update();
  });

  /* ---------- Счётчики ---------- */
  const cio = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      const el = e.target, to = parseFloat(el.dataset.count), dur = 1400, t0 = performance.now();
      const fmt = (v) => Math.round(v).toLocaleString('ru-RU');
      if (reduce) { el.textContent = fmt(to); return; }
      (function tick(t) {
        const k = Math.min((t - t0) / dur, 1), ease = 1 - Math.pow(1 - k, 4);
        el.textContent = fmt(to * ease);
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => cio.observe(el));

  /* ---------- Магнитные кнопки ---------- */
  if (fine && !reduce) $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });

  /* ---------- Параллакс карточек в хиро ---------- */
  const depthEls = $$('[data-depth]');
  if (depthEls.length && fine && !reduce) {
    let mx = 0, my = 0, cx = 0, cy = 0;
    addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
    (function loop() {
      cx += (mx - cx) * 0.06; cy += (my - cy) * 0.06;
      depthEls.forEach((el) => {
        const d = parseFloat(el.dataset.depth), rot = el.dataset.rot || 0;
        el.style.transform = `translate3d(${cx * d * -60}px, ${cy * d * -60 - scrollY * d * 0.25}px, 0) rotate(${rot}deg)`;
      });
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- «Печатающийся» код ---------- */
  $$('[data-typing]').forEach((el) => {
    const lines = JSON.parse(el.dataset.typing);
    let started = false;
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting || started) return;
      started = true; o.disconnect();
      let li = 0, ci = 0, out = '';
      const caret = '<span class="caret"></span>';
      const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      (function step() {
        if (li >= lines.length) { setTimeout(() => { li = 0; ci = 0; out = ''; step(); }, 2600); return; }
        const line = lines[li];
        if (ci <= line.length) { el.innerHTML = out + esc(line.slice(0, ci)) + caret; ci++; setTimeout(step, 38 + Math.random() * 50); }
        else { out += esc(line) + '<br>'; li++; ci = 0; setTimeout(step, 260); }
      })();
    }, { threshold: 0.4 }).observe(el);
  });

  /* ---------- Горизонтальный скролл (направления) ---------- */
  $$('[data-hscroll]').forEach((sec) => {
    const track = $('.hscroll__track', sec), bar = $('.hscroll__progress i', sec);
    const setH = () => {
      if (isMobile()) { sec.style.height = ''; track.style.transform = ''; return; }
      const dist = track.scrollWidth - innerWidth;
      sec.style.height = (innerHeight + Math.max(dist, 0)) + 'px';
    };
    const update = () => {
      if (isMobile()) return;
      const r = sec.getBoundingClientRect();
      const max = sec.offsetHeight - innerHeight;
      const p = Math.min(Math.max(-r.top / max, 0), 1);
      const dist = track.scrollWidth - innerWidth;
      track.style.transform = `translate3d(${-dist * p}px, 0, 0)`;
      if (bar) bar.style.width = (p * 100) + '%';
    };
    setH(); update();
    addEventListener('resize', () => { setH(); update(); });
    addEventListener('scroll', update, { passive: true });
  });

  /* ---------- Табы треков (возраст) ---------- */
  $$('[data-tabs]').forEach((box) => {
    const tabs = $$('[role="tab"]', box);
    const select = (tab) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        panel.hidden = !on;
        if (on) { panel.classList.remove('is-anim'); void panel.offsetWidth; panel.classList.add('is-anim'); }
      });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        n.focus(); select(n);
      });
    });
    // ссылки вида #age-teens из хиро сразу переключают таб
    $$('[data-age-link]').forEach((a) => a.addEventListener('click', () => {
      const t = tabs.find((x) => x.dataset.age === a.dataset.ageLink); if (t) select(t);
    }));
  });

  /* ---------- Проверка пароля (ничего не отправляется) ---------- */
  $$('[data-pwd]').forEach((box) => {
    const input = $('input', box), segs = $$('.pwd__meter i', box), verdict = $('.pwd__verdict', box), tips = $$('[data-rule]', box), eye = $('.pwd__eye', box);
    const common = ['123456', 'password', 'qwerty', '111111', '12345678', 'abc123', '123123', 'qwerty123', '1q2w3e', 'iloveyou', 'admin', 'пароль', 'йцукен', '000000', '654321', 'football', 'minecraft', 'roblox'];
    const colors = ['#ff5c39', '#ff8a3d', '#ffe14d', '#9be15d', '#c8ff2e'];
    const fmtTime = (s) => {
      if (s < 1) return 'меньше секунды';
      const u = [[31536000 * 1e6, 'миллионов лет'], [31536000 * 1000, 'тысяч лет'], [31536000, 'лет'], [86400, 'дней'], [3600, 'часов'], [60, 'минут'], [1, 'секунд']];
      for (const [k, n] of u) if (s >= k) { const v = s / k; return (v > 999 ? '∞ ' : Math.round(v) + ' ') + n; }
    };
    const check = () => {
      const v = input.value;
      const rules = { len: v.length >= 12, case: /[a-zа-я]/.test(v) && /[A-ZА-Я]/.test(v), num: /\d/.test(v), sym: /[^\w\sа-яА-ЯёЁ]/.test(v) };
      tips.forEach((t) => t.classList.toggle('ok', !!rules[t.dataset.rule]));
      verdict.classList.toggle('is-empty', !v);
      if (!v) { segs.forEach((s) => (s.style.background = '')); verdict.textContent = 'Введи пароль — посмотрим, за сколько его взломают'; return; }
      let pool = 0;
      if (/[a-z]/.test(v)) pool += 26; if (/[A-Z]/.test(v)) pool += 26; if (/[а-яё]/.test(v)) pool += 33; if (/[А-ЯЁ]/.test(v)) pool += 33;
      if (/\d/.test(v)) pool += 10; if (/[^\w\sа-яА-ЯёЁ]/.test(v)) pool += 32;
      let bits = v.length * Math.log2(Math.max(pool, 2));
      const low = v.toLowerCase();
      if (common.some((c) => low.includes(c))) bits = Math.min(bits, 10);
      if (/(.)\1{2,}/.test(v)) bits *= 0.7;
      if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf|йцук)/i.test(v)) bits *= 0.6;
      const seconds = Math.pow(2, bits) / 2 / 1e10; // ~10 млрд попыток в секунду
      const lvl = bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
      segs.forEach((s, i) => (s.style.background = i <= lvl ? colors[lvl] : ''));
      const words = ['Взлом за', 'Слабовато: взлом за', 'Неплохо: взлом за', 'Крепкий: взлом за', 'Бронебойный: взлом за'];
      verdict.innerHTML = `${words[lvl]} <span style="color:${colors[lvl]}">${fmtTime(seconds)}</span>`;
    };
    input.addEventListener('input', check);
    eye && eye.addEventListener('click', () => { input.type = input.type === 'password' ? 'text' : 'password'; });
    check();
  });

  /* ---------- Модалка записи ---------- */
  const modal = $('#modal');
  let lastFocus = null;
  const openModal = (plan, format) => {
    if (!modal) return;
    lastFocus = document.activeElement;
    modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false');
    const sel = $('select[name="plan"]', modal);
    if (sel && plan) sel.value = plan;
    if (format) {
      const radio = $(`input[name="format"][value="${format}"]`, modal);
      if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    lenis && lenis.stop();
    setTimeout(() => { const f = $('input', modal); f && f.focus(); }, 300);
  };
  const closeModal = () => {
    if (!modal) return;
    modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true');
    lenis && lenis.start();
    lastFocus && lastFocus.focus();
  };
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-modal-open]');
    if (o) { e.preventDefault(); closeMenu(); openModal(o.dataset.plan, o.dataset.format); }
    if (e.target.closest('[data-modal-close]')) closeModal();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); closeLightbox(); closeMenu(); } });

  /* ---------- Формы: маска телефона, валидация, отправка ---------- */
  const mask = (input) => {
    input.addEventListener('input', () => {
      const raw = input.value, hasPrefix = raw.includes('+7');
      let digits = raw.replace('+7', '').replace(/\D/g, '');
      // ввели/вставили номер с 8 или 7 в начале — убираем код страны
      if ((!hasPrefix || digits.length > 10) && /^[78]/.test(digits)) digits = digits.slice(1);
      const d = ('7' + digits).slice(0, 11);
      const p = ['+7'];
      if (d.length > 1) p.push(' (' + d.slice(1, 4));
      if (d.length >= 4) p[1] += ')';
      if (d.length > 4) p.push(' ' + d.slice(4, 7));
      if (d.length > 7) p.push('-' + d.slice(7, 9));
      if (d.length > 9) p.push('-' + d.slice(9, 11));
      input.value = p.join('');
    });
    input.addEventListener('focus', () => { if (!input.value) { input.value = '+7 ('; setTimeout(() => input.setSelectionRange(99, 99), 0); } });
    input.addEventListener('blur', () => { if (input.value.replace(/\D/g, '').length <= 1) input.value = ''; });
  };
  $$('input[type="tel"]').forEach(mask);

  const PHONE = '+7 928 449-30-40';

  // Токен reCAPTCHA v3. Ключ сайта — из <meta name="recaptcha-site-key"> (partials/counters.html)
  const getRecaptchaToken = () => new Promise((resolve, reject) => {
    const key = (document.querySelector('meta[name="recaptcha-site-key"]') || {}).content;
    if (!key || !window.grecaptcha) return reject(new Error('reCAPTCHA не загрузилась'));
    const timer = setTimeout(() => reject(new Error('reCAPTCHA timeout')), 10000);
    window.grecaptcha.ready(() => {
      window.grecaptcha.execute(key, { action: 'submit' })
        .then((token) => { clearTimeout(timer); token ? resolve(token) : reject(new Error('empty token')); })
        .catch((e) => { clearTimeout(timer); reject(e); });
    });
  });

  // Цель Яндекс.Метрики (номер счётчика — window.YM_ID из partials/counters.html)
  const ymGoal = (goal) => {
    if (typeof window.ym === 'function' && window.YM_ID) try { window.ym(window.YM_ID, 'reachGoal', goal); } catch (_) {}
  };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-call]')) ymGoal('call'); });

  $$('form[data-lead]').forEach((form) => {
    const err = $('.form__err', form);
    // Подсказка про онлайн-формат (робототехника — только офлайн)
    const hint = $('[data-online-hint]', form);
    const syncHint = () => { if (hint) hint.hidden = form.elements.format.value !== 'online'; };
    form.addEventListener('change', (e) => { if (e.target.name === 'format') syncHint(); });
    syncHint();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let ok = true;
      const name = form.elements.name, phone = form.elements.phone, agree = form.elements.agree;
      [name, phone].forEach((f) => f.closest('.field').classList.remove('is-error'));
      if (!name.value.trim()) { name.closest('.field').classList.add('is-error'); ok = false; }
      if (phone.value.replace(/\D/g, '').length !== 11) { phone.closest('.field').classList.add('is-error'); ok = false; }
      if (!agree.checked) { ok = false; err.textContent = 'Нужно согласие на обработку персональных данных'; }
      if (!ok) { if (!err.textContent) err.textContent = 'Проверь имя и телефон'; return; }
      err.textContent = '';
      const btn = $('button[type="submit"]', form);
      btn.disabled = true;
      // превью (file:// или data-demo) — ничего не отправляем, просто показываем успех
      const isPreview = location.protocol === 'file:' || form.hasAttribute('data-demo');
      try {
        if (!isPreview) {
          // 1. reCAPTCHA v3: без токена форма не отправляется
          try {
            form.elements.g_recaptcha_response.value = await getRecaptchaToken();
          } catch (_) {
            throw new Error('captcha');
          }
          // 2. Отправка на сервер: POST /api/lead (JSON)
          const data = Object.fromEntries(new FormData(form).entries());
          data.page = location.pathname;
          const res = await fetch(form.getAttribute('action') || '/api/lead', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error || res.status);
          }
        }
        form.classList.add('is-sent');
        ymGoal('lead');
      } catch (x) {
        err.textContent = x.message === 'captcha'
          ? 'Не удалось пройти проверку reCAPTCHA. Обновите страницу и попробуйте ещё раз — или позвоните: ' + PHONE
          : 'Не получилось отправить заявку. Позвоните: ' + PHONE;
      } finally { btn.disabled = false; }
    });
  });

  /* ---------- Видео-отзывы ---------- */
  $$('.review').forEach((r) => {
    const v = $('video', r), b = $('.media__play', r);
    if (!v || !b) return;
    b.addEventListener('click', () => {
      $$('.review video').forEach((o) => { if (o !== v) { o.pause(); o.closest('.review').classList.remove('is-playing'); } });
      v.controls = true; v.play(); r.classList.add('is-playing');
    });
    v.addEventListener('ended', () => { r.classList.remove('is-playing'); v.controls = false; });
  });

  /* ---------- Фильтр галереи ---------- */
  $$('[data-filter]').forEach((box) => {
    const grid = $(box.dataset.filter);
    $$('button', box).forEach((b) => b.addEventListener('click', () => {
      $$('button', box).forEach((x) => x.classList.toggle('is-active', x === b));
      $$('.media', grid).forEach((m) => m.classList.toggle('is-hidden', b.dataset.type !== 'all' && m.dataset.type !== b.dataset.type));
    }));
  });

  /* ---------- Лайтбокс ---------- */
  const lb = $('#lightbox');
  let lbItems = [], lbIndex = 0;
  function showLb() {
    const a = lbItems[lbIndex], stage = $('.lightbox__stage', lb);
    const src = a.getAttribute('href'), type = a.dataset.type;
    stage.innerHTML = type === 'video'
      ? `<video src="${src}" controls autoplay playsinline></video>`
      : `<img src="${src}" alt="${(a.querySelector('img') || {}).alt || ''}">`;
  }
  function closeLightbox() {
    if (!lb || !lb.classList.contains('is-open')) return;
    lb.classList.remove('is-open'); $('.lightbox__stage', lb).innerHTML = ''; lenis && lenis.start();
  }
  if (lb) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-lb]');
      if (!a) return;
      e.preventDefault();
      lbItems = $$(`[data-lb="${a.dataset.lb}"]`).filter((x) => !x.classList.contains('is-hidden'));
      lbIndex = lbItems.indexOf(a);
      showLb(); lb.classList.add('is-open'); lenis && lenis.stop();
    });
    $('.lightbox__close', lb).addEventListener('click', closeLightbox);
    $('.lightbox__prev', lb).addEventListener('click', () => { lbIndex = (lbIndex - 1 + lbItems.length) % lbItems.length; showLb(); });
    $('.lightbox__next', lb).addEventListener('click', () => { lbIndex = (lbIndex + 1) % lbItems.length; showLb(); });
    lb.addEventListener('click', (e) => { if (e.target === lb) closeLightbox(); });
    addEventListener('keydown', (e) => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'ArrowRight') $('.lightbox__next', lb).click();
      if (e.key === 'ArrowLeft') $('.lightbox__prev', lb).click();
    });
  }

  /* ---------- Программа: подсветка активного трека ---------- */
  const pTabs = $$('.p-tabs a');
  if (pTabs.length) {
    const secs = pTabs.map((a) => $(a.getAttribute('href')));
    const spy = () => {
      let cur = 0;
      secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.4) cur = i; });
      pTabs.forEach((a, i) => a.classList.toggle('is-active', i === cur));
      const bar = pTabs[cur].parentElement, act = pTabs[cur];
      if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: act.offsetLeft - 6, behavior: 'smooth' });
    };
    addEventListener('scroll', spy, { passive: true }); spy();
    if (location.hash) setTimeout(() => scrollToEl($(location.hash)), 200);
  }

  /* ---------- Текстовые страницы: оглавление ---------- */
  const toc = $('[data-toc]');
  if (toc) {
    const hs = $$('.doc__body h2');
    hs.forEach((h, i) => {
      h.id = h.id || 'p' + (i + 1);
      const a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.textContent.replace(/\u00AD/g, ''); toc.appendChild(a);
    });
    const links = $$('a', toc);
    addEventListener('scroll', () => {
      let cur = 0; hs.forEach((h, i) => { if (h.getBoundingClientRect().top < 160) cur = i; });
      links.forEach((a, i) => a.classList.toggle('is-active', i === cur));
    }, { passive: true });
  }

  /* ---------- Cookie-плашка ---------- */
  const cookie = $('#cookie');
  try {
    if (cookie && !localStorage.getItem('losit-cookie')) {
      setTimeout(() => cookie.classList.add('is-on'), 1800);
      $('button', cookie).addEventListener('click', () => { localStorage.setItem('losit-cookie', '1'); cookie.classList.remove('is-on'); });
    }
  } catch (_) { /* приватный режим */ }

  $$('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
})();
