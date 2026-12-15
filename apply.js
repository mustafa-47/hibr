/**
 * حبر (Hibr) — Apply page
 * - Dynamic role info based on ?role=
 * - Select sync
 * - Form validation + mailto handoff
 * - Success state display after submission
 */
(function () {
  'use strict';

  const ROLES = {
    designer: {
      value: 'designer',
      label: 'مصمم جرافيك وهوية بصرية',
      desc: 'نبحث عن عين فنية تهتم بالتفاصيل، قادرة على ترجمة الأفكار والقصص إلى هويات بصرية، بوسترات، ومحتوى بصري معاصر بلمسة جزائرية نظيفة.',
      responsibilities: [
        'ترجمة أفكار "حبر" إلى هويات بصرية ومخرجات واضحة.',
        'تصميم بوسترات ومحتوى بصري لمنصات التواصل.',
        'بناء لغة بصرية متناسقة تحمل روحاً جزائرية معاصرة.'
      ],
      looking: [
        'حس بصري قوي واهتمام بالتفاصيل.',
        'قدرة على تحويل فكرة أو قصة إلى صورة مؤثرة.',
        'ذوق نظيف يفهم البساطة ولا يبالغ في الزخرفة.'
      ]
    },
    writer: {
      value: 'writer',
      label: 'كاتب إبداعي بروح جزائرية',
      desc: 'نبحث عن قلم يفهم الشارع والمجتمع الجزائري، يكتب بلغة طبيعية بعيدة عن التصنّع، ويحول أبسط الملاحظات اليومية إلى أفكار وحملات مؤثرة.',
      responsibilities: [
        'كتابة أفكار ومحتوى حملات بلهجة/لغة قريبة من الناس.',
        'صياغة نصوص للمنشورات، الإعلانات، والهوية اللفظية.',
        'تحويل ملاحظات يومية من الواقع الجزائري إلى قصص وأفكار قابلة للتنفيذ.'
      ],
      looking: [
        'فهم حقيقي للشارع والمجتمع الجزائري.',
        'كتابة طبيعية بعيدة عن التصنّع والمبالغة.',
        'قدرة على تحويل فكرة بسيطة إلى رسالة مؤثرة وواضحة.'
      ]
    }
  };

  function getRoleFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const role = (params.get('role') || '').toLowerCase().trim();
    return ROLES[role] ? role : 'designer';
  }

  // ---------- Header scroll ----------
  const header = document.getElementById('site-header');
  function onScroll() {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 10);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Footer year ----------
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---------- Role panel + select ----------
  const roleSelect = document.getElementById('role');
  const roleTitle = document.getElementById('role-title');
  const roleDesc = document.getElementById('role-desc');
  const roleResponsibilities = document.getElementById('role-responsibilities');
  const roleLooking = document.getElementById('role-looking');

  function renderList(el, items) {
    if (!el) return;
    el.innerHTML = '';
    items.forEach(function (item) {
      const li = document.createElement('li');
      li.textContent = item;
      el.appendChild(li);
    });
  }

  function applyRole(roleKey, updateUrl) {
    const role = ROLES[roleKey] || ROLES.designer;
    const panel = document.querySelector('.role-panel');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function update() {
      if (roleSelect) roleSelect.value = role.value;
      if (roleTitle) roleTitle.textContent = role.label;
      if (roleDesc) roleDesc.textContent = role.desc;
      renderList(roleResponsibilities, role.responsibilities);
      renderList(roleLooking, role.looking);
    }

    if (panel && !prefersReduced) {
      panel.classList.remove('switching');
      // force reflow to restart animation
      void panel.offsetWidth;
      update();
      panel.classList.add('switching');
      window.setTimeout(function () { panel.classList.remove('switching'); }, 300);
    } else {
      update();
    }

    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('role', role.value);
      history.replaceState(null, '', url.toString());
    }
  }

  // Init from URL
  const initialRole = getRoleFromUrl();
  applyRole(initialRole, false);
  // Normalize URL if missing/wrong
  (function normalizeUrl(){
    const params = new URLSearchParams(window.location.search);
    if (params.get('role') !== initialRole) {
      const url = new URL(window.location.href);
      url.searchParams.set('role', initialRole);
      history.replaceState(null, '', url.toString());
    }
  })();

  if (roleSelect) {
    roleSelect.addEventListener('change', function () {
      applyRole(roleSelect.value, true);
    });
  }

  // ---------- Form validation ----------
  const form = document.getElementById('apply-form');
  const feedback = document.getElementById('form-feedback');
  const successSection = document.getElementById('apply-success');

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

  function isValidEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
  function isValidPhone(value) {
    const digits = value.replace(/\D/g, '');
    return digits.length >= 8;
  }
  function isValidUrl(value) {
    try {
      const u = new URL(value);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) { return false; }
  }

  function validateField(fieldId) {
    const field = getField(fieldId);
    if (!field) return true;
    const value = field.value.trim();

    if (fieldId === 'fullName') {
      if (!value) { setError(fieldId, 'من فضلك اكتب اسمك الكامل.'); return false; }
      if (value.length < 3) { setError(fieldId, 'الاسم قصير جداً.'); return false; }
      clearError(fieldId); return true;
    }
    if (fieldId === 'contactInfo') {
      if (!value) { setError(fieldId, 'أضف بريداً إلكترونياً أو رقم هاتف/واتساب للتواصل.'); return false; }
      const looksLikeEmail = value.indexOf('@') !== -1;
      if (looksLikeEmail && !isValidEmail(value)) { setError(fieldId, 'تأكد من صيغة البريد الإلكتروني.'); return false; }
      if (!looksLikeEmail && !isValidPhone(value)) { setError(fieldId, 'أدخل بريداً صحيحاً أو رقم هاتف/واتساب واضحاً.'); return false; }
      clearError(fieldId); return true;
    }
    if (fieldId === 'role') {
      if (!value || !ROLES[value]) { setError(fieldId, 'يرجى اختيار الدور.'); return false; }
      clearError(fieldId); return true;
    }
    if (fieldId === 'portfolio') {
      if (!value) { clearError(fieldId); return true; } // optional
      if (!isValidUrl(value)) { setError(fieldId, 'أدخل رابطاً صحيحاً يبدأ بـ https://'); return false; }
      clearError(fieldId); return true;
    }
    if (fieldId === 'proudWork') {
      if (!value) { setError(fieldId, 'شاركنا فكرة أو عملاً تفتخر به ولو باختصار.'); return false; }
      if (value.length < 20) { setError(fieldId, 'أضف تفاصيل أكثر قليلاً (على الأقل جملتان).'); return false; }
      clearError(fieldId); return true;
    }
    return true;
  }

  ['fullName', 'contactInfo', 'portfolio', 'proudWork'].forEach(function (id) {
    const field = getField(id);
    if (!field) return;
    field.addEventListener('blur', function () {
      if (field.value.trim().length > 0 || field.classList.contains('has-error')) {
        validateField(id);
      }
    });
    field.addEventListener('input', function () {
      if (field.classList.contains('has-error')) validateField(id);
    });
  });
  if (roleSelect) roleSelect.addEventListener('change', function () { validateField('role'); });

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearFeedback();

      const ids = ['fullName', 'contactInfo', 'role', 'proudWork']; // portfolio is optional
      const results = ids.map(validateField);
      const allValid = results.every(Boolean);

      if (!allValid) {
        const firstInvalid = form.querySelector('.has-error');
        if (firstInvalid) firstInvalid.focus();
        showFeedback('error', 'رجاءً راجع الحقول المبيّنة أعلاه لإكمال الطلب.');
        return;
      }

      const fullName = getField('fullName').value.trim();
      const contactInfo = getField('contactInfo').value.trim();
      const roleKey = getField('role').value;
      const roleLabel = (ROLES[roleKey] && ROLES[roleKey].label) || roleKey;
      const city = getField('city').value.trim();
      const portfolio = getField('portfolio').value.trim();
      const proudWork = getField('proudWork').value.trim();

      const subject = 'طلب انضمام إلى فريق حبر: ' + roleLabel;
      const lines = [
        'طلب انضمام إلى فريق حبر',
        '------------------------',
        'الاسم الكامل: ' + fullName,
        'التواصل: ' + contactInfo,
        'الدور: ' + roleLabel,
        'الولاية/المدينة: ' + (city || 'غير مذكورة'),
        'رابط الأعمال: ' + (portfolio || 'لم يُرفق (سيتم إرساله منفصلاً إن وجد)'),
        '',
        'عمل/فكرة أفتخر بها:',
        proudWork
      ];
      const mailto = 'mailto:hello@hibr.studio'
        + '?subject=' + encodeURIComponent(subject)
        + '&body=' + encodeURIComponent(lines.join('\n'));

      // Show success message inline
      showFeedback('success', 'تم تجهيز طلبك بنجاح. سيفتح بريدك الإلكتروني الآن لإرسال الطلب — راجع الرسالة ثم اضغط إرسال.');

      // Show the dedicated success section
      if (successSection) {
        successSection.style.display = 'block';
        successSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      form.querySelector('.btn-submit').disabled = true;
      window.setTimeout(function () {
        window.location.href = mailto;
        // re-enable in case user comes back
        window.setTimeout(function () {
          const btn = form.querySelector('.btn-submit');
          if (btn) btn.disabled = false;
        }, 2000);
      }, 500);
    });
  }
})();