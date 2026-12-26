/* =====================================================================
   NINETEEN 3D TEAM — Логика страниц portfolio.html и project.html
   По референсу video_1.mp4:
   - 4-колоночная плотная сетка портфолио с названием по центру
   - Асимметричная журнальная сетка рендеров внутри кейса
   - Полноэкранный лайтбокс со стрелками, счётчиком 1/N и кликом-зумом
   ===================================================================== */

(function () {
  const cfg = window.STUDIO_CONFIG || {};
  const projects = cfg.projects || [];
  const { makeProjectPlaceholderSVG, SoundEngine } = window.XIX;

  /* -------------------------------------------------------------------
     1. СТРАНИЦА СПИСКА ПРОЕКТОВ (portfolio.html)
     ------------------------------------------------------------------- */
  const pfGrid = document.getElementById("portfolio-grid");
  const filterRow = document.getElementById("filter-row");

  if (pfGrid) {
    const categories = ["Все", ...Array.from(new Set(projects.map((p) => p.category).filter(Boolean)))];
    let currentCat = "Все";

    function renderFilters() {
      if (!filterRow || categories.length <= 2) return;
      filterRow.innerHTML = categories
        .map((cat) => `<button type="button" class="filter-pill ${cat === currentCat ? "is-active" : ""}" data-cat="${cat}" data-cursor="ФИЛЬТР">${cat}</button>`)
        .join("");

      filterRow.querySelectorAll("[data-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          currentCat = btn.getAttribute("data-cat");
          renderFilters();
          renderGrid();
          SoundEngine.clickTick();
        });
      });
    }

    function renderGrid() {
      const list = currentCat === "Все"
        ? projects
        : projects.filter((p) => p.category === currentCat);

      pfGrid.innerHTML = list.map((proj) => {
        const coverSrc = proj.cover || (proj.images && proj.images[0]) || "";
        const slideCount = (proj.images && proj.images.length) || proj.placeholderSlides || 0;
        const visual = coverSrc
          ? `<img src="${coverSrc}" alt="${proj.title}" loading="lazy">`
          : makeProjectPlaceholderSVG(proj, 0);

        return `
          <a class="pf-card" href="project.html?id=${encodeURIComponent(proj.id)}" data-cursor="ОТКРЫТЬ">
            ${visual}
            <div class="pf-card-label">
              <div class="pf-card-title">${proj.title}</div>
              <div class="pf-card-meta">${proj.area || ""}${proj.area && slideCount ? " · " : ""}${slideCount ? `${slideCount} кадров` : ""} ↗</div>
            </div>
          </a>
        `;
      }).join("");
    }

    renderFilters();
    renderGrid();
  }

  /* -------------------------------------------------------------------
     2. СТРАНИЦА ОДНОГО КЕЙСА (project.html) + ЛАЙТБОКС С ЗУМОМ
     ------------------------------------------------------------------- */
  const rowsHost = document.getElementById("editorial-rows");
  if (!rowsHost || !projects.length) return;

  const params = new URLSearchParams(window.location.search);
  const reqId = params.get("id");
  const projIdx = Math.max(0, projects.findIndex((p) => p.id === reqId));
  const project = projects[projIdx];

  document.title = `${project.title} — ${cfg.fullBrand || "NINETEEN 3D TEAM"}`;

  const titleEl = document.getElementById("proj-title");
  const metaEl = document.getElementById("proj-meta");
  const descEl = document.getElementById("proj-desc");
  const prevLink = document.getElementById("proj-prev-link");
  const nextLink = document.getElementById("proj-next-link");

  const totalSlides = (project.images && project.images.length) || project.placeholderSlides || 10;
  const hasRealImages = project.images && project.images.length > 0;

  if (titleEl) titleEl.textContent = project.title;
  if (metaEl) {
    metaEl.textContent = [project.category, project.area, `${totalSlides} кадров`, project.year]
      .filter(Boolean)
      .join(" · ");
  }
  if (descEl) descEl.textContent = project.description || "";

  // Ссылки на предыдущий / следующий кейс
  const prevProj = projects[(projIdx - 1 + projects.length) % projects.length];
  const nextProj = projects[(projIdx + 1) % projects.length];
  if (prevLink) {
    prevLink.href = `project.html?id=${encodeURIComponent(prevProj.id)}`;
    prevLink.textContent = `← ${prevProj.title}`;
  }
  if (nextLink) {
    nextLink.href = `project.html?id=${encodeURIComponent(nextProj.id)}`;
    nextLink.textContent = `${nextProj.title} →`;
  }

  // Повторяющийся ритм рядов в духе video_1.mp4: 3 → 2 → 1 → (1+широкий) → 3 → ...
  const ROW_PATTERN = [
    { cls: "row-3", count: 3 },
    { cls: "row-2", count: 2 },
    { cls: "row-1", count: 1 },
    { cls: "row-asym-l", count: 2 },
    { cls: "row-3", count: 3 },
    { cls: "row-asym-r", count: 2 }
  ];

  let idx = 0;
  let patIdx = 0;
  let html = "";

  while (idx < totalSlides) {
    const remaining = totalSlides - idx;
    let spec = ROW_PATTERN[patIdx % ROW_PATTERN.length];
    let take = Math.min(spec.count, remaining);
    let rowClass = spec.cls;

    if (take === 1) rowClass = "row-1";
    else if (take === 2 && spec.count === 3) rowClass = "row-2";

    html += `<div class="editorial-row ${rowClass}">`;
    for (let k = 0; k < take; k++) {
      const slideIndex = idx + k;
      const content = hasRealImages
        ? `<img src="${project.images[slideIndex]}" alt="${project.title} — кадр ${slideIndex + 1}" loading="lazy">`
        : makeProjectPlaceholderSVG(project, slideIndex);

      html += `
        <button type="button" class="shot-tile" data-slide="${slideIndex}" aria-label="Открыть кадр ${slideIndex + 1}" data-cursor="ЗУМ">
          ${content}
        </button>`;
    }
    html += `</div>`;

    idx += take;
    patIdx++;
  }
  rowsHost.innerHTML = html;

  // Лайтбокс с зумом
  const lb = document.getElementById("zoom-lightbox");
  const lbCounter = document.getElementById("zlb-counter");
  const lbWrap = document.getElementById("zlb-media-wrap");
  const lbClose = document.getElementById("zlb-close");
  const lbZoomBtn = document.getElementById("zlb-zoom-toggle");
  const lbPrev = document.getElementById("zlb-prev");
  const lbNext = document.getElementById("zlb-next");

  let activeSlide = 0;
  let isZoomed = false;

  function setZoom(zoomed, originX = 50, originY = 50) {
    isZoomed = zoomed;
    lbWrap.classList.toggle("is-zoomed", zoomed);
    lbWrap.style.setProperty("--ox", `${originX}%`);
    lbWrap.style.setProperty("--oy", `${originY}%`);
    lbWrap.style.setProperty("--zoom", zoomed ? "2.15" : "1");
    if (lbZoomBtn) lbZoomBtn.textContent = zoomed ? "−" : "+";
  }

  function renderSlide() {
    if (!lbCounter || !lbWrap) return;
    lbCounter.textContent = `${activeSlide + 1} / ${totalSlides}`;
    setZoom(false);
    if (hasRealImages) {
      lbWrap.innerHTML = `<img src="${project.images[activeSlide]}" alt="${project.title} — кадр ${activeSlide + 1}">`;
    } else {
      lbWrap.innerHTML = makeProjectPlaceholderSVG(project, activeSlide);
    }
  }

  function openLB(slideIdx) {
    activeSlide = slideIdx;
    renderSlide();
    lb.classList.add("is-open");
    document.body.classList.add("is-locked");
    SoundEngine.clickTick();
  }

  function closeLB() {
    lb.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    setZoom(false);
    SoundEngine.clickTick();
  }

  function stepLB(dir) {
    activeSlide = (activeSlide + dir + totalSlides) % totalSlides;
    renderSlide();
    SoundEngine.clickTick();
  }

  rowsHost.querySelectorAll("[data-slide]").forEach((btn) => {
    btn.addEventListener("click", () => openLB(Number(btn.dataset.slide)));
  });

  if (lbWrap) {
    lbWrap.addEventListener("click", (e) => {
      const rect = lbWrap.getBoundingClientRect();
      const ox = ((e.clientX - rect.left) / rect.width) * 100;
      const oy = ((e.clientY - rect.top) / rect.height) * 100;
      setZoom(!isZoomed, ox, oy);
    });

    lbWrap.addEventListener("pointermove", (e) => {
      if (!isZoomed) return;
      const rect = lbWrap.getBoundingClientRect();
      const ox = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const oy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      lbWrap.style.setProperty("--ox", `${ox}%`);
      lbWrap.style.setProperty("--oy", `${oy}%`);
    });
  }

  if (lbZoomBtn) lbZoomBtn.addEventListener("click", () => setZoom(!isZoomed, 50, 50));
  if (lbClose) lbClose.addEventListener("click", closeLB);
  if (lbPrev) lbPrev.addEventListener("click", () => stepLB(-1));
  if (lbNext) lbNext.addEventListener("click", () => stepLB(1));

  lb.addEventListener("click", (e) => {
    if (e.target === lb || e.target.classList.contains("zlb-stage")) closeLB();
  });

  window.addEventListener("keydown", (e) => {
    if (!lb.classList.contains("is-open")) return;
    if (e.key === "Escape") closeLB();
    if (e.key === "ArrowRight") stepLB(1);
    if (e.key === "ArrowLeft") stepLB(-1);
    if (e.key === "+" || e.key === "=") setZoom(true, 50, 50);
    if (e.key === "-") setZoom(false, 50, 50);
  });
})();
