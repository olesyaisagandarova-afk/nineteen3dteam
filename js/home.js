/* =====================================================================
   NINETEEN 3D TEAM — Логика главной страницы
   - Секвенция кадров на фоне: скролл вниз приближает камеру (3D-эффект)
   - Зажатие мыши / горизонтальный свайп добавляют лёгкий обзор по сторонам
   - Плавные режимы света «Дневное» / «Закатное»
   - Пылинки/искры поверх пространства
   - Прелоадер (единожды за сессию при возврате с других страниц)
   ===================================================================== */

(function () {
  const cfg = window.STUDIO_CONFIG || {};
  const bgCfg = cfg.background || {};
  const seqCfg = bgCfg.sequence || {};
  const panCfg = cfg.panorama || {};
  const zones = cfg.zones || [];
  const SoundEngine = (window.XIX && window.XIX.SoundEngine) || {
    updateModulation() {},
    clickTick() {},
    shiftMood() {},
    setEnabled() {}
  };

  const panImg = document.getElementById("panorama-img");
  const statusEl = () => document.getElementById("status-scene-text");
  const scrollFill = document.getElementById("scroll-fill");
  const scrollNum = document.getElementById("scroll-num");

  const state = {
    scrollTarget: 0,
    scroll: 0,
    scrollVel: 0,
    mouseX: 0,
    mouseY: 0,
    mouseTargetX: 0,
    mouseTargetY: 0,
    dragX: 0,
    dragY: 0,
    dragTargetX: 0,
    dragTargetY: 0,
    isDragging: false,
    lastDragX: 0,
    lastDragY: 0,
    theme: "day",
    natW: 3,
    natH: 1,
    currentZone: "",
    activeFrameIndex: -1
  };

  const eveningFallback = bgCfg.eveningImage || "images/background/main1.jpeg";
  const dayFallback = bgCfg.dayImage || eveningFallback;

  const seqEnabled = Boolean(seqCfg.enabled && seqCfg.pattern && (seqCfg.frameCount || 0) > 0);
  const frameCount = Math.max(1, Number(seqCfg.frameCount) || 1);
  const startIndex = Number.isFinite(Number(seqCfg.startIndex)) ? Number(seqCfg.startIndex) : 1;
  const padLen = Math.max(1, Number(seqCfg.pad) || 4);
  const preloadRadius = Math.max(2, Number(seqCfg.preloadRadius) || 8);
  const zoomMin = Number.isFinite(Number(seqCfg.zoomScaleMin)) ? Number(seqCfg.zoomScaleMin) : 1.0;
  const zoomMax = Number.isFinite(Number(seqCfg.zoomScaleMax)) ? Number(seqCfg.zoomScaleMax) : 1.16;

  // Кэш предзагруженных кадров: { [themeKey]: HTMLImageElement[] }
  const frameCache = {
    twilight: new Array(frameCount).fill(null),
    day: new Array(frameCount).fill(null)
  };
  let sequenceBroken = false;

  function formatFrameUrl(themeKey, idx) {
    const pattern = themeKey === "day" && seqCfg.dayPattern
      ? seqCfg.dayPattern
      : seqCfg.pattern;
    const num = String(startIndex + idx).padStart(padLen, "0");
    return String(pattern).replace("{frame}", num);
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Размеры фона объявляем ДО первого вызова layoutPanorama()
  let renderedW = 0;
  let renderedH = 0;
  let maxPanX = 0;
  let maxPanY = 0;

  function layoutPanorama() {
    if (!panImg) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 768;
    const heightScale = isMobile
      ? (panCfg.heightScaleMobile || 1.08)
      : (panCfg.heightScaleDesktop || 1.12);

    const aspect = state.natW / Math.max(1, state.natH);
    let h = vh * heightScale;
    let w = h * aspect;

    const minW = vw * 1.18;
    if (w < minW) {
      w = minW;
      h = w / aspect;
    }

    renderedW = w;
    renderedH = h;
    maxPanX = Math.max(0, w - vw);
    maxPanY = Math.max(0, (h - vh) * 0.5);

    panImg.style.width = `${w.toFixed(1)}px`;
    panImg.style.height = `${h.toFixed(1)}px`;
  }

  function syncNaturalSizeFromImg(imgEl) {
    if (!imgEl || imgEl.naturalWidth <= 0 || imgEl.naturalHeight <= 0) return;
    if (state.natW !== imgEl.naturalWidth || state.natH !== imgEl.naturalHeight) {
      state.natW = imgEl.naturalWidth;
      state.natH = imgEl.naturalHeight;
      layoutPanorama();
    }
  }

  function preloadFrame(themeKey, idx) {
    if (!seqEnabled || sequenceBroken) return null;
    const safeIdx = clamp(idx, 0, frameCount - 1);
    const cache = frameCache[themeKey] || frameCache.twilight;
    if (cache[safeIdx]) return cache[safeIdx];

    const img = new Image();
    img.decoding = "async";
    img.src = formatFrameUrl(themeKey, safeIdx);
    img.addEventListener("load", () => {
      if (safeIdx === 0) syncNaturalSizeFromImg(img);
    });
    img.addEventListener("error", () => {
      // Если даже первый кадр не найден — отключаем секвенцию и оставляем статичный фон
      if (safeIdx === 0 && themeKey === state.theme) {
        sequenceBroken = true;
        applyFallbackSource(state.theme);
      }
    });
    cache[safeIdx] = img;
    return img;
  }

  function preloadAround(themeKey, centerIdx) {
    if (!seqEnabled || sequenceBroken) return;
    preloadFrame(themeKey, 0);
    const from = Math.max(0, centerIdx - preloadRadius);
    const to = Math.min(frameCount - 1, centerIdx + preloadRadius);
    for (let i = from; i <= to; i++) {
      preloadFrame(themeKey, i);
    }
  }

  function applyFallbackSource(themeKey) {
    if (!panImg) return;
    const targetSrc = themeKey === "day" && dayFallback ? dayFallback : eveningFallback;
    if (panImg.getAttribute("src") !== targetSrc) {
      panImg.setAttribute("src", targetSrc);
    }
  }

  function applySequenceFrame(themeKey, idx, force) {
    if (!panImg) return;
    if (!seqEnabled || sequenceBroken) {
      applyFallbackSource(themeKey);
      return;
    }
    const safeIdx = clamp(idx, 0, frameCount - 1);
    if (!force && safeIdx === state.activeFrameIndex) return;

    const url = formatFrameUrl(themeKey, safeIdx);
    const cached = preloadFrame(themeKey, safeIdx);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      if (panImg.getAttribute("src") !== url) panImg.setAttribute("src", url);
      syncNaturalSizeFromImg(cached);
      state.activeFrameIndex = safeIdx;
    } else if (state.activeFrameIndex === -1) {
      if (panImg.getAttribute("src") !== url) panImg.setAttribute("src", url);
      state.activeFrameIndex = safeIdx;
    }
    preloadAround(themeKey, safeIdx);
  }

  if (panImg) {
    panImg.addEventListener("load", () => syncNaturalSizeFromImg(panImg));
    if (seqEnabled) {
      applySequenceFrame(state.theme, 0, true);
    } else {
      applyFallbackSource(state.theme);
      if (panImg.complete) syncNaturalSizeFromImg(panImg);
    }
    layoutPanorama();
  }

  window.addEventListener("resize", () => {
    layoutPanorama();
    resizeParticles();
  });

  // Обновление скролла
  function updateScrollTarget() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    state.scrollTarget = clamp(window.scrollY / maxScroll, 0, 1);
    document.body.classList.toggle("dock-shifted", window.scrollY > 80);
  }
  window.addEventListener("scroll", updateScrollTarget, { passive: true });
  updateScrollTarget();

  // Мышь + перетаскивание фона
  window.addEventListener("pointermove", (e) => {
    state.mouseTargetX = (e.clientX / window.innerWidth) * 2 - 1;
    state.mouseTargetY = (e.clientY / window.innerHeight) * 2 - 1;

    if (state.isDragging) {
      const dx = (e.clientX - state.lastDragX) / window.innerWidth;
      const dy = (e.clientY - state.lastDragY) / window.innerHeight;
      state.dragTargetX = clamp(state.dragTargetX + dx * 1.15, -1, 1);
      state.dragTargetY = clamp(state.dragTargetY + dy * 1.15, -1, 1);
      state.lastDragX = e.clientX;
      state.lastDragY = e.clientY;
    }
  });

  window.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, .control-dock, .menu-overlay, .preloader")) return;
    if (e.pointerType === "touch") return;
    state.isDragging = true;
    state.lastDragX = e.clientX;
    state.lastDragY = e.clientY;

    const ripple = document.createElement("div");
    ripple.className = "click-ripple";
    ripple.style.left = `${e.clientX}px`;
    ripple.style.top = `${e.clientY}px`;
    document.body.appendChild(ripple);
    setTimeout(() => ripple.remove(), 750);
  });

  window.addEventListener("pointerup", () => { state.isDragging = false; });
  window.addEventListener("pointercancel", () => { state.isDragging = false; });

  // Горизонтальный свайп на смартфонах
  let touchStartX = 0;
  let touchStartY = 0;
  let touchAxis = null;
  window.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchAxis = null;
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    if (!touchAxis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      touchAxis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (touchAxis === "x") {
      state.dragTargetX = clamp(state.dragTargetX + (dx / window.innerWidth) * 1.1, -1, 1);
      touchStartX = e.touches[0].clientX;
    }
  }, { passive: true });

  // Пылинки / тёплые искры
  const pCanvas = document.getElementById("particles-canvas");
  const pCtx = pCanvas ? pCanvas.getContext("2d") : null;
  const particles = Array.from({ length: 40 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.8 + Math.random() * 1.9,
    vx: (Math.random() - 0.5) * 0.00016,
    vy: -0.00008 - Math.random() * 0.00022,
    a: 0.14 + Math.random() * 0.36,
    depth: 0.35 + Math.random() * 0.85
  }));

  function resizeParticles() {
    if (!pCanvas) return;
    pCanvas.width = window.innerWidth;
    pCanvas.height = window.innerHeight;
  }
  resizeParticles();

  function renderParticles() {
    if (!pCtx || !pCanvas) return;
    const w = pCanvas.width;
    const h = pCanvas.height;
    pCtx.clearRect(0, 0, w, h);
   const col = state.theme === "day"
      ? "rgba(232, 201, 157, "
      : "rgba(248, 255, 245, ";

    for (const p of particles) {
      p.x += p.vx - state.mouseX * 0.00014 * p.depth;
      p.y += p.vy - state.scrollVel * 0.09 * p.depth;
      if (p.y < -0.03) { p.y = 1.03; p.x = Math.random(); }
      if (p.y > 1.03) { p.y = -0.03; p.x = Math.random(); }
      if (p.x < -0.03) { p.x = 1.03; p.x = Math.random(); }
      if (p.x > 1.03) { p.x = -0.03; p.x = Math.random(); }
      pCtx.beginPath();
      pCtx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
      pCtx.fillStyle = `${col}${p.a.toFixed(2)})`;
      pCtx.fill();
    }
  }

  // Главный цикл анимации
  const smooth = panCfg.smoothing || 0.075;
  const dragRX = panCfg.dragRangeX || 0.16;
  const dragRY = panCfg.dragRangeY || 0.045;
  const mouseRX = panCfg.mouseParallaxX || 0.028;
  const mouseRY = panCfg.mouseParallaxY || 0.016;

  function tick() {
    const prevScroll = state.scroll;
    state.scroll = lerp(state.scroll, state.scrollTarget, smooth);
    state.scrollVel = state.scroll - prevScroll;

    state.mouseX = lerp(state.mouseX, state.mouseTargetX, 0.06);
    state.mouseY = lerp(state.mouseY, state.mouseTargetY, 0.06);

    state.dragX = lerp(state.dragX, state.dragTargetX, 0.075);
    state.dragY = lerp(state.dragY, state.dragTargetY, 0.075);

    if (seqEnabled && !sequenceBroken) {
      const targetIdx = Math.round(state.scroll * (frameCount - 1));
      applySequenceFrame(state.theme, targetIdx, false);
    }

    if (panImg && renderedW > 0) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Для секвенции держим кадр по центру с мягким параллаксом + приближение камеры при скролле
      const baseScrollX = seqEnabled && !sequenceBroken
        ? -0.5 * maxPanX
        : -state.scroll * maxPanX;
      const extraX = (state.dragX * dragRX - state.mouseX * mouseRX) * vw;
      const tx = clamp(baseScrollX + extraX, -maxPanX, 0);

      const extraY = (state.dragY * dragRY - state.mouseY * mouseRY) * vh;
      const ty = clamp(extraY, -maxPanY, maxPanY);

      const dollyScale = lerp(zoomMin, zoomMax, state.scroll);
      panImg.style.transform = `translate3d(${tx.toFixed(2)}px, calc(-50% + ${ty.toFixed(2)}px), 0) scale(${dollyScale.toFixed(4)})`;
    }

    const stEl = statusEl();
    if (stEl && zones.length) {
      const found = zones.find((z) => state.scroll <= z.until) || zones[zones.length - 1];
      if (found && found.label !== state.currentZone) {
        state.currentZone = found.label;
        stEl.textContent = found.label;
      }
    }

    const pct = Math.round(state.scroll * 100);
    if (scrollFill) scrollFill.style.height = `${pct}%`;
    if (scrollNum) scrollNum.textContent = String(pct).padStart(2, "0");

    renderParticles();
    SoundEngine.updateModulation(state.scroll, state.scrollVel);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // Переключение режимов света «Дневное» / «Закатное»
  document.querySelectorAll("[data-theme-set]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-theme-set");
      if (!key || key === state.theme) return;
      state.theme = key;
      document.body.setAttribute("data-theme", key);
      document.querySelectorAll("[data-theme-set]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      if (seqEnabled && !sequenceBroken) {
        const idx = Math.round(state.scroll * (frameCount - 1));
        applySequenceFrame(key, idx, true);
      } else {
        applyFallbackSource(key);
      }
      SoundEngine.clickTick();
      SoundEngine.shiftMood(key);
    });
  });

  // Карточка «Иммерсивная галерея»
  document.querySelectorAll("[data-soon='true']").forEach((card) => {
    card.addEventListener("click", () => {
      SoundEngine.clickTick();
      if (window.XIX && window.XIX.showToast) {
        window.XIX.showToast("Иммерсивная галерея в разработке — скоро откроем");
      }
    });
  });

