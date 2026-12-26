/* =====================================================================
   NINETEEN 3D TEAM — ЕДИНЫЙ ФАЙЛ НАСТРОЕК (редактируй в Notepad++)
   Все пути указаны относительно корня папки xix-website/
   ===================================================================== */

window.STUDIO_CONFIG = {
  brandName: "NINETEEN",
  brandSub: "3D TEAM",
  fullBrand: "NINETEEN 3D TEAM",
  year: "2026",

  // Путь к логотипу (сначала пробует корень xix-website/logo-10.svg,
  // если не найдёт — автоматически проверит images/logo-10.svg,
  // затем покажет резервный векторный знак XIX)
 logoPath: "images/logo/logo-10.svg",
logoFallbackPath: "images/logo/logo-10.webp",

  // Панорамный фон главной страницы
  background: {
    eveningImage: "images/background/main1.jpeg", // «Закатное» (основной рендер)
    dayImage: "" // опционально: укажи "images/background/main1-day.jpeg", когда будет дневной рендер
  },

  // Плавное движение камеры вдоль панорамы main1.jpeg
  panorama: {
    // Базовый вертикальный запас (чтобы можно было слегка двигать вверх/вниз)
    heightScaleDesktop: 1.12,
    heightScaleMobile: 1.08,
    // Амплитуда взгляда по сторонам при зажатии мыши (в долях ширины окна)
    dragRangeX: 0.16,
    dragRangeY: 0.045,
    // Чувствительность лёгкого параллакса от курсора
    mouseParallaxX: 0.028,
    mouseParallaxY: 0.016,
    // Плавность (меньше = мягче инерция)
    smoothing: 0.075
  },

  // Подписи зон в верхней статусной плашке по мере скролла
  zones: [
    { until: 0.34, label: "01 / Зона дивана" },
    { until: 0.68, label: "02 / Зона кресла" },
    { until: 1.01, label: "03 / Зона камина" }
  ],

  // Музыка: оставь "" для встроенного процедурного эмбиента (без авторских прав),
  // или укажи путь к своему файлу, например: "audio/ambient.mp3"
  customAudioUrl: "",

  // Контакты студии
  telegramUrl: "https://t.me/nineteen3dvis",
  telegramHandle: "@nineteen3dvis",
  whatsappUrl: "https://wa.me/994554676619",
  whatsappDisplay: "+994 55 467 66 19",

  // Показывать прелоадер на главной один раз за сессию вкладки
  // true  — при возврате с внутренних страниц сразу откроется главная
  // false — прелоадер будет показываться при каждом открытии главной
  preloaderOncePerSession: true,

  // Проекты для классического портфолио (portfolio.html -> project.html?id=...)
  // Как подключить свои фото:
  // 1) Положи рендеры, например, в images/projects/p01/01.webp, 02.webp ...
  // 2) Впиши пути в массив images ниже (обложкой станет images[0], либо отдельное поле cover)
  // Пока images: [] — отображаются чистые архитектурные заглушки в палитре сайта.
  projects: [
    {
      id: "project-01",
      title: "Проект 01 · Гостиная",
      area: "118 м²",
      category: "Жилой интерьер",
      year: "2026",
      description: "Место для короткого описания задачи, стилистики, палитры материалов и световых сценариев проекта. Редактируется в js/config.js.",
      cover: "",
      images: [],
      placeholderSlides: 14,
      palette: ["#23201f", "#473c31", "#e8c99d"]
    },
    {
      id: "project-02",
      title: "Проект 02 · Кухня-гостиная",
      area: "86 м²",
      category: "Жилой интерьер",
      year: "2026",
      description: "Место для описания концепции и особенностей планировки. Когда добавите реальные пути в массив images, они автоматически выстроятся в журнальную сетку.",
      cover: "",
      images: [],
      placeholderSlides: 16,
      palette: ["#171413", "#3d332c", "#e8c99d"]
    },
    {
      id: "project-03",
      title: "Проект 03 · Мастер-спальня",
      area: "44 м²",
      category: "Приватная зона",
      year: "2026",
      description: "Кейс-заглушка для демонстрации структуры страницы проекта и полноэкранного просмотра с зумом.",
      cover: "",
      images: [],
      placeholderSlides: 12,
      palette: ["#14161c", "#2d3340", "#c9cedc"]
    },
    {
      id: "project-04",
      title: "Проект 04 · Кабинет",
      area: "32 м²",
      category: "Рабочее пространство",
      year: "2026",
      description: "Кейс-заглушка для демонстрации сетки портфолио. Можно добавить от 1 до 30+ рендеров в любой проект.",
      cover: "",
      images: [],
      placeholderSlides: 10,
      palette: ["#23201f", "#364233", "#88a77e"]
    },
    {
      id: "project-05",
      title: "Проект 05 · Столовая зона",
      area: "64 м²",
      category: "Жилой интерьер",
      year: "2026",
      description: "Кейс-заглушка. Замените название, площадь и добавьте рендеры в js/config.js.",
      cover: "",
      images: [],
      placeholderSlides: 14,
      palette: ["#161311", "#3a2e25", "#deb992"]
    },
    {
      id: "project-06",
      title: "Проект 06 · Ванная комната",
      area: "18 м²",
      category: "SPA & Санузел",
      year: "2026",
      description: "Кейс-заглушка. Все изображения на странице открываются в полноэкранном лайтбоксе со стрелками и приближением.",
      cover: "",
      images: [],
      placeholderSlides: 11,
      palette: ["#121519", "#28323c", "#b7c4d6"]
    },
    {
      id: "project-07",
      title: "Проект 07 · Холл и гардероб",
      area: "29 м²",
      category: "Жилой интерьер",
      year: "2026",
      description: "Кейс-заглушка. Ненужные карточки легко удалить или добавить новые в массиве projects.",
      cover: "",
      images: [],
      placeholderSlides: 10,
      palette: ["#23201f", "#455240", "#f8fff5"]
    },
    {
      id: "project-08",
      title: "Проект 08 · Коммерческий лаунж",
      area: "145 м²",
      category: "Коммерческий интерьер",
      year: "2026",
      description: "Кейс-заглушка для демонстрации ровной 4-колоночной сетки портфолио.",
      cover: "",
      images: [],
      placeholderSlides: 15,
      palette: ["#151412", "#342f2a", "#e1caa8"]
    }
  ]
};
