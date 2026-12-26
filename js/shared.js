/* =====================================================================
   NINETEEN 3D TEAM — Общие компоненты для всех страниц:
   - Логотип logo-10.svg с автоматическим резервным знаком XIX
   - Бургер-меню с анимацией шторки и посимвольным hover-переворотом (006.mp4)
   - Кастомный курсор
   - Звуковой движок Web Audio API
   - Раскрытие блоков при скролле
   ===================================================================== */

(function () {
  const cfg = window.STUDIO_CONFIG || {};

  // Резервный векторный логотип XIX (если logo-10.svg ещё не скопирован в папку)
  const FALLBACK_LOGO_SVG = `
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="4" fill="#f4f3f0"/>
      <path d="M13 18L24.5 46M24.5 18L13 46" stroke="#23201f" stroke-width="2.6" stroke-linecap="square"/>
      <path d="M32 18V46" stroke="#23201f" stroke-width="2.6" stroke-linecap="square"/>
      <path d="M39.5 18L51 46M51 18L39.5 46" stroke="#23201f" stroke-width="2.6" stroke-linecap="square"/>
    </svg>`;

  function buildLogoHTML() {
    const primary = cfg.logoPath || "logo-10.svg";
    const alt = cfg.logoFallbackPath || "images/logo-10.svg";
    return `<img src="${primary}" alt="${cfg.fullBrand || "NINETEEN 3D TEAM"}" data-fallback-src="${alt}">`;
  }

  function hydrateLogoSlots() {
    document.querySelectorAll(".logo-slot").forEach((slot) => {
      if (slot.dataset.hydrated) return;
      slot.dataset.hydrated = "1";
      slot.innerHTML = buildLogoHTML();
      const img = slot.querySelector("img");
      if (!img) return;
      let triedAlt = false;
      img.addEventListener("error", () => {
        if (!triedAlt && img.dataset.fallbackSrc && img.getAttribute("src") !== img.dataset.fallbackSrc) {
          triedAlt = true;
          img.setAttribute("src", img.dataset.fallbackSrc);
        } else {
          slot.innerHTML = FALLBACK_LOGO_SVG;
        }
      });
    });
  }

  /* -------------------------------------------------------------------
     WEB AUDIO ENGINE (процедурный эмбиент + UI-клики)
     ------------------------------------------------------------------- */
  const CHORDS = {
    twilight: [138.59, 207.65, 246.94, 311.13, 369.99],
    day: [174.61, 220.0, 261.63, 329.63, 392.0]
  };

  const SoundEngine = (() => {
    let ctx = null;
    let masterGain = null;
    let filterNode = null;
    let oscs = [];
    let customAudio = null;
    let initialized = false;
    let enabled = false;
    let currentMood = "twilight";

    function init() {
      if (initialized) return;
      initialized = true;

      if (cfg.customAudioUrl) {
        customAudio = new Audio(cfg.customAudioUrl);
        customAudio.loop = true;
        customAudio.volume = 0.4;
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      masterGain.connect(ctx.destination);

      filterNode = ctx.createBiquadFilter();
      filterNode.type = "lowpass";
      filterNode.frequency.value = 460;
      filterNode.Q.value = 1.3;
      filterNode.connect(masterGain);

      const padGain = ctx.createGain();
      padGain.gain.value = 0.22;
      padGain.connect(filterNode);

      const chord = CHORDS[currentMood] || CHORDS.twilight;
      oscs = chord.map((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? "sine" : (idx % 2 === 0 ? "triangle" : "sine");
        osc.frequency.value = freq;
        osc.detune.value = (idx - 2) * 5;
        gain.gain.value = idx === 0 ? 0.34 : 0.14;
        osc.connect(gain);
        gain.connect(padGain);
        osc.start();
        return { osc, gain };
      });

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "sine";
      sub.frequency.value = chord[0] * 0.5;
      subGain.gain.value = 0.26;
      sub.connect(subGain);
      subGain.connect(padGain);
      sub.start();
      oscs.push({ osc: sub, gain: subGain, isSub: true });

      setInterval(() => {
        if (!enabled || !ctx || ctx.state !== "running") return;
        if (Math.random() < 0.38) return;
        const notes = CHORDS[currentMood] || CHORDS.twilight;
        const f = notes[Math.floor(Math.random() * notes.length)] * (Math.random() > 0.5 ? 2 : 4);
        playChime(f, 0.036, 2.6);
      }, 2400);
    }

    function playChime(freq, peak = 0.045, dur = 1.6) {
      if (!ctx || !masterGain || !enabled) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g);
      g.connect(masterGain);
      o.start(now);
      o.stop(now + dur + 0.05);
    }

    function setEnabled(on) {
      init();
      enabled = !!on;
      try { sessionStorage.setItem("xix_audio", enabled ? "1" : "0"); } catch (e) {}

      if (customAudio) {
        if (enabled) customAudio.play().catch(() => {});
        else customAudio.pause();
      } else if (ctx && masterGain) {
        if (enabled && ctx.state === "suspended") ctx.resume().catch(() => {});
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
        masterGain.gain.exponentialRampToValueAtTime(enabled ? 0.40 : 0.0001, now + 0.65);
      }

      const btn = document.getElementById("sound-toggle");
      const label = document.getElementById("sound-label");
      if (btn) btn.classList.toggle("is-playing", enabled);
      if (label) label.textContent = enabled ? "Звук" : "Выкл";
    }

    function shiftMood(mood) {
      currentMood = CHORDS[mood] ? mood : "twilight";
      if (!ctx || customAudio) return;
      const chord = CHORDS[currentMood];
      const now = ctx.currentTime;
      oscs.forEach((item, idx) => {
        const target = item.isSub ? chord[0] * 0.5 : chord[idx];
        if (target) item.osc.frequency.exponentialRampToValueAtTime(target, now + 1.0);
      });
      playChime(chord[3] * 2, 0.042, 1.6);
    }

    function clickTick() {
      if (!enabled || !ctx || customAudio) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(620, now);
      o.frequency.exponentialRampToValueAtTime(190, now + 0.06);
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      o.connect(g);
      g.connect(masterGain);
      o.start(now);
      o.stop(now + 0.08);
    }

    function updateModulation(scrollNorm, velocity) {
      if (!filterNode || !ctx || !enabled || customAudio) return;
      const targetFreq = 360 + scrollNorm * 520 + Math.min(Math.abs(velocity) * 2000, 860);
      filterNode.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.14);
    }

    return {
      setEnabled,
      isEnabled: () => enabled,
      shiftMood,
      clickTick,
      updateModulation,
      playChime
    };
  })();

  /* -------------------------------------------------------------------
     РЕНДЕР ОБЩЕЙ ШАПКИ, БУРГЕР-МЕНЮ (006.mp4 + 007.jpg) И КУРСОРА
     ------------------------------------------------------------------- */
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderMenuLineSwap(text) {
    const safe = escapeHtml(text);
    return `
      <span class="menu-line-swap" data-text="${safe}">
        <span class="menu-line-front">${safe}</span>
        <span class="menu-line-back" aria-hidden="true">${safe}</span>
      </span>
    `;
  }

  function injectSharedChrome() {
    const activeNav = document.body.dataset.nav || "";
    const statusText = document.body.dataset.status || "01 / Зона дивана";
    const showStatus = document.body.dataset.showStatus !== "false";

    // Шапка
    const headerHost = document.getElementById("shared-header");
    if (headerHost) {
      headerHost.innerHTML = `
        <header class="site-header">
          <a href="index.html#hero" class="brand-link" data-cursor="ГЛАВНАЯ">
            <span class="logo-slot"></span>
          </a>

         <!-- ${showStatus ? `
          <div class="header-status">
            <span class="status-dot"></span>
            <span id="status-scene-text">${statusText}</span>
          </div>` : ``} -->

         <div class="header-controls">
            <button id="menu-toggle" class="pill-btn burger-btn" type="button" aria-label="Открыть меню" aria-expanded="false" aria-controls="menu-overlay" data-cursor="МЕНЮ">
              <span class="burger-lines" aria-hidden="true">
                <span></span><span></span><span></span>
              </span>
            </button>
          </div>
        </header>
      `;
    }

    // Бургер-меню (порядок и названия из ТЗ пользователя п.1)
    const menuItems = [
      { num: "01", label: "Главная", href: "index.html#hero", key: "home" },
      { num: "02", label: "Подход студии", href: "index.html#philosophy", key: "philosophy" },
      { num: "03", label: "Услуги", href: "services.html", key: "services" },
      { num: "04", label: "Проекты", href: "index.html#cases", key: "cases" },
      { num: "05", label: "Контакты", href: "index.html#contact", key: "contact" }
    ];

    const menuLead = document.createElement("div");
    menuLead.className = "menu-curtain-lead";
    menuLead.id = "menu-curtain-lead";
    menuLead.setAttribute("aria-hidden", "true");
    document.body.appendChild(menuLead);

    const menuOverlay = document.createElement("nav");
    menuOverlay.className = "menu-overlay";
    menuOverlay.id = "menu-overlay";
    menuOverlay.setAttribute("aria-label", "Основная навигация");
    menuOverlay.innerHTML = `
      <button id="menu-close-box" class="menu-close-box" type="button" aria-label="Закрыть меню" data-cursor="ЗАКРЫТЬ">×</button>
      <div class="menu-links-wrap">
        <div class="menu-links">
          ${menuItems.map((it, idx) => `
            <div class="menu-item-mask">
              <a href="${it.href}"
                 class="menu-item-link ${activeNav === it.key ? "is-current" : ""}"
                 style="--idx:${idx}"
                 aria-label="${it.label}"
                 data-menu-close
                 data-cursor="ОТКРЫТЬ">
                <span class="menu-item-num">${it.num}</span>
                <span class="menu-item-text">${renderMenuLineSwap(it.label)}</span>
              </a>
            </div>
          `).join("")}
        </div>
      </div>
      <div class="menu-bottom">
        <div>© ${cfg.year || "2026"} ${cfg.fullBrand || "NINETEEN 3D TEAM"}</div>
        <div>
          <a href="${cfg.telegramUrl}" target="_blank" rel="noopener" data-cursor="ОТКРЫТЬ">Telegram ↗</a>
          <a href="${cfg.whatsappUrl}" target="_blank" rel="noopener" data-cursor="ОТКРЫТЬ">WhatsApp ↗</a>
        </div>
      </div>
    `;
    document.body.appendChild(menuOverlay);

// Плавающая плашка звука в правом нижнем углу
    const soundPill = document.createElement("button");
    soundPill.id = "sound-toggle";
    soundPill.className = "pill-btn sound-btn sound-pill--floating";
    soundPill.type = "button";
    soundPill.setAttribute("aria-label", "Включить или выключить звук");
    soundPill.setAttribute("data-cursor", "ЗВУК");
    soundPill.innerHTML = `
      <span class="eq-bars" aria-hidden="true">
        <span></span><span></span><span></span><span></span>
      </span>
      <span id="sound-label">Выкл</span>
    `;
    document.body.appendChild(soundPill);

    // Кастомный курсор
    const cDot = document.createElement("div");
    cDot.id = "cursor-dot";
    cDot.className = "cursor-dot";
    cDot.setAttribute("aria-hidden", "true");

    const cRing = document.createElement("div");
    cRing.id = "cursor-ring";
    cRing.className = "cursor-ring";
    cRing.setAttribute("aria-hidden", "true");
    cRing.innerHTML = `<span id="cursor-label" class="cursor-label"></span>`;

    document.body.appendChild(cDot);
    document.body.appendChild(cRing);

    // Toast
    const toast = document.createElement("div");
    toast.id = "site-toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);

    // Обновить контакты, помеченные атрибутами data-tg / data-wa
    document.querySelectorAll("[data-tg-link]").forEach((a) => { a.href = cfg.telegramUrl; });
    document.querySelectorAll("[data-wa-link]").forEach((a) => { a.href = cfg.whatsappUrl; });

    hydrateLogoSlots();
    bindBrandLoader();
    bindMenuEvents();
    bindSoundButton();
    initCustomCursor();
  }

  function bindMenuEvents() {
    const toggle = document.getElementById("menu-toggle");
    const closeBox = document.getElementById("menu-close-box");
    const overlay = document.getElementById("menu-overlay");
    const lead = document.getElementById("menu-curtain-lead");
    if (!toggle || !overlay) return;

    function setOpen(open) {
      overlay.classList.toggle("is-open", open);
      if (lead) lead.classList.toggle("is-open", open);
      toggle.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
      document.body.classList.toggle("menu-open", open);
      SoundEngine.clickTick();
    }

    toggle.addEventListener("click", () => setOpen(!overlay.classList.contains("is-open")));
    if (closeBox) closeBox.addEventListener("click", () => setOpen(false));
    overlay.querySelectorAll("[data-menu-close]").forEach((a) => {
      a.addEventListener("click", () => setOpen(false));
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay.classList.contains("is-open")) setOpen(false);
    });
  }

  function bindSoundButton() {
    const btn = document.getElementById("sound-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => SoundEngine.setEnabled(!SoundEngine.isEnabled()));
  }

  function initCustomCursor() {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const cDot = document.getElementById("cursor-dot");
    const cRing = document.getElementById("cursor-ring");
    const cLabel = document.getElementById("cursor-label");
    if (!cDot || !cRing) return;

    document.body.classList.add("custom-cursor-active");
    let cX = window.innerWidth * 0.5;
    let cY = window.innerHeight * 0.5;
    let rX = cX;
    let rY = cY;

    window.addEventListener("pointermove", (e) => {
      cX = e.clientX;
      cY = e.clientY;
      cDot.style.opacity = "1";
      cRing.style.opacity = "1";
      cDot.style.left = `${cX}px`;
      cDot.style.top = `${cY}px`;
    });

  document.addEventListener("pointerover", (e) => {
  const el = e.target.closest("[data-cursor]");
  if (el) {
    cRing.classList.add("is-hover");
    cLabel.textContent = el.getAttribute("data-cursor");
    if (el.matches('.dock-btn[data-theme-set="twilight"]')) {
      cDot.classList.add("is-twilight");
      cRing.classList.add("is-twilight");
    } else if (el.matches('.dock-btn[data-theme-set="day"]')) {
      cDot.classList.add("is-day");
      cRing.classList.add("is-day");
    }
  }
});

document.addEventListener("pointerout", (e) => {
  const el = e.target.closest("[data-cursor]");
  if (el) {
    cRing.classList.remove("is-hover");
    cLabel.textContent = "";
    cDot.classList.remove("is-twilight", "is-day");
    cRing.classList.remove("is-twilight", "is-day");
  }
});

    function loop() {
      rX += (cX - rX) * 0.16;
      rY += (cY - rY) * 0.16;
      cRing.style.left = `${rX}px`;
      cRing.style.top = `${rY}px`;
      requestAnimationFrame(loop);
    }
    loop();
  }

  let toastTimer = null;
  function showToast(text) {
    const el = document.getElementById("site-toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 3200);
  }

  function observeReveals() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("is-visible");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  }

  // Архитектурная SVG-заглушка для кейсов и лайтбокса (если реальные фото ещё не добавлены)
  function makeProjectPlaceholderSVG(project, slideIdx = 0) {
    const p = (project && project.palette) || ["#23201f", "#473c31", "#e8c99d"];
    const archX = 480 + ((slideIdx % 5) - 2) * 44;
    const lift = ((slideIdx % 4) * 14);
    const uid = `${project.id}-${slideIdx}-${Math.floor(Math.random() * 9999)}`;
    return `
      <svg viewBox="0 0 960 640" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="bg-${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${p[0]}"/>
            <stop offset="100%" stop-color="${p[1]}"/>
          </linearGradient>
          <radialGradient id="gl-${uid}" cx="${(archX / 960) * 100}%" cy="44%" r="52%">
            <stop offset="0%" stop-color="${p[2]}" stop-opacity="0.48"/>
            <stop offset="100%" stop-color="${p[0]}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="960" height="640" fill="url(#bg-${uid})"/>
        <rect width="960" height="640" fill="url(#gl-${uid})"/>
        <rect x="0" y="500" width="960" height="140" fill="rgba(0,0,0,0.28)"/>
        <path d="M${archX - 180} 500 L${archX - 180} 260 A180 180 0 0 1 ${archX + 180} 260 L${archX + 180} 500 Z"
              fill="rgba(255,255,255,0.05)" stroke="${p[2]}" stroke-opacity="0.42" stroke-width="1.4"/>
        <rect x="${archX - 96}" y="${392 - lift * 0.45}" width="192" height="${108 + lift * 0.45}" rx="8"
              fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.18)"/>
        <circle cx="${archX}" cy="${238 + lift * 0.3}" r="28" fill="${p[2]}" fill-opacity="0.72"/>
      </svg>`;
  }

  const LOADER_TIMING = {
    logoDelay: 80,
    fillDuration: 1850,
    pauseAfterFill: 400,
    collapseDuration: 600,
    pauseAfterCollapse: 50,
    fadeDuration: 600
  };

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function runLoaderSequence(overlayEl, options = {}) {
    if (!overlayEl) return;
    const bar = overlayEl.querySelector(".preloader-bar");
    const pct = overlayEl.querySelector(".preloader-percent");
    const { autoHide = false, onReady = null, onDone = null } = options;

    overlayEl.classList.remove("is-logo-in", "is-collapsing", "is-ready", "is-hidden");
    if (bar) bar.style.transform = "scaleX(0)";
    if (pct) pct.textContent = "00%";

    const tLogo = LOADER_TIMING.logoDelay;
    const tFillEnd = LOADER_TIMING.fillDuration;
    const tCollapseStart = tFillEnd + LOADER_TIMING.pauseAfterFill;
    const tReady = tCollapseStart + LOADER_TIMING.collapseDuration + LOADER_TIMING.pauseAfterCollapse;

    let logoShown = false;
    let collapsing = false;
    let startTime = null;

    function step(now) {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;

      if (!logoShown && elapsed >= tLogo) {
        logoShown = true;
        overlayEl.classList.add("is-logo-in");
      }

      if (elapsed < tFillEnd) {
        const progress = easeInOutQuad(Math.min(1, elapsed / tFillEnd));
        if (bar) bar.style.transform = `scaleX(${progress.toFixed(4)})`;
        if (pct) pct.textContent = `${String(Math.round(progress * 100)).padStart(2, "0")}%`;
        requestAnimationFrame(step);
        return;
      }

      if (bar) bar.style.transform = "scaleX(1)";
      if (pct) pct.textContent = "100%";

      if (!collapsing && elapsed >= tCollapseStart) {
        collapsing = true;
        overlayEl.classList.add("is-collapsing");
      }

      if (elapsed < tReady) {
        requestAnimationFrame(step);
        return;
      }

      if (typeof onReady === "function") onReady();

      if (autoHide) {
        overlayEl.classList.add("is-hidden");
        setTimeout(() => {
          if (typeof onDone === "function") onDone();
        }, LOADER_TIMING.fadeDuration);
      }
    }

    requestAnimationFrame(step);
  }

function showPageLoader(options = {}) {
    if (document.getElementById("page-loader")) return;
    const { onBeforeLock = null, onDone = null } = options;

    const loader = document.createElement("div");
    loader.id = "page-loader";
    loader.className = "preloader preloader--page";
    loader.setAttribute("role", "status");
    loader.setAttribute("aria-label", "Загрузка страницы");
    loader.innerHTML = `
      <div class="preloader-logo">
        <div class="logo-slot"></div>
      </div>
      <div class="preloader-progress-wrap">
        <div class="preloader-track"><div class="preloader-bar"></div></div>
      </div>
    `;
    document.body.prepend(loader);
    if (typeof onBeforeLock === "function") onBeforeLock();
    document.body.classList.add("is-locked");
    hydrateLogoSlots();

    runLoaderSequence(loader, {
      autoHide: true,
      onDone: () => {
        document.body.classList.remove("is-locked");
        loader.remove();
        if (!document.body.dataset.manualReveal) observeReveals();
        if (typeof onDone === "function") onDone();
      }
    });
  }

  function scrollToHeroInstant() {
    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    html.style.scrollBehavior = prevBehavior;
    try {
      history.replaceState(null, "", "#hero");
    } catch (e) {}
  }

  function bindBrandLoader() {
    const brandLink = document.querySelector(".site-header .brand-link");
    if (!brandLink) return;

    brandLink.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

      const isHome = Boolean(document.getElementById("preloader"));
      if (isHome) {
        e.preventDefault();
        e.stopPropagation();
        SoundEngine.clickTick();
        showPageLoader({
          onBeforeLock: scrollToHeroInstant,
          onDone: () => observeReveals()
        });
        return;
      }

      try {
        sessionStorage.setItem("xix_logo_loader", "1");
      } catch (e) {}
    });
  }

  let pageLoaderMounted = false;
  function mountPageLoader() {
    if (pageLoaderMounted || !document.body) return;

    let forceLogoLoader = false;
    try {
      forceLogoLoader = sessionStorage.getItem("xix_logo_loader") === "1";
    } catch (e) {}

    if (document.getElementById("preloader") && !forceLogoLoader) return;

    pageLoaderMounted = true;
    if (forceLogoLoader) {
      try { sessionStorage.removeItem("xix_logo_loader"); } catch (e) {}
    }

    showPageLoader();
  }

  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    const stale = document.getElementById("page-loader");
    if (stale) {
      stale.remove();
      document.body.classList.remove("is-locked");
    }
  });

 window.XIX = {
    SoundEngine,
    showToast,
    observeReveals,
    makeProjectPlaceholderSVG,
    hydrateLogoSlots,
    runLoaderSequence,
    showPageLoader
  };

  // Запускаем экран загрузки сразу до DOMContentLoaded, чтобы исключить мигание контента
  mountPageLoader();

  document.addEventListener("DOMContentLoaded", () => {
    mountPageLoader();
    injectSharedChrome();
    if (!document.body.dataset.manualReveal) {
      observeReveals();
    }
  });
})();

(() => {
  const mainFlow = document.querySelector('.main-flow');
  if (!mainFlow) return;
  const updateHeaderMask = () => {
    mainFlow.style.setProperty('--scroll-y', `${window.scrollY}px`);
  };
  window.addEventListener('scroll', updateHeaderMask, { passive: true });
  updateHeaderMask();
})();

(() => {
  const dockBtns = document.querySelectorAll('.dock-btn[data-theme-set]');
  if (!dockBtns.length) return;

  const modeLabels = {
    day: 'ДНЕВНОЕ',
    twilight: 'ЗАКАТНОЕ',
  };

  const syncDockCursor = () => {
    const isMini = document.body.classList.contains('dock-shifted');
    dockBtns.forEach((btn) => {
      const mode = btn.dataset.themeSet;
      btn.setAttribute('data-cursor', isMini ? (modeLabels[mode] || 'СВЕТ') : 'СВЕТ');
    });
  };

  const observer = new MutationObserver(syncDockCursor);
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  syncDockCursor();

  })();