// Прелоадер
  const preloader = document.getElementById("preloader");

  let skipPreloader = false;
  if (cfg.preloaderOncePerSession) {
    try {
      if (sessionStorage.getItem("xix_entered") === "1" || window.location.hash) {
        skipPreloader = true;
      }
    } catch (e) {}
  }

  function finishPreloader(withSound) {
    try { sessionStorage.setItem("xix_entered", "1"); } catch (e) {}
    if (withSound !== null) SoundEngine.setEnabled(withSound);
    if (withSound) SoundEngine.clickTick();
    if (preloader) preloader.classList.add("is-hidden");
    document.body.classList.remove("is-locked");
    setTimeout(() => {
      if (window.XIX && window.XIX.observeReveals) window.XIX.observeReveals();
    }, 180);
  }

 if (preloader && !skipPreloader && !document.getElementById("page-loader")) {
    if (window.XIX && window.XIX.runLoaderSequence) {
      window.XIX.runLoaderSequence(preloader, {
        autoHide: false,
        onReady: () => preloader.classList.add("is-ready")
      });
    } else {
      preloader.classList.add("is-logo-in", "is-ready");
    }

    const enterSound = document.getElementById("enter-sound-btn");
    const enterSilent = document.getElementById("enter-silent-btn");
    if (enterSound) enterSound.addEventListener("click", () => finishPreloader(true));
    if (enterSilent) enterSilent.addEventListener("click", () => finishPreloader(false));
  } else {
	  
   if (preloader) {
      preloader.classList.add("is-hidden");
      preloader.style.display = "none";
    }
    if (!document.getElementById("page-loader")) {
      document.body.classList.remove("is-locked");
    }
	
    if (window.location.hash) {
      const target = document.querySelector(window.location.hash);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: "auto" }), 30);
      }
    }
    setTimeout(() => {
      updateScrollTarget();
      if (window.XIX && window.XIX.observeReveals) window.XIX.observeReveals();
    }, 120);
  }

  // Плавный скролл при клике на якоря главной
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="index.html#"]');
    if (!a) return;
    const hash = a.getAttribute("href").split("#")[1];
    const target = hash && document.getElementById(hash);
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
      history.replaceState(null, "", `#${hash}`);
    }
  });
})();
