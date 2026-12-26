/* ==========================================================================
   SAFONOV — photographer portfolio (demo)
   Vanilla JS, no dependencies. All form submissions are local-only demos.
   ========================================================================== */

(() => {
  'use strict';

  const doc = document;
  const html = doc.documentElement;
  const body = doc.body;
  const $ = (selector, context = doc) => context.querySelector(selector);
  const $$ = (selector, context = doc) => Array.from(context.querySelectorAll(selector));

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = motionQuery.matches;

  /* ------------------------------------------------------------------------
     Header, mobile navigation, active section
     ------------------------------------------------------------------------ */

  const header = $('#site-header');
  const navToggle = $('.nav-toggle');
  const primaryNav = $('#primary-nav');
  const hero = $('.hero');
  const floatingScrollTop = $('[data-scroll-top]');

  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }

  navToggle.addEventListener('click', () => {
    setMenu(!body.classList.contains('menu-open'));
  });

  primaryNav.addEventListener('click', (event) => {
    if (event.target.closest('a, button')) setMenu(false);
  });

  const logoLink = $('.logo');
  if (logoLink) logoLink.addEventListener('click', () => setMenu(false));

  const desktopQuery = window.matchMedia('(min-width: 1021px)');
  desktopQuery.addEventListener('change', (event) => {
    if (event.matches) setMenu(false);
  });

  const navLinks = $$('.primary-nav a[data-nav]');
  const navSections = ['works', 'about', 'journal', 'contact']
    .map((id) => doc.getElementById(id))
    .filter(Boolean);

  function setActiveNav(id) {
    navLinks.forEach((link) => {
      const active = Boolean(id) && link.dataset.nav === id;
      link.classList.toggle('active', active);
      if (active) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function updateActiveNav() {
    const marker = window.innerHeight * 0.42;
    let currentId = null;

    navSections.forEach((section) => {
      if (section.getBoundingClientRect().top <= marker) currentId = section.id;
    });

    const atBottom = window.innerHeight + window.scrollY >= html.scrollHeight - 2;
    if (atBottom && navSections.length) currentId = navSections[navSections.length - 1].id;

    setActiveNav(currentId);
  }

  /* ------------------------------------------------------------------------
     Hero parallax (scroll + subtle pointer movement)
     ------------------------------------------------------------------------ */

  const heroImg = $('#hero-image');
  const heroFigure = $('.hero-figure');

  function updateHeroScroll() {
    if (!hero || !heroImg || reduceMotion) return;
    const rect = hero.getBoundingClientRect();
    const progress = Math.min(Math.max(-rect.top / Math.max(rect.height, 1), 0), 1);
    const shift = (progress * -30).toFixed(2);
    const scale = (1 + progress * 0.04).toFixed(3);
    heroImg.style.transform = `translate3d(0, ${shift}px, 0) scale(${scale})`;
  }

  if (hero && heroFigure && heroImg) {
    let pointerRaf = null;
    let pointerX = 0;
    let pointerY = 0;

    hero.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || reduceMotion) return;
      const rect = hero.getBoundingClientRect();
      pointerX = (event.clientX - rect.left) / rect.width - 0.5;
      pointerY = (event.clientY - rect.top) / rect.height - 0.5;

      if (!pointerRaf) {
        pointerRaf = window.requestAnimationFrame(() => {
          pointerRaf = null;
          if (reduceMotion) return;
          const x = (pointerX * 12).toFixed(2);
          const y = (pointerY * 10).toFixed(2);
          heroFigure.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        });
      }
    });

    hero.addEventListener('pointerleave', () => {
      pointerX = 0;
      pointerY = 0;
      heroFigure.style.transform = '';
    });
  }

  /* ------------------------------------------------------------------------
     Reveal on scroll
     ------------------------------------------------------------------------ */

  const revealEls = $$('[data-reveal]');

  if ('IntersectionObserver' in window && !reduceMotion) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' }
    );

    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------------------
     Scroll dispatcher
     ------------------------------------------------------------------------ */

  let scrollTicking = false;

  function handleScroll() {
    if (scrollTicking) return;
    scrollTicking = true;

    window.requestAnimationFrame(() => {
      header.classList.toggle('scrolled', window.scrollY > 24);
      updateActiveNav();
      updateHeroScroll();
      scrollTicking = false;
    });
  }

  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('resize', handleScroll, { passive: true });
  handleScroll();

  if (floatingScrollTop) {
    floatingScrollTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      const logo = $('.logo');
      if (logo) logo.focus({ preventScroll: true });
    });
  }

  /* ------------------------------------------------------------------------
     Modal infrastructure (focus trap, scroll lock, Escape, backdrop)
     ------------------------------------------------------------------------ */

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
    'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  let activeModal = null;
  let lastFocused = null;

  function getFocusable(container) {
    return $$(FOCUSABLE, container).filter(
      (el) => !el.closest('[hidden]') && el.getClientRects().length > 0
    );
  }

  function openModal(modal, focusTarget) {
    if (!modal) return;
    if (body.classList.contains('menu-open')) setMenu(false);

    const wasOpen = Boolean(activeModal);
    if (!wasOpen) lastFocused = doc.activeElement;

    if (activeModal && activeModal !== modal) {
      const previous = activeModal;
      previous.dispatchEvent(new CustomEvent('modal:close'));
      previous.hidden = true;
      activeModal = null;
    }

    activeModal = modal;

    if (!body.classList.contains('modal-open')) {
      const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);
      body.style.setProperty('--scrollbar-comp', `${scrollbarWidth}px`);
      body.classList.add('modal-open');
    }

    modal.hidden = false;
    modal.dispatchEvent(new CustomEvent('modal:open'));

    window.requestAnimationFrame(() => {
      if (activeModal !== modal) return;
      const auto =
        focusTarget ||
        modal.querySelector('[data-autofocus]') ||
        modal.querySelector('.modal__dialog');
      const target =
        auto && !auto.closest('[hidden]') ? auto : getFocusable(modal)[0] || auto;
      if (target && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
      }
    });
  }

  function closeModal(modal = activeModal, restoreFocus = true) {
    if (!modal) return;

    modal.dispatchEvent(new CustomEvent('modal:close'));
    modal.hidden = true;

    if (activeModal === modal) activeModal = null;

    if (!activeModal) {
      body.classList.remove('modal-open');
      body.style.removeProperty('--scrollbar-comp');
    }

    if (restoreFocus) {
      const target = lastFocused;
      lastFocused = null;
      if (target && doc.contains(target) && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
      }
    }
  }

  doc.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    if (target.closest('[data-open-booking]')) {
      openBooking();
      return;
    }

    if (target.closest('[data-open-reel]')) {
      openModal(reelModal);
      return;
    }

    const closer = target.closest('[data-close-modal]');
    if (closer) {
      const modal = closer.closest('.modal');
      if (modal) closeModal(modal);
    }
  });

  /* ------------------------------------------------------------------------
     Booking modal (demo form — nothing is sent or stored)
     ------------------------------------------------------------------------ */

  const bookingModal = $('#booking-modal');
  const bookingForm = $('#booking-form');
  const bookingSuccess = $('#booking-success');
  const bookingSuccessText = $('#booking-success-text');
  const bookingNameInput = bookingForm.elements.namedItem('name');
  const bookingDateInput = bookingForm.elements.namedItem('date');
  const bookingAgainBtn = $('[data-booking-again]', bookingModal);

  function getTodayISO() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  if (bookingDateInput) bookingDateInput.min = getTodayISO();

  function resetBookingView() {
    bookingForm.reset();
    bookingForm.hidden = false;
    bookingSuccess.hidden = true;
    bookingNameInput.setCustomValidity('');
  }

  function openBooking() {
    resetBookingView();
    openModal(bookingModal, bookingNameInput);
  }

  bookingNameInput.addEventListener('input', () => {
    bookingNameInput.setCustomValidity('');
  });

  bookingForm.addEventListener('submit', (event) => {
    event.preventDefault();
    event.stopPropagation();

    const name = bookingNameInput.value.trim();
    if (name.length < 2) {
      bookingNameInput.setCustomValidity('Введите имя — минимум 2 символа.');
      bookingForm.reportValidity();
      return;
    }
    bookingNameInput.setCustomValidity('');

    if (!bookingForm.checkValidity()) {
      bookingForm.reportValidity();
      return;
    }

    const data = new FormData(bookingForm);
    const firstName = name.split(/\s+/)[0];
    const rawType = String(data.get('type') || 'съёмка');

    bookingSuccessText.textContent =
      `Спасибо, ${firstName}! Заявка на съёмку (${rawType.toLowerCase()}) ` +
      `выглядит заполненной. Обычно я отвечаю в течение двух рабочих дней.`;

    bookingForm.hidden = true;
    bookingSuccess.hidden = false;
    bookingForm.reset();
    bookingSuccess.focus({ preventScroll: true });
  });

  bookingAgainBtn.addEventListener('click', () => {
    resetBookingView();
    bookingNameInput.focus({ preventScroll: true });
  });

  /* ------------------------------------------------------------------------
     Works: filter, show more / fewer, lightbox
     ------------------------------------------------------------------------ */

  const worksGrid = $('#works-grid');
  const workCards = $$('.work-card', worksGrid);
  const filterButtons = $$('.filter-btn');
  const worksMoreBtn = $('[data-works-more]');
  const worksMoreLabel = $('[data-works-more-label]');
  const worksStatus = $('#works-status');
  const lightboxModal = $('#lightbox');
  const lightboxImg = $('#lightbox-img');
  const lightboxCounter = $('#lightbox-counter');
  const lightboxCategory = $('#lightbox-category');
  const lightboxTitle = $('#lightbox-title');
  const lightboxDesc = $('#lightbox-desc');
  const lightboxYear = $('#lightbox-year');
  const lightboxStage = $('.lightbox-image', lightboxModal);
  const lightboxPrev = $('#lightbox-prev');
  const lightboxNext = $('#lightbox-next');

  let activeFilter = 'all';
  let worksExpanded = false;
  let lightboxList = [];
  let lightboxIndex = 0;

  function applyWorksState(announce = true) {
    let visibleCount = 0;

    workCards.forEach((card) => {
      const isExtra = card.hasAttribute('data-extra');
      const matches =
        activeFilter === 'all' || card.dataset.category === activeFilter;
      const show =
        matches && (!isExtra || worksExpanded || activeFilter !== 'all');

      card.hidden = !show;
      if (show) visibleCount += 1;
    });

    filterButtons.forEach((button) => {
      const isActive = button.dataset.filter === activeFilter;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });

    if (worksMoreBtn) {
      worksMoreBtn.hidden = activeFilter !== 'all';
      worksMoreBtn.setAttribute('aria-expanded', String(worksExpanded));
      worksMoreBtn.classList.toggle('is-expanded', worksExpanded);
    }

    if (worksMoreLabel) {
      worksMoreLabel.textContent = worksExpanded
        ? 'Показать меньше работ'
        : 'Показать все работы · 08';
    }

    if (announce && worksStatus) {
      const scope =
        activeFilter === 'all' ? '' : ` в категории «${activeFilter}»`;
      worksStatus.textContent = `Показано работ: ${visibleCount}${scope}.`;
    }
  }

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.filter === activeFilter) return;
      activeFilter = button.dataset.filter || 'all';
      applyWorksState();
    });
  });

  if (worksMoreBtn) {
    worksMoreBtn.addEventListener('click', () => {
      if (activeFilter !== 'all') return;
      worksExpanded = !worksExpanded;
      applyWorksState();
      if (worksExpanded) {
        const firstExtra = workCards.find(
          (card) => card.hasAttribute('data-extra') && !card.hidden
        );
        if (firstExtra) {
          firstExtra.scrollIntoView({
            behavior: reduceMotion ? 'auto' : 'smooth',
            block: 'nearest',
          });
        }
      }
    });
  }

  function getVisibleCards() {
    return workCards.filter((card) => !card.hidden);
  }

  function preloadCardImage(card) {
    if (!card || !card.dataset.image) return;
    const img = new Image();
    img.src = card.dataset.image;
  }

  function renderLightbox() {
    const card = lightboxList[lightboxIndex];
    if (!card) return;

    const { title = '', category = '', year = '', image = '', description = '' } = card.dataset;
    const sourceImg = $('img', card);
    const total = String(lightboxList.length).padStart(2, '0');
    const current = String(lightboxIndex + 1).padStart(2, '0');

    lightboxImg.src = image;
    lightboxImg.alt = sourceImg ? sourceImg.alt : title;
    lightboxCounter.textContent = `${current} / ${total}`;
    lightboxCategory.textContent = category;
    lightboxTitle.textContent = title;
    lightboxDesc.textContent = description;
    lightboxYear.textContent = year;
    lightboxModal.setAttribute('aria-label', `${title} — просмотр работы`);

    if (!reduceMotion && lightboxStage && typeof lightboxStage.animate === 'function') {
      lightboxStage.animate(
        [
          { opacity: 0.35, transform: 'scale(0.992)' },
          { opacity: 1, transform: 'scale(1)' }
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)' }
      );
    }

    if (lightboxList.length > 1) {
      preloadCardImage(lightboxList[(lightboxIndex + 1) % lightboxList.length]);
      preloadCardImage(
        lightboxList[(lightboxIndex - 1 + lightboxList.length) % lightboxList.length]
      );
    }
  }

  function openLightbox(card) {
    lightboxList = getVisibleCards();
    lightboxIndex = Math.max(0, lightboxList.indexOf(card));
    renderLightbox();
    openModal(lightboxModal);
  }

  function stepLightbox(direction) {
    if (!lightboxList.length) return;
    lightboxIndex =
      (lightboxIndex + direction + lightboxList.length) % lightboxList.length;
    renderLightbox();
  }

  worksGrid.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target ? target.closest('.work-card__button') : null;
    if (!button) return;
    const card = button.closest('.work-card');
    if (card && !card.hidden) openLightbox(card);
  });

  lightboxPrev.addEventListener('click', () => stepLightbox(-1));
  lightboxNext.addEventListener('click', () => stepLightbox(1));

  let touchStartX = null;
  let touchStartY = null;

  lightboxModal.addEventListener(
    'touchstart',
    (event) => {
      if (!event.target.closest('.lightbox-image')) return;
      const touch = event.changedTouches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
    },
    { passive: true }
  );

  lightboxModal.addEventListener(
    'touchend',
    (event) => {
      if (touchStartX === null) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        stepLightbox(dx < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  lightboxModal.addEventListener('modal:close', () => {
    touchStartX = null;
    touchStartY = null;
  });

  applyWorksState(false);

  /* ------------------------------------------------------------------------
     Journal articles
     ------------------------------------------------------------------------ */

  const articles = [
    {
      meta: 'Пример · Портрет · 5 мин чтения',
      title: 'Лица в монохроме',
      cover: 'assets/img/journal-01.jpg',
      alt: 'Чёрно-белый портрет пожилого мужчины в очках',
      body: [
        'Цвет — это информация. Уберите его, и у зрителя останутся только свет, форма и выражение. Именно поэтому чёрно-белые портреты до сих пор ощущаются самым прямым разговором, который можно вести с камерой.',
        'Решение о чёрно-белом я принимаю до нажатия на спуск — никогда при обработке. На площадке это значит читать кожу как тон, а не как цвет, следить за тем, как единственное окно обнимает скулу, и позволять теням падать там, где они хотят. Контрастную кривую можно построить позже; решение — нельзя.',
        'Кадр выше снят в съёмной квартире: одно окно на север и чёрное шерстяное пальто, повешенное за спиной модели. Без вспышек, без отражателя, без ретуши — только удаление пыли. Когда свет правильный, портрету почти ничего больше не нужно.'
      ]
    },
    {
      meta: 'Пример · Процесс · 4 мин чтения',
      title: 'Внутри сумки',
      cover: 'assets/img/journal-02.jpg',
      alt: 'Фотоаппарат и объективы на тёмной поверхности',
      body: [
        'Каждый фотограф рано или поздно приходит к набору, где важно не «иметь всё», а точно знать, зачем нужна каждая вещь. Для меня это два корпуса и три объектива — и сумка, в которой нет места лишнему.',
        '35 мм почти всегда стоит на первом корпусе: портреты в среде, ростовые студийные кадры и быстрая документальная съёмка, где проще сделать шаг, чем сменить стекло. 85 мм живёт на втором корпусе для сжатия и кожи — надёжный ключ к крупным портретам и кампаниям.',
        'Третий объектив — 50 мм, который чаще всего лежит в сумке до момента, когда без него не обойтись. Свет помещается в один кейс: одна импульсная лампа с открытым рефлектором, бьюти-диш, складной октобокс и отражатель 5-в-1. Если вещь не понадобилась на оплачиваемой съёмке полгода, она уходит из сумки.'
      ]
    },
    {
      meta: 'Пример · Личное · 6 мин чтения',
      title: 'В погоне за темнотой',
      cover: 'assets/img/journal-03.jpg',
      alt: 'Звёздное небо над заснеженными горами',
      body: [
        'Горы ночью — это другая тишина. Здесь нет окружающего света, который льстит, и ассистента с отражателем — только штатив, светосильный объектив и небо, которому нужно около тридцати секунд, чтобы оставить след на матрице.',
        'Эта поездка выросла из усталости от студии. Мне хотелось снимать кадры, где я не контролирую ничего, кроме настроек камеры, — где сюжетом становятся расстояние, погода и медленное вращение Земли.',
        'Технический рецепт прост: 20 мм, f/2.8, 30 секунд, ISO 3200, фокус вручную по яркой звезде. Настоящая работа — терпение. Неделю следишь за прогнозом, едешь шесть часов, а потом стоишь на холоде и надеешься, что облака разойдутся. Когда кадр наконец появляется на заднем экране камеры, ожидание и есть смысл.'
      ]
    }
  ];

  const articleModal = $('#article-modal');
  const articleCover = $('#article-cover');
  const articleMeta = $('#article-meta');
  const articleTitle = $('#article-title');
  const articleBody = $('#article-body');

  function openArticle(index) {
    const article = articles[index];
    if (!article) return;

    articleCover.src = article.cover;
    articleCover.alt = article.alt;
    articleMeta.textContent = article.meta;
    articleTitle.textContent = article.title;
    articleBody.replaceChildren(
      ...article.body.map((text) => {
        const paragraph = doc.createElement('p');
        paragraph.textContent = text;
        return paragraph;
      })
    );

    openModal(articleModal);
  }

  const journalGrid = $('.journal-grid');
  if (journalGrid) {
    journalGrid.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target ? target.closest('[data-article]') : null;
      if (!button) return;
      openArticle(Number(button.dataset.article));
    });
  }

  /* ------------------------------------------------------------------------
     Showreel (animated slideshow demo — opens in a modal; no video asset)
     ------------------------------------------------------------------------ */

  const reelModal = $('#reel-modal');
  const reelSlides = $$('.reel-slide', reelModal);
  const reelCounter = $('#reel-counter', reelModal);
  const reelTitle = $('#reel-title', reelModal);
  const reelNote = $('#reel-bottom-note', reelModal);
  const reelCaptions = [
    { title: 'Свет. Настроение. История.', note: 'Портрет · 85 мм' },
    { title: 'Цвет с намерением.', note: 'Редакционная · Студия' },
    { title: 'За пределами кадра.', note: 'Город · После заката' },
    { title: 'После закрытия.', note: 'Улица · Ночь' }
  ];

  let reelIndex = 0;
  let reelTimer = null;

  function showReelSlide(index) {
    if (!reelSlides.length) return;
    reelIndex = (index + reelSlides.length) % reelSlides.length;

    reelSlides.forEach((slide, i) => {
      if (i === reelIndex) {
        slide.classList.remove('is-active');
        void slide.offsetWidth;
        slide.classList.add('is-active');
      } else {
        slide.classList.remove('is-active');
      }
    });

    const caption = reelCaptions[reelIndex] || reelCaptions[0];
    if (reelCounter) {
      reelCounter.textContent =
        `${String(reelIndex + 1).padStart(2, '0')} / ` +
        `${String(reelSlides.length).padStart(2, '0')}`;
    }
    if (reelTitle) reelTitle.textContent = caption.title;
    if (reelNote) reelNote.textContent = caption.note;
  }

  function stopReel() {
    if (reelTimer) {
      window.clearInterval(reelTimer);
      reelTimer = null;
    }
  }

  function startReel() {
    stopReel();
    showReelSlide(0);
    if (!reduceMotion && reelSlides.length > 1) {
      reelTimer = window.setInterval(() => showReelSlide(reelIndex + 1), 2800);
    }
  }

  reelModal.addEventListener('modal:open', startReel);
  reelModal.addEventListener('modal:close', stopReel);

  /* ------------------------------------------------------------------------
     Global keyboard handling: Escape, focus trap, lightbox arrows
     ------------------------------------------------------------------------ */

  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (activeModal) {
        event.preventDefault();
        closeModal(activeModal);
      } else if (body.classList.contains('menu-open')) {
        setMenu(false);
        navToggle.focus({ preventScroll: true });
      }
      return;
    }

    if (!activeModal) return;

    if (activeModal === lightboxModal) {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepLightbox(1);
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepLightbox(-1);
        return;
      }
    }

    if (event.key !== 'Tab') return;

    const focusable = getFocusable(activeModal);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = doc.activeElement;

    if (event.shiftKey) {
      if (current === first || !activeModal.contains(current)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      }
    } else if (current === last || !activeModal.contains(current)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  });

  /* ------------------------------------------------------------------------
     Motion preference changes
     ------------------------------------------------------------------------ */

  const onMotionChange = (event) => {
    reduceMotion = event.matches;

    if (reduceMotion) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
      if (heroImg) heroImg.style.transform = '';
      if (heroFigure) heroFigure.style.transform = '';
      stopReel();
    } else {
      updateHeroScroll();
    }
  };

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onMotionChange);
  } else if (typeof motionQuery.addListener === 'function') {
    motionQuery.addListener(onMotionChange);
  }
})();
