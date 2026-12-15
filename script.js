/**
 * حبر (Hibr) — Interactions
 * - Mobile nav toggle
 * - Header scroll state
 * - Smooth in-page scroll with header offset
 * - Scroll reveal (sections + elements)
 * - Concept lab filter
 * - Concept details modal
 * - Contact form validation + mailto handoff
 * - Footer year
 */
(function () {
  'use strict';

  const header = document.getElementById('site-header');
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('nav-menu');
  const yearEl = document.getElementById('year');

  // ---------- Footer year ----------
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---------- Header scroll ----------
  function onScroll() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 10);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Marquee: fill width then duplicate for seamless -50% loop ----------
  function setupMarquees() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('.zellige-divider.marquee').forEach(function (marquee) {
      const track = marquee.querySelector('.marquee-track');
      if (!track) return;
      const group = track.querySelector('.marquee-group');
      if (!group) return;

      // Reset to a single canonical group (remove previous clones except first)
      const groups = Array.from(track.querySelectorAll('.marquee-group'));
      groups.slice(1).forEach(function (g) { g.remove(); });
      const baseGroup = track.querySelector('.marquee-group');
      if (!baseGroup) return;

      // Remove previously generated clones inside the group (keep original set)
      Array.from(baseGroup.querySelectorAll('[data-marquee-clone="1"]')).forEach(function (n) { n.remove(); });

      // Ensure one group is wide enough (>= 2x viewport) so there is never an empty gap
      const originals = Array.from(baseGroup.children).map(function (n) { return n.cloneNode(true); });
      const minWidth = Math.max(window.innerWidth * 2 + 200, 1800);
      let guard = 0;
      while (baseGroup.scrollWidth < minWidth && guard < 60) {
        originals.forEach(function (node) {
          const c = node.cloneNode(true);
          c.setAttribute('data-marquee-clone', '1');
          baseGroup.appendChild(c);
        });
        guard += 1;
      }

      // Clone the full group once to create identical first/second halves
      const clone = baseGroup.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);

      // Measure exact pixel width of one group and animate by that distance (seamless loop)
      const groupWidth = baseGroup.getBoundingClientRect().width;
      // Track moves LEFT (negative in LTR) by exactly one group width
      track.style.setProperty('--marquee-shift', (-groupWidth).toFixed(2) + 'px');
      // Constant speed: ~90px/s
      const duration = Math.max(20, Math.round(groupWidth / 90));
      track.style.setProperty('--marquee-duration', duration + 's');

      // Restart animation cleanly after recalculation
      track.style.animation = 'none';
      // force reflow
      void track.offsetHeight;
      if (reduce) {
        track.style.animation = 'none';
      } else {
        track.style.animation = '';
      }
    });
  }

  setupMarquees();
  // Recalculate after fonts load (layout width can change)
  window.addEventListener('load', function () {
    setupMarquees();
  });
  let marqueeResizeTimer;
  window.addEventListener('resize', function () {
    window.clearTimeout(marqueeResizeTimer);
    marqueeResizeTimer = window.setTimeout(setupMarquees, 150);
  });

  // ---------- Mobile nav ----------
  function openNav() {
    if (!menu || !toggle) return;
    menu.classList.add('open');
    toggle.classList.add('active');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'إغلاق القائمة');
    document.body.classList.add('nav-open');
  }
  function closeNav() {
    if (!menu || !toggle) return;
    menu.classList.remove('open');
    toggle.classList.remove('active');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'فتح القائمة');
    document.body.classList.remove('nav-open');
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      const isOpen = menu && menu.classList.contains('open');
      if (isOpen) closeNav(); else openNav();
    });
  }

  // Close on Escape (nav)
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu && menu.classList.contains('open')) {
      closeNav();
      toggle.focus();
    }
  });

  // Close when clicking outside
  document.addEventListener('click', function (e) {
    if (!menu || !toggle) return;
    if (!menu.classList.contains('open')) return;
    const within = header && header.contains(e.target);
    if (!within) closeNav();
  });

  // Reset nav on desktop resize
  let resizeTimer;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (window.innerWidth > 720) {
        closeNav();
      }
    }, 100);
  });

  // ---------- Smooth anchor scroll with offset ----------
  function getHeaderOffset() {
    return header ? header.offsetHeight + 20 : 100;
  }

  function smoothScrollTo(target) {
    const el = document.querySelector(target);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - getHeaderOffset();
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: Math.max(top, 0),
      behavior: prefersReduced ? 'auto' : 'smooth'
    });
  }

  document.addEventListener('click', function (e) {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || href === '#') return;
    const target = document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    closeNav();
    smoothScrollTo(href);
    history.pushState(null, '', href);
  });

  // ---------- Scroll reveal (IntersectionObserver, once) ----------
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets = [
    '.section-head',
    '.concept-card',
    '.service-card',
    '.join-card',
    '.join-note',
    '.manifesto-lead',
    '.manifesto-text > p',
    '.manifesto-signature',
    '.value-item',
    '.contact-intro',
    '.contact-form-wrap',
    '.lab-note',
    '.zellige-divider',
    '.preview-card',
    '.detail-card',
    '.service-detail-card',
    '.about-story .prose',
    '.about-aside',
    '.contact-cta-inner',
    '.role-panel',
    '.apply-form-wrap',
    '.page-hero-inner'
  ];

  const revealElements = [];
  revealTargets.forEach(function (selector) {
    document.querySelectorAll(selector).forEach(function (el) {
      // Don't hide hero-animated home elements
      if (el.closest('.home .hero')) return;
      if (!el.classList.contains('reveal')) {
        el.classList.add('reveal');
        revealElements.push(el);
      } else {
        revealElements.push(el);
      }
    });
  });

  // Stagger children within groups
  document.querySelectorAll('.lab-grid, .services-grid, .manifesto-values, .lab-filters, .join-grid, .preview-grid, .service-detail-grid').forEach(function (group) {
    const children = Array.from(group.children).filter(function (child) {
      return child.matches('.reveal, .concept-card, .service-card, .join-card, .value-item, .filter-btn, .preview-card, .service-detail-card');
    });
    children.forEach(function (child, i) {
      if (!child.classList.contains('reveal')) { child.classList.add('reveal'); revealElements.push(child); }
      child.style.transitionDelay = Math.min(i * 70, 350) + 'ms';
    });
  });

  function revealNow(el) { el.classList.add('visible'); }

  if (prefersReduced || !('IntersectionObserver' in window)) {
    revealElements.forEach(revealNow);
  } else {
    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          revealNow(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealElements.forEach(function (el) {
      // If already in view (e.g. anchor load), reveal immediately
      const rect = el.getBoundingClientRect();
      const inView = rect.top < window.innerHeight && rect.bottom > 0;
      if (inView) {
        revealNow(el);
      } else {
        observer.observe(el);
      }
    });

    // Safety: never leave content hidden if observer misses (e.g. display changes)
    window.setTimeout(function () {
      revealElements.forEach(function (el) {
        if (!el.classList.contains('visible')) {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight + 200) revealNow(el);
        }
      });
    }, 900);
  }

  // ---------- Concept filters ----------
  const filterButtons = Array.from(document.querySelectorAll('.filter-btn[data-filter]'));
  const conceptCards = Array.from(document.querySelectorAll('.concept-card[data-category]'));

  function applyFilter(filter) {
    conceptCards.forEach(function (card) {
      const category = card.getAttribute('data-category');
      const match = filter === 'all' || category === filter;
      card.classList.toggle('is-hidden', !match);
      if (match) {
        card.classList.add('visible'); // ensure visible when filtered in
      }
    });
  }

  filterButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const filter = btn.getAttribute('data-filter');
      filterButtons.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      applyFilter(filter);
    });
  });

  // ---------- Concept modal ----------
  const conceptData = {
    c1: {
      eyebrow: 'تجربة إبداعية / مقهى محلي',
      title: '«قهوة الجيران»',
      challenge: 'الكثير من المقاهي في الجزائر تقدّم نفس التجربة: قهوة جيدة لكن بلا حكاية ولا ارتباط حقيقي بالحي. الزبون يدخل، يشرب، ويخرج دون أن يشعر أنه جزء من المكان. التحدي هو تحويل المقهى من نقطة عبور إلى مساحة ألفة يومية.',
      idea: 'نبني حملة حول فكرة بسيطة: القهوة سبب للحكي. نضع على الطاولات أسئلة محلية خفيفة تشعل الحوار («شنو أول حاجة ديرها كي تصحى؟»)، ونخصص حائطاً لـ"وصفة اليوم" يكتب عليها الزبائن جملهم. على إنستغرام، تتحول أجمل اللحظات إلى قصص يومية بصوت الناس لا بصوت الإعلان.',
      message: '«فنجالك جاهز… وحكايتك ناقصانا. مرّ على قهوة الجيران، وخلي الطاولة تحكي.»'
    },
    c2: {
      eyebrow: 'تجربة إبداعية / علامة حرفية',
      title: '«يد صنعَت»',
      challenge: 'الحرفي الجزائري يصنع قطعاً جميلة، لكن غالباً ما تُباع كمنتجات صامتة بلا قصة. في سوق يفيض بالسلع المستوردة، التحدي هو أن يشعر المشتري بقيمة اليد التي صنعت القطعة وبالهوية التي تحملها.',
      idea: 'نحوّل كل قطعة إلى شخصية لها اسم وحكاية. سلسلة فيديو قصيرة "صوت الحرفة" تُظهر اليد وهي تصنع وتروي، بطاقة ورقية صغيرة ترافق كل منتج تحكي أصله، وتغليف يحمل نقشاً هندسياً محلياً يجعل فتح العلبة تجربة بحد ذاتها. الهدف: أن يشتري الشخص معنى، لا مجرد شيء.',
      message: '«ماشي مجرد فخار. هادي يد، ووقت، وحكاية من بلادك — تصل لعندك.»'
    },
    c3: {
      eyebrow: 'تجربة إبداعية / تطبيق توصيل محلي',
      title: '«وصلها بالخير»',
      challenge: 'التوصيل المحلي في الجزائر يعاني من فجوة ثقة: تأخر، غياب المتابعة، وشعور بأن الطلب "راح في المجهول". الناس لا تحتاج وعوداً لامعة بقدر ما تحتاج أن تطمئن على طلبها وعلى الشخص الذي يحمله.',
      idea: 'حملة إطلاق تبني الثقة بالشفافية لا بالشعارات. سلسلة "تعرف على الموصّل" تقدّم الوجوه الحقيقية خلف الخدمة، وميزة تتبع بسيطة تحكي رحلة الطلب بلغة بشرية. نضيف محتوى UGC من تجارب الزبائن الحقيقية، لأن شهادة جار أقوى من أي إعلان.',
      message: '«طلبك ماشي رقم. راح مع واحد من الحي، ويوصلك بالخير.»'
    },
    c4: {
      eyebrow: 'تجربة إبداعية / مبادرة شبابية',
      title: '«فكرتك تستاهل»',
      challenge: 'كثير من الشباب الجزائري يحمل أفكاراً جيدة لكنه يتردد: ينتظر أن تكون الفكرة كاملة، أو يخاف من نظرة الآخرين. النتيجة أن أفكاراً واعدة تموت قبل أن تُجرَّب. التحدي هو كسر وهم الكمال وإعطاء جرأة البداية.',
      idea: 'حملة رقمية بلسان جزائري بسيط تعرض قصص أفكار بدأت ناقصة ثم كبرت. ريلز قصيرة بصيغة "قبل/بعد الفكرة" تُظهر المسار الحقيقي، وقالب قصص قابل للمشاركة يكتب فيه الشاب فكرته في سطر واحد، مع لقاءات حية مع مؤسسين محليين يحكون بداياتهم بلا تلميع.',
      message: '«ما تستناش تكون كامل باش تبدأ. فكرتك تستاهل أول خطوة.»'
    }
  };

  const modal = document.getElementById('concept-modal');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalClose = document.getElementById('modal-close');
  const modalContact = document.getElementById('modal-contact');
  const modalEyebrow = document.getElementById('modal-eyebrow');
  const modalTitle = document.getElementById('modal-title');
  const modalChallenge = document.getElementById('modal-challenge');
  const modalIdea = document.getElementById('modal-idea');
  const modalMessage = document.getElementById('modal-message');
  let lastFocused = null;

  function openModal(id) {
    const data = conceptData[id];
    if (!modal || !data) return;
    lastFocused = document.activeElement;
    modalEyebrow.textContent = data.eyebrow;
    modalTitle.textContent = data.title;
    modalChallenge.textContent = data.challenge;
    modalIdea.textContent = data.idea;
    modalMessage.textContent = data.message;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    // focus close button
    window.requestAnimationFrame(function () {
      if (modalClose) modalClose.focus();
    });
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  document.querySelectorAll('.concept-more[data-concept]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      openModal(btn.getAttribute('data-concept'));
    });
  });

  if (modalBackdrop) modalBackdrop.addEventListener('click', closeModal);
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalContact) {
    modalContact.addEventListener('click', function () {
      closeModal();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && modal.classList.contains('is-open')) {
      closeModal();
    }
    // basic focus trap inside modal
    if (e.key === 'Tab' && modal && modal.classList.contains('is-open')) {
      const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      const items = Array.from(focusable).filter(function (el) { return !el.disabled && el.offsetParent !== null; });
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  });


  // ---------- Contact form ----------
  const form = document.getElementById('contact-form');
  const feedback = document.getElementById('form-feedback');

  function showFeedback(type, message) {
    if (!feedback) return;
    feedback.className = 'form-feedback show ' + type;
    feedback.textContent = message;
  }
  function clearFeedback() {
    if (!feedback) return;
    feedback.className = 'form-feedback';
    feedback.textContent = '';
  }

  function getField(id) { return document.getElementById(id); }
  function getError(id) { return document.getElementById(id + '-error'); }

  function setError(fieldId, message) {
    const field = getField(fieldId);
    const err = getError(fieldId);
    if (field) field.classList.toggle('has-error', !!message);
    if (err) err.textContent = message || '';
  }
  function clearError(fieldId) { setError(fieldId, ''); }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function validateField(fieldId) {
    const field = getField(fieldId);
    if (!field) return true;
    const value = field.value.trim();

    if (fieldId === 'name') {
      if (!value) { setError('name', 'من فضلك اكتب اسمك.'); return false; }
      if (value.length < 2) { setError('name', 'الاسم قصير جداً.'); return false; }
      clearError('name'); return true;
    }
    if (fieldId === 'email') {
      if (!value) { setError('email', 'أحتاج بريدك الإلكتروني لأتمكن من الرد.'); return false; }
      if (!isValidEmail(value)) { setError('email', 'تأكد من صيغة البريد (مثال: name@example.com).'); return false; }
      clearError('email'); return true;
    }
    if (fieldId === 'message') {
      if (!value) { setError('message', 'اكتب لي رسالتك حتى أعرف كيف أساعدك.'); return false; }
      if (value.length < 10) { setError('message', 'الرسالة قصيرة جداً — أضف تفاصيل أكثر قليلاً.'); return false; }
      clearError('message'); return true;
    }
    return true;
  }

  // Live validation after first blur
  ['name', 'email', 'message'].forEach(function (id) {
    const field = getField(id);
    if (!field) return;
    field.addEventListener('blur', function () {
      if (field.value.trim().length > 0 || field.classList.contains('has-error')) {
        validateField(id);
      }
    });
    field.addEventListener('input', function () {
      if (field.classList.contains('has-error')) {
        validateField(id);
      }
    });
  });

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearFeedback();

      const nameValid = validateField('name');
      const emailValid = validateField('email');
      const messageValid = validateField('message');
      const allValid = nameValid && emailValid && messageValid;

      if (!allValid) {
        const firstInvalid = form.querySelector('.has-error');
        if (firstInvalid) firstInvalid.focus();
        showFeedback('error', 'رجاءً راجع الحقول المبيّنة أعلاه.');
        return;
      }

      const name = getField('name').value.trim();
      const email = getField('email').value.trim();
      const subject = (getField('subject').value.trim() || 'رسالة جديدة من موقع حبر');
      const portfolio = (getField('portfolio') ? getField('portfolio').value.trim() : '');
      const message = getField('message').value.trim();

      const bodyLines = [
        'الاسم: ' + name,
        'البريد: ' + email
      ];
      if (portfolio) bodyLines.push('رابط الأعمال: ' + portfolio);
      bodyLines.push('', 'الرسالة:', message);
      const body = bodyLines.join('\n');

      const mailto = 'mailto:hello@hibr.studio'
        + '?subject=' + encodeURIComponent(subject)
        + '&body=' + encodeURIComponent(body);

      showFeedback('success', 'تم تجهيز رسالتك. سيفتح بريدك الإلكتروني الآن لإرسالها.');
      window.setTimeout(function () {
        window.location.href = mailto;
      }, 400);
    });
  }
})();
